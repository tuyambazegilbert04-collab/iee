# Phase 5.1 — Final Independent Technical Verification

- **Date:** 2026-12-07
- **Verifier:** Antigravity Gemini Carbon (Independent Technical Verification of Direct `R1`–`R5` Remediations)
- **Remediation Author Under Review:** Codex GPT-6.2 Sol
- **Baseline Review Reference:** [`docs/PHASE_5_ARCHITECTURE_REVIEW.md`](PHASE_5_ARCHITECTURE_REVIEW.md) (§ *Final targeted remediation re-review*, lines 123–162)
- **Inspected Documents:**
  - [`docs/PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md`](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md) (**M**)
  - [`docs/PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md`](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md) (**D**)
  - [`docs/PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md`](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md) (**P**)
  - [`docs/PHASE_5_ARCHITECTURE_REMEDIATION.md`](PHASE_5_ARCHITECTURE_REMEDIATION.md) (**Rem** §3)

**Final Decision: `APPROVED FOR LOCAL IMPLEMENTATION`** *(gated on Gilbert Tuyambaze's final Phase 5.2 authorization and mandatory executable verification gates below).*

`[SOURCE-OBSERVED]` Verification inspected the architectural contracts, SQL/PLpgSQL patterns, transaction boundaries, lock orderings, and acceptance gates across **M**, **D**, **P**, and **Rem** §3 against **R1–R5** and inventory clarifications in [`PHASE_5_ARCHITECTURE_REVIEW.md`](PHASE_5_ARCHITECTURE_REVIEW.md). No production source files, existing review documents, database migrations, or external services were modified or invoked.

---

## 1. Independent Verification of R1–R5 Remediations

### R1 — Public-View Privileges and Authorization
- **Status:** **`RESOLVED — IMPLEMENTATION VERIFICATION REQUIRED`**
- **Document References:** **M** §3.1 (item 4), §4.1; **D** §3.1, §3.2, §3.3 (`get_public_settings`, `get_public_media`, `is_publicly_visible_media`), §4, §6.1; **P** §2, §3, §4 (`T-R1`, `G-R1`), §5 (`AC-02`); **Rem** §3 (`R1`).
- **Technical Justification:**
  - **Architectural Defect Closed:** Eliminates the `SECURITY INVOKER` view contradiction over revoked `media_assets`, `media_references`, and `site_settings` tables by withdrawing `public_media_assets_v` and introducing two fixed-column `SECURITY DEFINER` RPCs (`public.get_public_media(uuid[])` and `public.get_public_settings(text[])`, bounded to `1..50` items) owned by a restricted `projection_owner` role (`NOLOGIN NOINHERIT NOBYPASSRLS`), while keeping editorial views/search as `SECURITY INVOKER` backed by explicit public-column `SELECT` grants and RLS.
  - **SQL & Privilege Consistency:** `projection_owner` receives narrowly enumerated column `GRANT SELECT` privileges plus `FOR SELECT TO projection_owner USING (true)` policies on only the required source tables, `SET search_path = ''`, `SET row_security = on`, and `REVOKE ALL ON FUNCTION ... FROM PUBLIC` (with `is_publicly_visible_media(uuid)` executable only by `projection_owner`). `get_public_settings` enforces `ss.is_public = true AND ss.publication_status = 'published' AND ss.published_at IS NOT NULL AND ss.published_at <= now()`. `get_public_media` enforces `ma.lifecycle_state = 'active'`, `ma.delivery_visibility = 'public'`, `mv.is_private_file = false`, and live published public owners (excluding private templates, revisions, and queued emails). Authenticated non-staff retain public read parity in **D** §3.2.
  - **Acceptance & Capability Gates:** `T-R1` explicitly requires **both** positive safe projections for eligible public rows and negative omission/denial for `is_public = false`, future/null timestamps, draft parents, template-only references, private files, raw base-table reads, and role assumption. `G-R1` gates hosted PostgreSQL role-creation/ownership permissions before cutover.

### R2 — Concurrent Ownership and Referential Integrity
- **Status:** **`RESOLVED — IMPLEMENTATION VERIFICATION REQUIRED`**
- **Document References:** **M** §4.3; **D** §2.2 (`#3`), §2.3 (`#14`), §2.4 (`#17`), §3.5, §5.2; **P** §3, §4 (`T-R2`, `T-R2-V`), §5 (`AC-03`, `AC-04`); **Rem** §3 (`R2`).
- **Technical Justification:**
  - **Architectural Defect Closed:** Upgrades polymorphic ownership checks (`media_references`, `content_revisions`, `staff_resource_assignments`) from racy `SELECT` existence probes to true FK-equivalent row-level serialization. Every insert or owner-key update executes a `VOLATILE` hardcoded `CASE` acquiring `FOR KEY SHARE` on the concrete owner row **before** locking `media_assets` and `media_asset_versions` `FOR UPDATE` (with zero dynamic caller-supplied SQL).
  - **Transaction & Lock Consistency:** Under PostgreSQL `READ COMMITTED`, `FOR KEY SHARE` blocks concurrent owner `DELETE` (`FOR UPDATE` conflict): if attachment locks first, owner deletion waits and its same-transaction `AFTER DELETE` trigger sees and cleans up the committed graph rows (or `BEFORE DELETE` aborts if protected revisions exist); if owner deletion locks/commits first, the attachment's `FOR KEY SHARE` sees `NOT FOUND` and aborts with `SQLSTATE '23503'`. Deterministic pre-locking order (`table rank/UUID` → `asset UUID` → `version UUID`) with idempotent bounded deadlock/serialization retries prevents lock-inversion hangs. Version-only pruning (**D** §3.5 item 4, **D** §5.2 note) fences and deletes **only** the unreferenced non-current/non-retained target `media_asset_versions` row while preserving `media_assets` and the active current version.
  - **Acceptance Gates:** `T-R2` tests two-connection barrier interleavings in both orders plus direct field synchronization and rollback; `T-R2-V` tests old-version `v1` pruning while `v3` stays live alongside post-fence attachment rejection.

### R3 — Supabase Auth Email Coverage and Brevo Quota Accounting
- **Status:** **`RESOLVED — IMPLEMENTATION VERIFICATION REQUIRED`**
- **Document References:** **M** §7.1; **D** §2.8 (`#38`, `#39`), §5.1 (`#1`, `#10`), §5.3; **P** §2, §4 (`T-R3-AUTH`, `T-R3-QUOTA`, `T-R3-SECRETS`, `G-R3`), §5 (`AC-06`); **Rem** §3 (`R3`).
- **Technical Justification:**
  - **Architectural Defect Closed:** Removes the hardcoded 1-unit-per-hook assumption. **D** §5.3 expands every mail event into per-recipient reservation rows (`envelope_key`, `recipient_ordinal`) via internal-only `reserve_delivery_envelope(...)`, which atomically reserves the entire unsent recipient set (including **2 `P0` units** for dual-recipient secure email-change notifications with distinct old/new tokens, or rolling back all reservations if remaining quota is `< 2`) before committing and performing Brevo HTTP calls.
  - **Transaction, Rollover & Secret Consistency:** Only `reserve_delivery_envelope` invokes `claim_brevo_quota_units` under envelope advisory lock + `email_daily_quota_ledger FOR UPDATE`; HMAC-derived `idempotency_key` prevents duplicate counter increments on signed Hook retries. `unknown_in_flight` is strictly a subset of claimed units and carries over conservatively across `00:00 UTC` rollover so unresolved prior-day timeouts cannot grant an unaccounted fresh allowance. Hard SQL `CHECK` constraints (**D** §5.3 lines 882–886) force `recipient_email`, `recipient_name`, `rendered_html`, `rendered_text`, and `credential_payload_ciphertext` to `NULL` for `'auth'` and `'attendance_otp'` classes (excluding secrets across subjects, headers, errors, traces, and webhooks, while restricting queued `registration_pass` payloads to short-lived AEAD ciphertext).
  - **Acceptance & Provider Gates:** `T-R3-AUTH`, `T-R3-QUOTA`, and `T-R3-SECRETS` test `quota=299` two-recipient atomic rejection, UTC midnight rollover, replay deduplication, and canary secret scans. `G-R3` explicitly requires proving institution-owned Brevo routing for security notifications (password/MFA/identity changes) and disables/blocks any unsupported built-in notification path rather than allowing generic SMTP fallback.

### R4 — OTP Security, Identity Verification and Abuse Prevention
- **Status:** **`RESOLVED — IMPLEMENTATION VERIFICATION REQUIRED`**
- **Document References:** **M** §5.1, §5.2; **D** §2.5 (`#23`, `#24`, `#25`), §5.4; **P** §4 (`T-R4-PROOF`, `T-R4-ABUSE`, `T-R4-PHONE`, `G-R4`), §5 (`AC-05`); **Rem** §3 (`R4`).
- **Technical Justification:**
  - **Architectural Defect Closed:** Specifies CSPRNG 256-bit personal passes (`pass_generation`, `pass_expires_at`, `pass_revoked_at`, with 8-char `ticket_reference` explicitly lookup-only) and unbiased 6-digit OTPs hashed via versioned server-peppered `HMAC-SHA256(pepper, purpose|challenge_id|session_id|registration_id|generation|code)` bound to an opaque 256-bit browser `flow_token_hash`.
  - **Locking, Rate-Accounting & Phone Index Consistency:** Issue and verify/admit endpoints acquire locks in deterministic order (`session` → `QR token` → `registration` → `challenge/counter scopes`), enforce cumulative budgets (`1/60s`, `3/15m`, `10/day` issues per email+session; **`5 attempts/15m` across all replacement challenges**, `60/15m` per IP, plus a `30/day` OTP cap checked before `P0` reservation), and return uniform `202` / generic denial shapes preventing registration enumeration. Critically, `admit` commits denied attempt/rate counters without raising a transaction-aborting exception, whereas a valid proof atomically marks `consumed_at` and inserts `attendance_records` (rolling back both if the attendance insert fails). The previously unconditional phone index is replaced by `WHERE attendance_status = 'present' AND enforce_phone_uniqueness AND phone_normalized IS NOT NULL AND anonymized_at IS NULL`, where `enforce_phone_uniqueness` is server-copied from the locked `event_sessions` row and reconciled transactionally on policy changes (**D** §2.5 `#25`, §5.4 lines 908–916).
  - **Acceptance & Capability Gates:** Covered by `T-R4-PROOF`, `T-R4-ABUSE`, `T-R4-PHONE`, and `G-R4` (runtime CSPRNG/HMAC key custody and shared-campus NAT proxy IP verification).

### R5 — Erasure-Safe Recovery and Independent Operational Monitoring
- **Status:** **`RESOLVED — IMPLEMENTATION VERIFICATION REQUIRED`**
- **Document References:** **M** §6.2 (item 3), §9 (`R-03`); **D** §1.1, §1.2, §2.8 (`#44`), §6.1–§6.4; **P** §2, §3, §4 (`T-R5-ERASURE`, `T-R5-RECOVERY`, `T-R5-MONITOR`, `G-R5-JOURNAL`, `G-R5-MONITOR`), §5 (`AC-07`); **Rem** §3 (`R5`).
- **Technical Justification:**
  - **Architectural Defect Closed:** Eliminates self-referential dump tombstones and in-band monitoring single points of failure. **D** §6.3 specifies a three-phase **write-ahead off-site erasure protocol** (`prepare_pii_erasure` commits quarantined `target_manifest` → out-of-transaction `age`-encrypted, signed compare-and-swap append to a **separate private GitHub recovery-journal repository** → `apply_journaled_erasure` verifies receipt and scrubs all modern, JSON/free-text, notification, mail-proof, and **both** `legacy_archive.*_raw` and transitional `*_v0_table` bigint/UUID copies). Isolated restore verifies the independent off-site signed journal head against a high-water custody checkpoint—refusing to reopen traffic if the journal is missing, gapped, or rolled back, and never trusting the older dump's internal ledger.
  - **Independent Monitoring Consistency:** **D** §6.4 moves primary health/backup/journal-head monitoring onto an external, always-on operations-host hourly timer with a **non-email critical alarm** (independent of both Supabase availability and GitHub Actions backup schedules), deferring `P0` Brevo alerts when the database quota ledger is unreachable rather than bypassing `email_daily_quota_ledger`. `24h` RPO and `2h` RTO are honestly framed as rehearsed targets.
  - **Acceptance & Capability Gates:** Covered by `T-R5-ERASURE`, `T-R5-RECOVERY`, `T-R5-MONITOR`, and activation-blocking provisioning gates `G-R5-JOURNAL` and `G-R5-MONITOR`.

---

## 2. Inventory Consolidation & Owner-Decision Preservation Check

- **Inventory Clarifications Closed (`[SOURCE-OBSERVED]`):**
  - **D** §1.2 and §2.8 consistently enumerate **`45` distinct `public` tables** (`6 + 8 + 5 + 7 + 3 + 8 + 8 = 45`).
  - **M** §3.2 and **D** §2.3 `#7` agree that `site_settings.id uuid` is `PRIMARY KEY` and `site_settings.key text` is `NOT NULL UNIQUE`.
  - **D** §1.1, §6.1, and §6.3 consistently name the `4` canonical `legacy_archive` tables (`contact_messages_raw`, `events_raw`, `updates_raw`, `id_mappings`) plus up to `3` transitional retained original tables (`contact_messages_v0_table`, `events_v0_table`, `updates_v0_table` moved via separate `SET SCHEMA` and `RENAME`), preserving 100% of legacy source rows without forced deletion.
- **Owner Decisions (`Q1`–`Q9`) & Whole-University Scope Preserved:**
  - University-wide **IEEE University of Rwanda** institutional coverage (`IEEE UR SB`, multi-campus/college fields, preserved historical CST attribution, zero invented college-level IEEE chapters), canonical 5-state `AsyncResourceStatus` (`unconfigured | loading | empty | populated | error`), account-free public access with mandatory `full_name` + `email` (`Q7`), institution-owned Brevo templates across all Auth + app channels (`Q2`/`Q5`), manual-only Recycle Bin purge + `current + 1` version target overridden by pinned references + `168h` abandoned uploads (`Q6`), keyless URL-based Flickr initial integration (`Q9`), 5-role RBAC + `aal2` MFA (`Q3`), 7-hub `/admin` IA + pre-implementation visual specimen gate (`Q4`), NiCE domain-logic reuse rules (`Q1`), and retention schedules (`Q8`) all remain intact.

---

## 3. First Authorized Implementation Milestone & Mandatory Acceptance Gates

Upon **Gilbert Tuyambaze's explicit Phase 5.2 authorization** (and independently of the parallel Phase 5.3 Dashboard Visual Specimen approval gate required before `/admin` UI coding):

1. **First Authorized Implementation Milestone (`Phase 5.2 — Local / Disposable Migration, Authorization, Ownership & Recovery Harness` per P §3 & §4 line 119):**
   - Build a local/disposable PostgreSQL test harness pre-populated with legacy `bigint` `contact_messages`, `events`, and `updates` fixtures, role/`aal1`/`aal2` JWT test identities, deterministic clock control, and mocked GitHub/Brevo/ImageKit transports (**zero production migrations or live external mutations**).
   - Author `0001_preserve_and_quarantine_legacy.sql` through foundation schema, composite FKs, `projection_owner` fixed-column RPCs (`get_public_media`, `get_public_settings`), editorial `SECURITY INVOKER` views/search, `FOR KEY SHARE` concrete-owner locking triggers, single-policy RLS/MFA transition guards, last-admin deletion/deactivation triggers, and the local recovery/erasure harness.
2. **Mandatory Acceptance Tests Required to Exit Phase 5.2 Before Hosted Cutover or Later Sub-Phases:**
   - **Phase 5.2 Exit Gate (Local/Disposable Execution):** `T-R1` (positive & negative public projections), `T-R2` & `T-R2-V` (two-connection owner-delete/attach interleavings & version-only vs. whole-asset fencing), `T-RLS-01..02`, `T-REL-01`, `T-RBAC-01..05`, `T-GOV-01..02`, `T-MIG-01`, and `T-R5-ERASURE` / `T-R5-RECOVERY` / `T-R5-MONITOR` harness fixtures, plus hosted capability check `G-R1`.
   - **Subsequent Sub-Phase Activation Gates (Mandatory Before Live Feature Enablement):**
     - Before Auth/Email/Attendance activation (`Phase 5.4`): `G-R3`, `G-R4`, `T-R3-AUTH`, `T-R3-QUOTA`, `T-R3-SECRETS`, `T-R4-PROOF`, `T-R4-ABUSE`, `T-R4-PHONE`.
     - Before Live Media Cleanup (`Phase 5.5`): staging ImageKit private-delivery/quota verification (`T-MED-01..05`).
     - Before Live Erasure/Production Cutover (`Phase 5.6`–`5.7`): `G-R5-JOURNAL`, `G-R5-MONITOR`, Vercel institutional plan eligibility confirmation, and 100% pass on existing Phase 1–4 SSR & 7-width Chromium regression suites.

**Gate Status:** **STOPPED AT GILBERT TUYAMBAZE'S FINAL PHASE 5.1 → 5.2 AUTHORIZATION GATE.**

# Phase 5.2F — Database Acceptance and Engineering Handover

Date: December 9, 2026. Branch: `feat/ieee-redesign`. Engineer: Codex GPT Sol.

## Current owner disposition — December 9, 2026

**ACCEPTED AND CLOSED FOR LOCAL DEVELOPMENT.** Gilbert accepted Phase 5.2F and the entire Phase 5.2 milestone following [final independent approval with nonblocking conditions](PHASE_5_2F_FINAL_INDEPENDENT_ACCEPTANCE.md). Accepted baseline: **45/45 active tables, 15 migrations, six manifests, 110 native / 92 Supabase / 11 genuine Auth groups passed**. This supersedes historical pending-acceptance statements below; preserves all security and production conditions; and authorizes only checkpoint/Phase 5.3B plan preparation, not implementation or deployment.

## Disposition and authority

Gilbert accepted and closed Phase 5.2E for local development and authorized this acceptance/handover. His acceptance preserves [Copilot's independent 5.2E conditions](PHASE_5_2E_INDEPENDENT_VERIFICATION.md). This report consolidates implementation evidence; it is **not an independent acceptance or production approval**. Stop at the final independent database acceptance gate.

**F1 targeted remediation:** Gilbert authorized additive migration 0015 for the two missing approved tables. The executable native, Supabase SQL and genuine Auth inventory is now **45/45**. Final tests passed, independent verification completed, and Gilbert accepted this local baseline. The previous 43/45 discovery is retained as historical evidence, not an automatic waiver. No approved migration or manifest is rewritten.

## Controlling records

Reuse [master specification](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md), [database/security architecture (D)](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md), [implementation and acceptance plan (P)](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md), [architecture remediation](PHASE_5_ARCHITECTURE_REMEDIATION.md), [Antigravity final architecture verification](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md), and [executed implementation record](PHASE_5_DATABASE_IMPLEMENTATION.md). Independent [5.2D verification](PHASE_5_2D_INDEPENDENT_VERIFICATION.md), [D1/D2 re-verification](PHASE_5_2D_INDEPENDENT_REVERIFICATION.md) and [5.2E verification](PHASE_5_2E_INDEPENDENT_VERIFICATION.md) remain unchanged. Later implementation records supersede historical pending dispositions; owner acceptance does not erase recorded limitations.

## Inventory reconciliation

[SOURCE-OBSERVED] Enumerating the checked-in CREATE TABLE declarations against D §1.2 yields the following exact reconciliation, with no unexpected public application tables after 0015. Counts exclude views, functions, extensions and managed Auth/Supabase schemas.

| Approved domain | Approved | Implemented | Evidence |
|---|---:|---:|---|
| A Identity, scope and leadership | 6 | 6 | 0003, 0004, 0007 |
| B Institutional content and revisions | 8 | 8 | 0004 |
| C Media and gallery | 5 | 5 | 0003–0005 |
| D Events and attendance | 7 | 7 | 0004, 0009 |
| E Forms | 3 | 3 | 0003 |
| F Communications | 8 | 8 | 0003, 0009, 0014 |
| G Quotas, queues, erasure and audit | 8 | 8 | 0007, 0009, 0014, 0015 |
| **Total** | **45** | **45** | **0015 remediation awaits independent acceptance** |

The canonical names below are reused from D; all names are implemented after 0015.

| Domain | Approved count | Canonical names |
|---|---:|---|
| **A. Identity, Scoped Access & Leadership** | **6** | `user_profiles`, `user_role_assignments`, `staff_resource_assignments`, `admin_invitations`, `leadership_terms`, `officer_profiles` |
| **B. Institutional Content & Revisions** | **8** | `site_settings`, `technical_communities`, `news_articles`, `projects`, `research_entries`, `opportunities`, `resources`, `content_revisions` |
| **C. Unified Media Library & Gallery** | **5** | `media_assets`, `media_asset_versions`, `media_references`, `gallery_albums`, `gallery_items` |
| **D. Events, Sessions, Registrations & Attendance** | **7** | `events`, `event_sessions`, `session_qr_tokens`, `event_registrations`, `attendance_email_challenges`, `attendance_records`, `attendance_corrections` |
| **E. Unified Form Creation Center** | **3** | `forms`, `form_versions`, `form_submissions` |
| **F. Communications (CCC), Automations & Inbox** | **8** | `communication_contacts`, `email_suppressions`, `email_templates`, `email_template_versions`, `communication_campaigns`, `automation_workflows`, `automation_executions`, `internal_notifications` |
| **G. Quotas, Queues, Rate Limits, Erasure & Audit** | **8** | `email_daily_quota_ledger`, `email_outbox_queue`, `media_deletion_queue`, `api_rate_limits`, `provider_quota_snapshots`, `external_api_cache`, `pii_erasure_ledger`, `audit_activity_logs` |

[EXECUTED-CHECK] **Historical pre-0015 capture:** read-only `pg_class`/`pg_namespace` queries against the owned genuine Auth test database `ieee-auth-03d99556`, after all fourteen CLI migrations, confirm **43 public tables, 4 canonical legacy archive tables and 1 private recovery-control table**. All 43 public tables have RLS enabled and forced. The catalog names match the 43 source declarations exactly; both F1 tables are absent. The fresh installation has no original legacy source tables, as expected. The native populated-legacy suite separately verifies retained originals/row counts/identifiers and reconciliation. Catalog capture: `/tmp/ieee-52f-runtime-inventory.json` (schema metadata only).

The four canonical `legacy_archive` tables are `contact_messages_raw`, `events_raw`, `updates_raw`, and `id_mappings` (0001). Existing sources are additionally retained as `contact_messages_v0_table`, `events_v0_table`, `updates_v0_table` **when present**, with closed grants/RLS and identifiers preserved. They are transitional originals, not three extra active public tables. Empty installations do not invent original rows/tables. Raw digests and mapping keys are reconciled; approved later journaled erasure is distinct from migration data loss. `recovery_runtime.control` (0014) is private isolation metadata, not a 46th business table. Auth users, extension members and harness-only schemas are also outside the approved count.

## Migration and checksum authority

[EXECUTED-CHECK] The original fourteen SQL files verified through the five unchanged manifests; additive 0015 has its own sixth manifest:

| Manifest | Exact migration coverage |
|---|---|
| `supabase/migrations.sha256` | 0001–0006 |
| `supabase/security-migrations.sha256` | 0007–0008 |
| `supabase/operational-migrations.sha256` | 0009–0012 |
| `supabase/remediation-0013.sha256` | 0013 |
| `supabase/recovery-0014.sha256` | 0014 |
| `supabase/completeness-0015.sha256` | 0015 (new separate manifest) |

Evidence correction: the independent 5.2E report labels the first manifest as covering 0001–0014 and later refers to thirteen checksums. Actual file contents cover **six + two + four + one + one = fourteen**. This is a report-count discrepancy, not a hash mismatch; the independent record is preserved. The database-only CLI runner's fresh CLI-history check covers 0001–0006; subsequent SQL stages execute 0007–0015 with fault injection/retry. The genuine Auth runner now freshly applies **all fifteen through CLI history** (pre-remediation evidence below applied fourteen). These distinct execution paths must not be conflated.

| Migrations | Contract |
|---|---|
| 0001–0002 | Atomic legacy quarantine, archive isolation, extensions and projection capability |
| 0003–0005 | Prerequisite/public institutional schema, version/owner graph integrity |
| 0006 | Attendance-form eligibility and concurrent lifecycle preservation |
| 0007–0008 | Identity, five roles, MFA, scoped policies, audit, invitations and R1 projections |
| 0009–0012 | Operational tables, media fences, mail reservations, forms/attendance contracts |
| 0013 | Authoritative correction scope and ciphertext/key-version replay binding |
| 0014 | Recovery capabilities, contact/notification tables, write-ahead erasure and legacy reconciliation |

Migration 0015 adds the two approved provider tables, bounded RPCs, lifecycle guards and restoration invalidation. New corrections must use new numbered migrations and separate checksum evidence. Do not edit reviewed SQL or regenerate old manifests to conceal drift.

## Original acceptance baseline (before targeted 0015 remediation)

| Command | Current Phase 5.2F execution |
|---|---|
| `npm run db:verify:local` | **PASS — 99 groups, exit 0**, PostgreSQL 16.16; `/tmp/ieee-52f-native.log` |
| `npm run db:verify:supabase` | **PASS — 81 groups, exit 0**, PostgreSQL 17.12 / CLI 3.5.0; `/tmp/ieee-52f-pg17.log`; owned project stopped |
| `npm run db:verify:auth` | **PASS — 10 groups, exit 0**, genuine local GoTrue/PostgREST/JWT/TOTP; all fourteen CLI migrations; `/tmp/ieee-52f-auth.log` |
| Five checksum manifests | **PASS — all 14 SQL files** |

 SQL claim-based tests remain synthetic; GoTrue/PostgREST/TOTP tests use genuine local Auth. Fixtures contain synthetic identities only. No hosted database or provider is contacted by the database runners.

The initial native attempt reached recovery then stopped with ENOENT because the prior reviewer removed `/tmp/ieee-recovery-tools/age`. The existing checksum-pinned installer restored the official age v1.2.1 test binaries under `/tmp`; no system package or application dependency changed. This was a missing prerequisite, not a passing run. Final results supersede that interrupted attempt.

Reproduce with Node 22.23.2, native PostgreSQL 16, Docker and exact Supabase CLI 3.5.0:

```sh
node scripts/recovery/install-test-tools.mjs
npm run db:verify:local
npm run db:verify:supabase
npm run db:verify:auth
sha256sum --check supabase/migrations.sha256 supabase/security-migrations.sha256 supabase/operational-migrations.sha256 supabase/remediation-0013.sha256 supabase/recovery-0014.sha256 supabase/completeness-0015.sha256
git diff --check
```

Run the two Docker suites sequentially. Runners own randomized disposable projects/clusters, use fixed local sockets/allowlisted environments, reject connection arguments, and clean up only their resources. No `.env` or production credential is needed. The baseline comprises aggregate groups containing multiple assertions; group totals are not counts of individual scenarios. Unchanged frontend suites are outside this database-only acceptance rerun.

## Requirements → implementation → executable verification

| Requirement | Implementation authority | Executable evidence / remaining activation gate |
|---|---|---|
| R1 Public projection authorization | 0007–0008; 0014 isolation gate; bounded `get_public_settings`/`get_public_media`, publication/parent predicates, column grants, NOLOGIN projection owner | `assert-security.sql`, `assert-institutional-access.sql`, `security-checks.mjs`; positive and negative projections, role inheritance denial; genuine public API checks in `verify-auth.mjs`. Hosted ownership/role capability G-R1 remains. |
| R2 Concurrent ownership and media fences | 0005 owner graph, immutable versions; 0010 durable deletion/version fences | `owner-concurrency.mjs` exercises both interleavings; `assert-operational-media.sql`, operational two-session tests cover pinned/protected versions and post-fence rejection. Remote ImageKit deletion/delivery remains unexecuted. |
| R3 Shared Brevo recipient-unit quota and Auth secrets | 0009, 0011; 0013 ciphertext/key replay fingerprint; 0014 pending-erasure dispatch gate | `assert-operational-delivery.sql`, `operational-checks.mjs`, `assert-52d-pass-replay.sql`, `remediation-52d-checks.mjs`: concurrency, rollover, conflicting replay, unknown delivery; G-R3 real Auth Hook coverage, templates, secret transport and Brevo accounting remain. |
| R4 Account-free attendance proof/abuse | 0006 eligibility; 0009, 0012 issuance/admission; 0013 authoritative correction scope; trusted `attendance-proof.mjs` | `assert-attendance-form.sql`, `attendance-form-checks.mjs`, `assert-operational-attendance.sql`, `assert-52d-correction-scope.sql`; concurrent lifecycle, rate budgets, purpose-bound HMAC/CSPRNG, MFA/scope and replay. G-R4 production HMAC custody and trusted proxy/NAT behavior remain. |
| R5 Erasure-safe backup/recovery/monitor | 0014; `scripts/recovery/`; private capabilities; signed encrypted external journal contract | `assert-recovery-foundation.sql`, `recovery-checks.mjs`, `contract-checks.mjs`: actual local dumps, rollback/retry, concurrent CAS, stale/tampered journals, old backup replay, canary absence and non-email alarms. G-R5-JOURNAL/MONITOR and hosted release remain. |
| Q1 Selective NiCE reuse | Domain behavior only in attendance/form contracts; no imported participant data/credentials/branding | Synthetic attendance tests; signed provenance/license adaptation note and application integration remain pre-Phase-5.4 gates. |
| Q2 Institution sender/templates | Immutable email template versions and shared reservation contract | Local mail-contract tests; verified sender, monitored Reply-To, DNS and actual institution-owned Auth/application mail via Brevo remain gated. |
| Q3 Five roles and MFA | 0007–0008 permissions; 0013 override scope; no client metadata authority | `assert-security.sql`, `assert-invitations.sql`, restricted-login escalation probes, last-admin concurrency; genuine five-role/JWT/TOTP/API tests. |
| Q4 Seven admin hubs, university scope | Existing institutional campus/college fields/settings and scoped ownership; historical CST remains attributed | Institutional fixture/constraint tests; administration UI is separate, no dashboard implementation authorized here. |
| Q5 300/day UTC budget | 0011 recipient-unit reservations: standard 290 and P0-only emergency reserve; unknown sends not refunded | Delivery quota/boundary/concurrency tests. Production account sharing, provider units/reset/reconciliation require staging evidence. 0015 now persists diagnostic snapshots/cache with closed raw access; snapshots cannot authorize or refund email reservations. |
| Q6 Configurable ImageKit retention | 0010 manual trash purge, current+previous target overridden by all protected/pinned refs, 168h abandoned uploads, eligible orphan fencing | Operational media tests; real private assets, signed delivery and provider lifecycle remain activation gates. |
| Q7 Mandatory identity, optional phone | Immutable validated schemas; mandatory name/email; account-free trusted intake, optional-default phone and configurable strict duplicate rule | Form validator/attendance tests reject anonymous or invalid intake; real proxy/identity delivery integration remains. Public browsing stays anonymous. |
| Q8 Retention and controlled deletion | 0014 bounded policies, write-ahead prepare/journal/apply, legacy+JSON+mail scrubbing; 12/24-month rules and mail policy | Recovery and operational tests; full live linkage inventory, accommodation-note retention and unsupported identity/consent surfaces need explicit coverage before activation. Do not equate passing synthetic scopes with universal erasure coverage. |
| Q9 Keyless Flickr baseline | Existing media provider/source fields, zero hosted-byte assumption; no Flickr deletion dispatch | Media SQL tests plus 0015 safe metadata/cache expiration tests; actual upstream oEmbed owner validation, optional album sync and institutional hosting-plan eligibility remain unverified. |

## Authoritative application integration contracts

SQL declarations and final grants in migrations are authoritative for exact arguments, enums and return types; use generated types from the accepted local schema later, not copied architecture pseudocode or obsolete function definitions. Later replacements in 0013/0014 supersede 0011/0012 bodies. A public-schema function is **not automatically a client RPC**: consult EXECUTE ACLs and internal permission predicates.

| Caller / boundary | Supported contract | Required integration behavior |
|---|---|---|
| Anonymous/browser public reads | Column-limited `*_public_v` views and `get_public_settings(text[])`, `get_public_media(uuid[])` | Never query raw private settings/media/PII as a substitute. Honor published status, nonnull nonfuture timestamps, eligible parent/consent/private-file predicates. Treat denied/unconfigured as separate from empty; retain the approved five-state `AsyncResourceStatus`: `unconfigured | loading | empty | populated | error`. |
| Authenticated staff | `set_staff_role`, `set_staff_active`, `assign_staff_resource`, `create_admin_invitation`; setting/session mutation and staff submission RPCs; explicitly granted editorial column operations | Send genuine Auth JWT; derive role/actor/aal from verified claims and locked authoritative records. No client role/owner/approved_by override. Require operation permission AND scope; mandatory aal2 for privileged permissions. Never copy SQL fixture claim injection into a service. |
| Trusted invitation server | `claim_admin_invitation(text)`, `finalize_admin_invitation(uuid,uuid,text)` | Use server-held service credentials; verify confirmed `auth.users` email, token expiry/revocation, inviter authority and replay. No client-supplied accepted role/user identity. Initial-admin bootstrap is owner-only, not service-role API. Invitations return a raw token once: do not log/cache it. |
| Account-free form/attendance Edge | `op_submit_form(uuid,integer,jsonb,uuid)`, `op_register_event`, `op_issue_attendance_challenge`, `op_admit_attendance` (service role) | Validate request bounds/origin/abuse and canonical identity server-side; pin immutable form version. Generate CSPRNG tickets/OTP and purpose-bound HMAC with protected versioned keys; server derives IP hash, scope and flow context. Idempotency key is payload-bound, not authorization. No direct participant table writes/browser service key. |
| Staff attendance | `op_create_qr`, `op_revoke_qr`, `op_record_manual_attendance`, `op_correct_attendance(uuid,text,text)` | Normal staff JWT plus approved scope/permission/MFA. Correction resolves stored attendance→session→event; never accept caller scope IDs as proof. Preserve correction reason/history and actor audit. |
| Media Edge/worker | `op_media_delete`, `op_claim_media_deletion`, `op_complete_media_deletion`, `op_activate_media_version` | Durable fence/lease before remote work; observe protected/reference/version rules. Only eligible ImageKit files may be deleted; no Flickr/static-repository remote deletion. Verify provider replies before completing lease; no HTTP call inside SQL transaction. |
| Communication Edge/Auth Hook/worker | `op_reserve_delivery_envelope`, `op_begin_delivery`, `op_record_delivery`, `op_delivery_webhook` | Reserve recipient units atomically across Auth, OTP, app, campaign and test channels before sending. One institution-owned Brevo path. Authenticate Hook/webhook signatures; map actions and secure email-change recipients exactly. Bounded secret ciphertext only; keep keys/raw OTP/tickets out of logs/DB JSON. Reuse exact envelope payload on retry; rotation uses separate lifecycle/generation. Unknown acceptance requires reconciliation, not blind retry/refund. |
| Provider observations and cache | `get_provider_quota_snapshots()` (authenticated ADMIN + aal2); server-only `op_store_provider_snapshot`, `op_store_external_cache`, `op_get_external_cache`, `op_prune_external_cache` | No raw table grants. Derive canonical cache keys and verify public upstream provenance; retain only allowlisted metadata, supply explicit finite expiry, prune expired entries, reject stale snapshots. Metrics never authorize email quota. Recovery isolation fences calls and invalidates both tables. No live adapter is activated. |
| Dedicated migration capability | `migration_classify_legacy`, `migration_backfill_contact`, `migration_reconcile_legacy` | Private trusted connector only; classify verified facts, retain IDs/digests, refuse unknown shapes/mapping conflicts. No invented historical institutional facts or automatic broad backfill. |
| Dedicated privacy/recovery capability | `recovery_prepare_erasure`, `recovery_apply_erasure`, `recovery_retention_scope`; recovery-only isolation/import/invalidation functions | Not available to anon/authenticated/service_role. Trusted adapter cryptographically verifies current external journal/custody and receipt before SQL apply. Database checks bounded receipt/manifest binding, not Ed25519. Journal before destructive action; failure retains quarantine. Follow [recovery runbook](../ops/recovery/RUNBOOK.md). |

Permissions are operation-specific, not one universal admin flag. ADMIN/APPROVER may publish with aal2; EDITOR edits within allowed scope without publication authority; COORDINATOR manages assigned activities/forms; VIEWER has permitted staff read surfaces, never implicit participant PII. Specific ACLs and helper permission map in 0007–0014 override these summaries. D1 adds narrower authoritative correction scope for Approvers. Audit actor identity is derived, not supplied; trusted service boundaries must authenticate the actor when an application workflow needs staff attribution. All NOLOGIN/projection/privacy/recovery/migration roles remain unavailable through direct/indirect API membership. Do not expose private connector credentials through the frontend or generic Edge SQL execution.

Each RPC transaction owns locks, constraints, quota/idempotency writes and audit together. Respect established lock ordering (identity, attendance, mail, privacy); retry bounded serialization/lock failures using the same legitimate operation identity. Never split a transactional authorization/preflight and mutation across arbitrary HTTP requests. Durable leases/fences bridge provider calls; an HTTP timeout is not proof that the provider did nothing. Treat stable SQL error/status contracts as bounded failures without returning SQL internals or sensitive payloads.

## Outstanding conditions and release ownership

| Gate | Evidence required before activation |
|---|---|
| **F1 targeted remediation acceptance** | 0015 implements both approved tables; final 45-table inventory, lifecycle/security/concurrency tests and independent verification are required. No waiver assumed. |
| G-R1 hosted security capability | Supported role/ownership/SET membership semantics, extension permissions, RLS/column grants and positive/negative public API projections on intended hosted target. |
| G-R3 institution/Brevo/Auth | Complete action and security-notification Hook coverage, signed requests/retries, owned templates, verified sender/DNS/Reply-To, all-channel quota units and rollover, secure email-change mapping, webhook authenticity and timeout reconciliation. Disable unsupported flows; no SMTP/provider bypass. |
| G-R4 identity/proof | Production secret/key rotation custody, CSPRNG/HMAC Edge behavior, trusted proxy IP/NAT limits, secure ticket/OTP transport, expiration/replay, phone policy and legitimate participant fallback. Email proof does not establish physical presence by itself. |
| Media/providers | Real ImageKit private assets/signed transformations/immutable versions/reference-safe deletion; Flickr owner/oEmbed checks; real provider/account free-tier limits. 0015 diagnostic persistence is local-only and does not establish real provider figures. |
| G-R5-JOURNAL/artifacts | Separate private institution repository/App ACLs, immutable entries/CAS and acknowledgement recovery; protected keys/rotation/current-head custody; encrypted private backup upload/access/retention and supported hosted/Auth export/restore dependencies. |
| G-R5-MONITOR/release | Maintained independent operations host hourly timer, restricted probes, working non-email alarms/operator coverage and pulse checks; owner/custodian release, latest-head recheck, paused workers/traffic and reconciliation. Local `ready_for_custodian` is not release authorization. |
| Privacy and legacy cutover | Verified source inventory, retention/legal consent basis, full linkage policy coverage, unknown scopes fail closed, real legacy reconciliation and approved rollback boundaries. No production data was inspected. |
| Deployment/application | Institutional plan eligibility, NiCE provenance/license record, staging/auth/provider tests and frontend application/security/accessibility checks. Native 200% zoom, screen-reader testing, branding permissions, external destinations and hosting rewrites remain separately tracked release requirements. |

RPO 24h/RTO 2h remain targets; local aggregate timing is not a production guarantee. No daily offsite backup workflow, GitHub journal transport, independent host or live provider is provisioned by this handover. No provider capability is asserted from unsupported assumptions. The next action is independent acceptance review of 0015 and this evidence, followed by Gilbert’s final database acceptance. Application development must not treat activation gates as complete.

## Original delivery record (before targeted 0015 remediation)

[EXECUTED-CHECK] Final baseline is **99 native / 81 Supabase SQL / 10 genuine Auth groups**, all exit 0. Native PostgreSQL 16.16 and Supabase PostgreSQL 17.12 used Node 22.23.2 and CLI 3.5.0 where applicable. A before/after SHA-256 snapshot proves all fourteen migrations **and the five manifest files themselves** unchanged; runtime/source table names match. Final five manifest checks, document-link checks, affected-document whitespace and `git diff --check` passed. Read-only `docker ps` returned no running containers after owned-project cleanup. No verification process remains active.

Changed for Phase 5.2F: this handover, `DECISION_LOG.md`, `PROGRESS.md`, and a handover pointer in `PHASE_5_DATABASE_IMPLEMENTATION.md`. Earlier uncommitted implementation/review files are preserved; they are not attributed to this documentation-only milestone. No migrations, production code, runner assertions or dependencies were changed for this acceptance. No frontend test rerun was needed.

**Historical gate outcome before remediation:** evidence delivered with F1 blocking the 45-table completion claim; the 0015 targeted remediation and final evidence below supersede that inventory limitation after independent acceptance. Gilbert's 5.2E acceptance remains recorded and all infrastructure conditions remain binding. No self-approval, automatic waiver, next-phase implementation, hosted/live operation, commit, push or deployment.

## Targeted F1 remediation — migration 0015, December 9, 2026

Gilbert explicitly authorized the missing approved tables through a new additive migration. Migrations 0001–0014 and all five earlier manifests remain frozen. `supabase/completeness-0015.sha256` records 0015 separately. This section is implementation evidence, not independent approval.

[SOURCE-OBSERVED] `20261209001500_provider_observations_and_cache.sql` implements D §2.8 exactly: snapshot `provider text PRIMARY KEY` with five approved providers; required `metrics_json`, `allowance_json`, three-state `sync_status`, nullable `last_error`, and `last_synced_at DEFAULT now()`; cache `cache_key text PRIMARY KEY`, required `provider`, `payload_json`, finite `expires_at`, `updated_at DEFAULT now()`. No FK is specified for either table: provider identifiers and external cache keys are not institutional row references. Primary-key indexes and an expiry index provide unique current observations and bounded cleanup scans. No synthetic/provider row is seeded by migration.

Security/lifecycle refinements implement the approved no-secret/deny-by-default boundaries:

- Both tables enable and FORCE RLS, revoke raw access from every API/projection/privacy/recovery/migration role, and have no public policies. Only bounded SECURITY DEFINER RPCs have explicit execution grants, empty search paths and server/permission checks.
- `op_store_provider_snapshot(text,jsonb,jsonb,text,text,timestamptz)` is trusted-server only. Finite nonfuture observation times, numeric-only bounded nonnegative metric/allowance maps and fixed error codes reject raw credentials, responses and participant fields. Newer observations replace one current row; identical same-time replay succeeds, stale/equal-conflicting updates return false without mutation. No invented snapshot history or fixed retention period is introduced.
- `get_provider_quota_snapshots()` requires `system.manage` (active ADMIN + aal2). It returns no rows during recovery isolation. Snapshots are diagnostic observations, never used by `op_claim_brevo_units`/mail reservations or as substitutes for media in-flight byte authority.
- `op_store_external_cache(text,text,jsonb,timestamptz)`, `op_get_external_cache(text)` and `op_prune_external_cache()` are trusted-server only. The initial admitted payload is public keyless Flickr metadata: canonical IEEE Rwanda source/author URLs, approved static Flickr image URLs, fixed provider/type/version strings, bounded dimensions/title. Unknown fields, upstream HTML, credentials, participant fields, signed/private URLs and unknown cache providers are rejected. Cache keys use `flickr:oembed:<64 lowercase hex>`; the future trusted adapter must derive the hash from the canonical verified request and verify upstream provenance. Shape/URL checks do not independently prove that free text is non-sensitive or that a remote photo exists; the adapter must enforce that boundary. No provider request is made here.
- The architecture specifies an explicit expiration, not a numeric TTL. Writes require a finite future expiry, reads check the current clock and return NULL after expiry, and idempotent maintenance deletes only expired entries. The current row replaces old payloads; no cache history is retained. Future cache payload types require an explicit reviewed allowlist, not arbitrary JSON storage.
- Provider RPCs take a shared lock on the private recovery-control row. Recovery isolation takes the conflicting row lock and then clears rebuildable cache / marks all snapshots unconfigured with `RECOVERY_RECONCILIATION_REQUIRED`. Both interleavings are tested so an in-flight observation cannot escape restoration invalidation. Recovery release remains external; no worker/provider is enabled.

Verification boundary: the existing real encrypted dump/restore groups still run at the 0014 boundary before installing 0015. The new provider invalidation is executed through actual recovery-control SQL transitions and both concurrent interleavings; these results do not claim a hosted full-platform restore or live provider reconciliation.

Traceability supplement: **R1/Q3** → forced RLS, precise RPC ACLs and Admin/MFA read; **R3/Q5** → snapshot/ledger independence and unchanged atomic reservation tests; **R5/Q8** → clock-based cache pruning, no retained history and recovery isolation/reset races; **Q9** → safe IEEE Rwanda public Flickr metadata only. All other R1–R5/Q1–Q9 mappings and owner decisions remain binding.

Executable coverage: `scripts/database/completeness-checks.mjs` extends both SQL runners **after** their unchanged 99/81 groups. It freezes all five earlier manifest bytes and their fourteen migrations, checks the separate 0015 digest, injects failure before COMMIT, verifies rollback, retries, asserts exact 45 names/column types/indexes/forced RLS and canonical archives, executes `assert-provider-security.sql` and `assert-provider-lifecycle.sql`, and runs genuine two-connection snapshot/cache/recovery races. The genuine Auth runner preserves ten groups and adds actual service/staff JWT boundaries and exact fresh 45-table/15-migration checks.

Actual corrected test failures: the populated legacy fixture leaves `synthetic_event_links` in public for FK preservation testing; after all 99 regressions it is now moved intact (including its FK) to the existing private harness schema before exact production inventory verification. The exact 45-name assertion was retained. A stale-time fixture mistakenly used yesterday against a deliberately 2020 observation; it was corrected to an older synthetic timestamp without changing the guard. Initial runs stopped on these failures and are not counted as passes.

[EXECUTED-CHECK] Native PostgreSQL **16.16: 110 groups passed, exit 0** (`/tmp/ieee-52f15-native.log`). Database-only Supabase PostgreSQL **17.12**, exact CLI **3.5.0: 92 groups passed, exit 0** (`/tmp/ieee-52f15-pg17.log`). Each retains its original 99/81 groups and adds eleven completeness groups. Native verifies populated legacy preservation; Supabase verifies empty canonical archives plus its existing synthetic fixture paths. Both assert the exact 45 public table names and forced RLS. Owned PG17 project cleanup completed. Genuine local Auth/API/TOTP: **11 groups passed, exit 0** (`/tmp/ieee-52f15-auth.log`), preserving all original ten groups and adding real service/JWT provider-contract checks. Admin aal1 is denied before genuine TOTP enrollment; Admin aal2 reads the snapshot afterward; Approver, Editor, Coordinator, Viewer, deactivated staff and anonymous requests are denied. No SMTP/Brevo delivery occurred. Hosted provider requests, quotas, private keys, actual cache ingestion, monitoring and production scheduling remain unexecuted gates.

### Final targeted remediation disposition

[EXECUTED-CHECK] **110 / 92 / 11 groups passed**, all exit 0, preserving the original 99/81/10. The fresh genuine Auth project `ieee-auth-16081c2f` applied all **15** migrations via exact CLI 3.5.0. Read-only catalog capture `/tmp/ieee-52f15-catalog.json` confirms **45 public tables with enabled/forced RLS, four canonical archives, one private recovery-control table**, excluding managed schemas and harness data. Both SQL suites independently assert every approved table name, not merely the count.

All **six** manifest checks pass. The original 14 SQL files and five manifest files remain byte-for-byte equal to the pre-remediation snapshot; 0015 is hashed separately. Final syntax, affected-document/new-file whitespace, handover links and `git diff --check` passed. Read-only `docker ps` confirmed no running containers after owned-project cleanup. No acceptance test process remains running.

Changed for targeted remediation: new migration 0015 and its manifest; `completeness-checks.mjs`; two synthetic provider assertion files; three database verification runners; this handover plus implementation/progress/decision records. No unrelated implementation or independent review document was modified.

**F1 is resolved, independently verified and accepted by Gilbert for local development.** This is not implementer self-approval or Gilbert's final database acceptance. All hosted/provider/Auth email/key custody/offsite/monitor/custodian-release conditions remain unchanged. Stop at final independent database acceptance. No frontend work, hosted/live operations, commits, pushes or deployments.

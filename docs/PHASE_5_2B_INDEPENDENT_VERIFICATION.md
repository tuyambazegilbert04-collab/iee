# Phase 5.2B — Independent Institutional Database Verification

- **Date:** 2026-12-07
- **Reviewer:** GitHub Copilot
- **Implementation under review:** GPT Sol, Phase 5.2B
- **Decision:** **APPROVED WITH CONDITIONS**

## Decision

[EXECUTED-CHECK] The 23-table milestone passes the requested native PostgreSQL 16 suite (34 aggregate groups), the database-only Supabase CLI 3.5.0/PostgreSQL 17 suite (16 groups), and retains the original 21 Phase 5.2A groups.

[SOURCE-OBSERVED] One material contract gap remains: `event_sessions.checkin_form_id` is a plain FK, but the approved architecture requires a **published session-attendance form**. I reproduced a session referencing a draft `general_institutional` form. The existing relationship tests do not reject this state.

The schema may continue to be exercised locally, but **do not treat Phase 5.2B as ready for Phase 5.2C** until this form-purpose/status invariant is enforced and tested. This review does not authorize hosted use, live feature activation, or progression beyond Gilbert’s Phase 5.2B gate. Other Phase 5 gates listed below remain separate.

## Inventory and architecture reconciliation

[SOURCE-OBSERVED] The three new migrations create exactly **23 public tables**: the 14 requested institutional/content tables plus nine dependency/reference tables. The set matches the approved 45-table inventory; it does not claim that all 45 tables or all Phase 5.2 exit contracts are implemented.

| Migration | Count | Tables |
|---|---:|---|
| `20261207000300_content_prerequisites.sql` | 8 | `user_profiles`, `media_assets`, `media_asset_versions`, `email_templates`, `email_template_versions`, `forms`, `form_versions`, `form_submissions` |
| `20261207000400_institutional_content.sql` | 14 | `leadership_terms`, `officer_profiles`, `site_settings`, `technical_communities`, `gallery_albums`, `gallery_items`, `events`, `event_sessions`, `news_articles`, `projects`, `research_entries`, `opportunities`, `resources`, `content_revisions` |
| `20261207000500_content_integrity.sql` | 1 | `media_references` |

These are all members of the architecture’s 45-table inventory. The other 22 remain unimplemented: `user_role_assignments`, `staff_resource_assignments`, `admin_invitations`, `session_qr_tokens`, `event_registrations`, `attendance_email_challenges`, `attendance_records`, `attendance_corrections`, `communication_contacts`, `email_suppressions`, `communication_campaigns`, `automation_workflows`, `automation_executions`, `internal_notifications`, `email_daily_quota_ledger`, `email_outbox_queue`, `media_deletion_queue`, `api_rate_limits`, `provider_quota_snapshots`, `external_api_cache`, `pii_erasure_ledger`, and `audit_activity_logs`.

The primary structural contracts observed in the migrations match the corresponding D §§2.2–2.6 entries:

- The new entity identifiers are UUIDs; `form_versions` correctly uses composite primary key `(form_id, version)`. `user_profiles.id` references `auth.users(id)`.
- Cyclic references are introduced after both endpoint tables exist. The migrations establish the media asset/version and form/template version composite relationships; add event/gallery links after both tables exist; and add concrete ownership triggers only after owner tables exist.
- The composite media-version ownership constraints use unique `(media_asset_id, id)` targets. Form and email-template version pointers use deferred composite FKs. `form_submissions` references `(form_id, form_version)`.
- Required unique constraints and indexes include slugs/keys, media file IDs/paths and version numbering, `(album_id, media_asset_id)`, `(entity_type, entity_id, revision_number)`, one-current leadership term, partial submission idempotency, FK lookup indexes, publication indexes, and GIN search-vector indexes.
- FK actions and checks include the approved media restrictions, event/session and album links, required session form reference, publication timestamps, detail-body minimums, valid event/session times, project team-consent publication, verified-research URL, and verified-charter requirements.
- New constraints were validated in the execution environment; the institutional assertions check for unvalidated constraints, missing FK targets, composite-version mismatches, required-field failures, duplicates, and selected deletion behavior. Source inspection confirms the declared fields and types in the three migration files follow the corresponding approved table definitions.

The 45-table inventory’s later RBAC, MFA, public projection, attendance, provider, quota, and erasure tables are not part of this milestone. They are not represented as present or verified.

## Integrity, governance, and access findings

### Publication and institutional governance

[SOURCE-OBSERVED] Publication-status tables default to `draft` and require `published_at` whenever status is `published`. The tests reject missing publication timestamps and unauthorized publication states for officer portraits, confirmed local chapters/affinity groups without charter evidence, projects without team consent, unsupported verified-student-publication links, and insufficient detail bodies. Future publication timestamps are valid stored data; no public read policy or projection is created in this milestone, so public visibility behavior is not claimed tested.

[SOURCE-OBSERVED] Whole-university scope is represented using the approved affiliation fields, event scopes, and settings; no college/campus lookup tables or CST-only assumptions were introduced. Historical CST attribution is retained separately from current verified officer identity/consent. Community tiers distinguish confirmed local chapters/affinity groups from global IEEE societies and collaborations. The fixtures use synthetic UR labels and explicitly synthetic historical provenance; they do not assert real branch or officer facts.

### Public access and functions

[SOURCE-OBSERVED] All 23 new tables enable and force RLS, have no policies, and revoke table privileges from `PUBLIC`, `anon`, `authenticated`, `service_role`, and `projection_owner`. No public views, projection RPCs, feature API grants, or `SECURITY DEFINER` functions are introduced. The 14 added helper functions are non-definer functions with empty `search_path` where applicable and explicit execute revocations. They do not form an API-accessible privileged mutation path.

[EXECUTED-CHECK] The native and Supabase access assertions each attempted SELECT/INSERT/UPDATE/DELETE/TRUNCATE against all 23 tables for `anon`, `authenticated`, `service_role`, and a synthetic role granted membership in those API roles: **460 expected permission denials per matrix run**. The populated native archive matrix independently retains its 308-denial direct/inherited checks per invocation. Supabase’s final reset also passed the institutional fixture, governance, and 460-denial assertions.

**Test-quality caveat:** `assert-institutional-access.sql` creates the synthetic `INHERIT` role and grants it membership in all three API roles, then executes the denial matrix, but does not explicitly assert effective membership with `pg_has_role`. The source establishes the intended inheritance setup; nevertheless, add an explicit effective-membership assertion so a future `NOINHERIT` or changed membership setup cannot leave the inherited-role dimension passing vacuously.

### Integrity triggers and concurrency

[EXECUTED-CHECK] The assertions exercise owner existence for revisions/media references, failed and successful media-version links, field-to-reference synchronization, immutable version/revision data, protected milestone/reference deletion, and cleanup. Two genuine-session interleavings were run for media references and revisions: admission-first blocks owner deletion and then cleanup leaves no orphan; delete-first blocks admission and a retry rejects the absent owner.

**Confirmed contract defect — session check-in form semantic integrity:**

- Approved architecture [`PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md`](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md), §2.5, describes `event_sessions.checkin_form_id` as referencing a **published attendance form**.
- Migration `20261207000400_institutional_content.sql` defines only `FOREIGN KEY (checkin_form_id) REFERENCES public.forms(id) ON DELETE RESTRICT`. It does not enforce `form_purpose = 'session_attendance'` or `status = 'published'`, nor does it lock/check the form on updates.
- `assert-institutional.sql` tests a missing form ID, but not a draft form or a form with a different purpose.
- **Independent counterexample:** on a disposable PostgreSQL 16 cluster, I applied migrations 0001–0005 and the synthetic fixture, then changed the referenced form to `form_purpose='general_institutional', status='draft'`. The session continued to reference that form; the query returned `true`. The temporary cluster was stopped and removed.

This is a relational-integrity gap, not just an untested assertion. Require enforcement of the approved semantic relationship (including update races/form demotion) and adversarial tests before Phase 5.2C relies on session check-in forms. No repair was made.

### Legacy archive and migration atomicity

[EXECUTED-CHECK] All 21 Phase 5.2A foundation groups passed inside the native run. These include synthetic legacy preservation, bigint identifiers/payloads/digests, quarantine/permission tests, collision/failure/lock behavior, and dump/restore. The new migrations’ post-statement injected failures and retries passed on both native and Supabase database paths; the legacy archive fingerprint remained unchanged.

Migrations 0001 and 0002 remain byte-identical to the hashes recorded by the preceding Phase 5.2A verification:

```text
6411ece7a812e2c52f08b0416c71b49a255f218b88cb123005e5409681179cdd  20261207000100_preserve_and_quarantine_legacy.sql
217009f08f79f29247260e181e84f211c8562a8d56c9f079814670fb68cfc1f3  20261207000200_foundation.sql
```

The approved architecture document’s inspected hash is `4a3d6a0a2b046791724587bece22a349b04c15b5abd2b1f663cec929a917fb5a`. No migrations or architecture documents were edited during this review.

## Fixtures, credentials, and data provenance

[SOURCE-OBSERVED] None of the three migrations contains seed `INSERT`/`COPY` statements. The institutional fixture uses fixed synthetic UUIDs, reserved `.invalid` email/URL domains, synthetic role/content descriptions, and placeholder campus/college text. No real participant records, real emails, credentials, or verified institutional facts were introduced by the inspected migration/fixture code. The tagged `.env` file was not opened or loaded. The Supabase verifier uses a fixed child environment, temporary project directory/configuration, and local Docker socket; it did not use a hosted connection or supplied environment URL.

The optional `docs/PHASE_5_DATABASE_TEST_MATRIX.md` was not present.

## Commands executed and results

Environment: Node **v22.23.2**, npm **10.9.8**, native PostgreSQL **16.15**, Docker server **29.1.3**.

Native suite:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH npm run db:verify:local
```

**Result:** exit code 0; **34 aggregate check groups passed**, including the original **21 Phase 5.2A groups**, three migration failure/rollback/retry pairs with archive fingerprints, institutional constraints/governance/access assertions, and four owner-concurrency interleavings.

Docker-backed local Supabase suite:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH npm run db:verify:supabase
```

**Result:** exit code 0; **16 aggregate check groups passed** using exact Supabase CLI **3.5.0** and database-only local Supabase PostgreSQL **17.12**. Config validation passed; only the project's PostgreSQL container ran. The run covered migration rollback/retry and archive fingerprints, institutional constraints/access, owner concurrency, then a fresh local CLI reset and exact five-version migration-history comparison. The final CLI-created database passed fixtures/governance and the 460-denial API matrix.

The verifier stopped its temporary project after success. Follow-up `docker ps -a` showed **no containers**, and `find /tmp -maxdepth 1 -type d -name 'ieee-52b-supabase-*'` found **zero temporary directories**. No unrelated frontend/browser suites were run.

## Remaining conditions and Phase 5.2C recommendation

1. **Do not advance to Phase 5.2C until the check-in form's published/session-attendance invariant is enforced and tested**, including changing a referenced form’s status/purpose and concurrent form/session updates.
2. Make the inherited-role permission test assert actual effective membership before counting its denials.
3. Keep the remaining Phase 5 gates open: positive/negative public projection behavior, scoped RBAC/MFA and governance tests, hosted capability `G-R1`, provider operations, Auth/email/attendance, encrypted backup/erasure recovery, and monitoring.
4. Preserve local-only scope and wait for Gilbert’s explicit Phase 5.2B acceptance/progression authorization.

**Recommendation:** **Not ready for Phase 5.2C** until condition 1 is closed and independently verified. Phase 5.2B is **APPROVED WITH CONDITIONS** for continued local development only; no hosted database was contacted, no live services were operated, no system packages were installed, and no implementation files were changed.

## Final targeted re-verification — December 7, 2026

**Final decision: APPROVED WITH NONBLOCKING CONDITIONS.** The previously reported active-session/form eligibility defect is closed for local development: both requested database suites pass, and the focused tests reject the original counterexample once its session is active. The superseded “not ready for Phase 5.2C” recommendation above records the earlier state; this final addendum is the current targeted decision. This does not authorize Phase 5.2C or hosted use.

### Migration 0006 and focused contract checks

[SOURCE-OBSERVED] Migration `20261207000600_attendance_form_integrity.sql` adds the lifecycle enforcement in a forward-only migration with its own `BEGIN`/`COMMIT`. It adds no tables, data repair/deletion, public grants, RLS policies, or feature activation. It serializes form/session/version configuration writes, requires READ COMMITTED for active lifecycle changes, validates the referenced published attendance form and immutable version, and rejects installation if invalid active rows already exist rather than silently changing them.

[EXECUTED-CHECK] The permanent focused runner reproduced the earlier failure state by first making the seeded session active and its linked form draft/general-purpose, then confirmed that invalid state existed before applying 0006. Applying 0006 to that invalid active state was rejected and left no enforcement helper behind. The migration then succeeded on a clean retry.

[EXECUTED-CHECK] `assert-attendance-form.sql` passed its targeted INSERT and UPDATE cases:

- Eligible, published `session_attendance` forms with a real, nonfuture published version are accepted.
- Activation or reassignment using draft, archived, general-purpose, future-published, nonexistent, or version-invalid forms is rejected.
- A draft session remains configurable with draft/general-purpose or archived forms; the original draft counterexample is therefore not incorrectly forbidden.
- Status, purpose, publication-time, and published-version changes that would invalidate an active session are rejected. A valid new immutable version can be selected without rewriting the existing submission's version.
- Closed/archived session references and existing form submissions/version rows remain present through the tested lifecycle changes.

[EXECUTED-CHECK] Both genuine two-session race orders passed. Activation-first blocks a concurrent form archival, then rejects the invalidating update after activation commits. Form-change-first blocks activation, then rejects activation after the ineligible change commits. The test also confirms that stale-snapshot REPEATABLE READ activation fails with the migration's retry-required error instead of validating against a stale snapshot.

### Completed-attendance preservation probe limitation

[SOURCE-OBSERVED] The test-only `attendance_test.completed_attendance_probe` is created and rolled back inside the SQL assertion transaction. Its foreign keys bind a probe row to an existing session and an immutable `(form_id, form_version)` record. The test inserts a matching session/form/version reference, archives the session and form through the allowed lifecycle, then asserts the probe row, session reference, immutable version, and existing submission remain. This is meaningful evidence that the tested historical references survive those status transitions and are not rewritten or deleted.

**Mandatory future acceptance gate:** This probe is not the production attendance schema and does not verify attendance admission, participant identity, check-in workflows, duplicate handling, authorization, retention, or all domain-specific linkage constraints. When the approved attendance module/table is implemented, add and independently pass an integration test against that real schema proving a completed attendance record retains its session, form, and immutable form-version references through the supported close/archive lifecycle. Do not treat this probe as full attendance functionality verification.

### Inherited-role assertions and earlier migrations

[SOURCE-OBSERVED] `assert-institutional-access.sql` now checks effective `pg_has_role(..., 'USAGE')` membership for the synthetic inheritor against `anon`, `authenticated`, and `service_role` before running the denial matrix. `assert-archive-permissions.sql` similarly verifies effective membership for all three synthetic inheritors before its table, column, sequence, and schema isolation checks. [EXECUTED-CHECK] Both suites passed in the runs below.

[EXECUTED-CHECK] Current SHA-256 values for migrations 0001–0005:

```text
6411ece7a812e2c52f08b0416c71b49a255f218b88cb123005e5409681179cdd  20261207000100_preserve_and_quarantine_legacy.sql
217009f08f79f29247260e181e84f211c8562a8d56c9f079814670fb68cfc1f3  20261207000200_foundation.sql
321957ed18216372910d2d5726dc37e6dfb7b711be028ab1b373afb061f9e01b  20261207000300_content_prerequisites.sql
dd6c096bb7057f6542837f12dc2bc351a1e6ac6611dbe9c559b7faf662c0f7e4  20261207000400_institutional_content.sql
b7200da7197a5e128cea3e5f687b58834e0fdf4bb6484a985eb49ba9cbbd24f2  20261207000500_content_integrity.sql
```

The 0001 and 0002 values exactly match the earlier independent report. The implementation record states that SHA-256 comparison confirmed 0001–0005 unchanged; the earlier independent report did not record baseline hashes for 0003–0005, so their current fingerprints are recorded here but cannot be independently compared against that missing baseline in this re-verification.

### Independently executed suites

Native PostgreSQL 16:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH npm run db:verify:local
```

[EXECUTED-CHECK] Exit code 0; **42 aggregate check groups passed** on PostgreSQL 16.15. The output includes all 21 foundation checks, role-membership assertions, migration failure/rollback/retry checks, and all eight targeted attendance/form checks. This is native PostgreSQL evidence only.

Database-only local Supabase:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH npm run db:verify:supabase
```

[EXECUTED-CHECK] Exit code 0; **24 aggregate check groups passed** using exact Supabase CLI **3.5.0** and database-only local Supabase PostgreSQL **17.12**. The fresh CLI reset applied all six migration versions with exact migration-history comparison; the CLI-created database passed the institutional fixture/governance/access assertions and the attendance-form assertions. The run did not exercise hosted Supabase services or full attendance functionality.

After verification, `docker ps -a` was empty and no `/tmp/ieee-52b-supabase-*` or `/tmp/ieee-phase52a-*` verifier directories remained. `git diff --check` passed. No implementation files were modified, no hosted connection was made, and no frontend suites were rerun.

### Remaining nonblocking conditions

1. Keep the real attendance-module integration acceptance test above mandatory when that module is implemented; the temporary probe does not replace it.
2. Before claiming independently hash-verified preservation of migrations 0003–0005 in a later review, retain their pre-change baseline fingerprints. This evidence limitation does not contradict the implementation record's reported comparison.
3. Keep the separate hosted-capability, RBAC/MFA, public projection, provider, attendance workflow, backup/erasure, monitoring, and owner-authorization gates open. This decision covers local Phase 5.2B development only.

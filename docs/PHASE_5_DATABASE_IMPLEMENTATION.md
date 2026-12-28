# Phase 5 — Database implementation record

Date: December 7, 2026. Implementer: Codex GPT-6.2 Sol.

Gilbert Tuyambaze officially approved and closed Phase 5.1 following [Antigravity’s independent verification](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md), and authorized strictly local/disposable Phase 5.2A implementation. The approved M/D/P specifications, remediation, Q1–Q9 and university-wide institutional scope remain binding. This is implementation evidence, **not independent acceptance**. Stop at the Phase 5.2A verification gate.

## Implemented scope and inventory

[SOURCE-OBSERVED] The original `supabase/schema.sql` is unchanged. It defines only three ordinary tables with bigint identity primary keys: `contact_messages` (name/email/message), `events` (title/description/date/category/nullable location) and `updates` (title/excerpt/category/publication date). Each has created_at; no foreign keys, views, RPCs, role creation, migration history or Supabase local configuration were declared. Legacy RLS permits contact insertion and unconditional event/update reads. This is a file inventory, not an inspection of any hosted instance. No `.env` or production credentials were read by the harness.

| Files | Purpose |
|---|---|
| `supabase/config.toml`, `supabase/.gitignore` | Local-only project identity/ports, PostgreSQL 16, migrations enabled, no automatic seed; API/Auth/mail/storage/Edge/Studio/analytics disabled. CLI cache excluded. No project reference or credentials. |
| `supabase/migrations/20261207000100_preserve_and_quarantine_legacy.sql` | First preservation migration; transaction-scoped lock/timeouts, pgcrypto, four restricted archive tables, exact JSONB snapshots and SHA-256 digests, unclassified ID inventory, row/count/digest reconciliation, original-table quarantine and privilege/policy removal. |
| `supabase/migrations/20261207000200_foundation.sql` | citext, restricted projection_owner, schema/default grant hardening and seven approved enums. No platform application tables or auth identities. |
| `supabase/tests/legacy-fixture.sql` | Nine explicitly synthetic rows, `.invalid` email domains, fixed dates, Unicode/newline/NULL data, bigint IDs beyond JS safe integer range, extra JSON column, foreign-key dependency, sequence state and API grants. Never seeded automatically. |
| `supabase/tests/inventory.sql`, `assert-foundation.sql`, `assert-archive-permissions.sql` | Local metadata inventory and executable preservation/authorization assertions. |
| `scripts/database/verify-local.mjs`, `package.json` | Dependency-free disposable PostgreSQL runner; `npm run db:verify:local`. |
| `docs/PROGRESS.md`, `docs/DECISION_LOG.md` | Owner authorization and phase-boundary record. |

No changes to public application code, visuals, provider integrations or the approved architecture documents. Pre-existing untracked architecture/review documents are preserved.

## Migration and recovery contract

[SOURCE-OBSERVED] Filenames follow Supabase’s sortable `YYYYMMDDHHMMSS_description.sql` convention. Never edit an applied migration; add a subsequent timestamped correction. The native harness records filename plus SHA-256 in its **test-only** `phase52a_harness.applied` table in the same transaction as each migration, rejects changed applied checksums and skips identical applied versions. Supabase’s own migration history remains separate and untested here. Migration files rely on the runner’s transaction; never run their statements piecemeal/autocommit. Local rollback recovery is transaction rollback and rerun, not destructive down migrations.

The preservation migration locks all present source tables in fixed order before copying; reconciles complete payloads, digests, counts and bigint identifiers; then uses separate SET SCHEMA/RENAME statements. The originals, dependent foreign keys, indexes and owned identity sequences remain intact. All nine fixture rows are preserved irrespective of their test provenance. No classification, UUID backfill, participant deletion or institutional fabrication occurs. `id_mappings` retains legacy IDs with NULL classification/targets for later reviewed backfill. JSONB snapshots include every source column; original physical tables preserve SQL column types and identity semantics. Digests use UTF-8 JSONB text with UTC timestamp rendering; these are integrity comparisons, not anonymization or an encrypted backup.

Missing sources are allowed (empty installation). Unexpected non-bigint/PK shapes, non-migration-owned sources, pre-existing archive schema, dependent views/materialized views and lock contention fail closed. View dependencies require explicit reviewed quarantine rather than leaving an old read surface accessible. Foreign-key dependencies are retained and tested. Arbitrary stored-function/dynamic-SQL dependencies cannot be inferred exhaustively; any future real legacy inventory must reconcile those before cutover. Existing projection_owner is rejected rather than silently accepting its privileges. A foundation failure after successful preservation leaves the first migration committed and legacy data quarantined; resolve the identified prerequisite, then resume the unapplied migration. No inverse migration destroys the archive.

Archive schema/table/column/sequence privileges are removed from nonowners, original policies dropped, and archive tables have forced RLS with no API policies. A trusted migration/backup identity with the necessary ownership, role-creation and BYPASSRLS privileges is required. Foundation defaults apply to that actual migration owner; later migrations must use the same identity or explicitly secure another owner’s defaults. Existing unrelated object grants are not broadly revoked. Hosted role/extension/managed-schema capabilities remain G-R1 checks, not established by a superuser local fixture.

## Reproduce locally for Copilot

Use Node 22.23.2/npm 10.9.8 and PostgreSQL 16 binaries (`initdb`, `postgres`, `pg_ctl`, `psql`, `pg_dump`, `pg_restore`, pgcrypto/citext). Run as an ordinary OS user, not root:

```sh
export PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH
npm run db:verify:local
npm run verify
node scripts/design-system-check.mjs
node scripts/phase-2-check.mjs
node scripts/phase-3-check.mjs
node scripts/phase-4-check.mjs
git diff --check
```

If PostgreSQL 16 is elsewhere, set `PHASE5_PG_BIN` to its binary directory. No connection URL argument is accepted. The harness does not invoke Supabase, load `.env`, or accept inherited libpq connection settings. It creates its own private temporary cluster/socket, disables TCP listening, restricts Unix-socket access to the current OS user, and creates only local mock API roles. Those roles have no passwords and are not production authorization. It stops/removes only its own cluster on normal completion/failure. An OS kill/power loss can leave its temporary cluster; reconcile only the printed/identified `ieee-phase52a-*` instance, never shared PostgreSQL services. Fixed socket port numbers cannot collide across private socket directories.

Do not run `supabase link`, `db push`, hosted reset or any command using a hosted URL. A future full local CLI rehearsal must inspect this project’s `supabase/config.toml`, remain unlinked and use explicit local-only commands after its runtime is available. Synthetic dump/restore is plain temporary local test data; it is **not** completion of the encrypted operational backup, independent erasure-journal or monitoring gates.

## Executed evidence and remaining limits

The initial implementation results are retained below as historical evidence; the targeted remediation addendum records the current results. No production DB connection, live email/media operation or external mutation is part of this assignment.

[EXECUTED-CHECK] Node v22.23.2; native PostgreSQL/psql/initdb v16.15. Final `node scripts/database/verify-local.mjs` exited 0 with **14 checks passed**:

1. Empty database migration, closed default permissions and no institutional seed.
2. Identical checksum-tracked rerun skips applied migrations.
3. Changed applied checksum is rejected.
4. All nine legacy rows, bigint IDs, JSON payload/digests, extra column, sequence state and dependent foreign key survive; UUID `public.events` can subsequently be created.
5. Anonymous archive reads denied.
6. Authenticated original contact PII reads denied, including prior column grants.
7. Mock BYPASSRLS role without archive privileges denied.
8. Genuine non-superuser API session cannot assume projection_owner.
9. Failure injected after preservation rolls the entire transaction back.
10. Retry after rollback succeeds without duplicate snapshots.
11. Two-connection source-lock contention causes a bounded lock-timeout rollback, preserving original rows.
12. Dependent view causes explicit fail-closed reconciliation requirement.
13. Unexpected UUID legacy source fails without partial archive state.
14. Synthetic pg_dump/pg_restore round trip retains archive data/permissions.

The initial test runs exposed **test logic issues**, corrected before the final run: UTC normalization for timestamp-to-JSON comparisons, and using SET SESSION AUTHORIZATION rather than nested SET ROLE from a superuser to test role-assumption denial. A separate approval-review timeout occurred before an expanded run started; its one permitted retry executed successfully. The final run includes simulated pre-existing API default grants and real lock contention. Test-only shorter lock_timeout (250ms rather than the migration’s 5s) bounds that concurrency fixture.

[EXECUTED-CHECK] `npm run verify` passed (typecheck, lint, production build); `node scripts/design-system-check.mjs`, `node scripts/phase-2-check.mjs`, `node scripts/phase-3-check.mjs` and `node scripts/phase-4-check.mjs` passed. Phase 3 initially reached a sandbox EPERM on its nested read-only git command; rerunning the unchanged suite with the required execution permission passed. `node --check scripts/database/verify-local.mjs` passed. Python tomllib parsed config.toml and confirmed database major 16 and disabled Auth/API. `git diff --check` passed; new untracked files also received a direct whitespace scan. The specimen diff against visual-specimen-v1.0 is empty. No browser suite was executed in this database-only assignment.

[UNVERIFIED-ENV] **Full Supabase runtime remains unexecuted:** `docker` is not installed (`command not found`). Supabase CLI exists at `/home/gilbert/.supabase/bin/supabase`, but `supabase --version` failed attempting a sandbox-prohibited write to its home-directory telemetry file; a functioning CLI version/config validation is therefore not claimed. No tool installations or Docker/service changes were made. Native PostgreSQL tests required permission to spawn local processes because the sandbox initially returned EPERM. All successful database execution used the isolated native harness, not an existing database service.

Outstanding gates: full local Supabase CLI/config/migration-history rehearsal once its runtime is available; actual hosted version/role/extension capability checks (G-R1) only under future explicit authorization; the remaining RLS/RBAC/MFA, ownership/media, Auth/quota/OTP and encrypted erasure-safe recovery/monitoring tests from the approved plan. No results are claimed for those later controls. This milestone does not provide a working institutional backend or certify hosted security. Existing content/identity/consent/branding/accessibility/hosting release conditions remain open.

**Handoff:** Phase 5.2A implementation is ready for Copilot’s independent verification using the commands above. No local commit, push, hosted connection, deployment or Phase 5.2B implementation was performed. After independent acceptance and Gilbert’s authorization, the recommended next milestone is the next bounded foundation slice: identity/scoped RBAC/RLS tables and adversarial role/MFA/last-admin tests, followed by publication/projection and ownership controls under the approved migration sequence. Do not skip the remaining Phase 5.2 exit tests or implement all 45 tables as part of this handoff.


## Targeted Copilot remediation — December 7, 2026

[SOURCE-OBSERVED] Addressed the two findings in [PHASE_5_2A_INDEPENDENT_VERIFICATION.md](PHASE_5_2A_INDEPENDENT_VERIFICATION.md), and incorporated Copilot’s separately executed migration-2 failure scenario into the permanent `npm run db:verify:local` suite. This is implementation follow-up, not independent approval. Only three files changed in this follow-up:

- `scripts/database/verify-local.mjs`: fixed subprocess environment, inherited-setting probe, archive matrix invocation, genuine session role-assumption tests for all three API roles, and permanent migration-2 failure/rollback/retry scenario.
- `supabase/tests/assert-archive-permissions.sql`: new transactional permission and inheritance matrix.
- This implementation record.

**Permission coverage:** the new matrix first checks effective schema/table/column/sequence privileges for anon, authenticated, BYPASSRLS service_role, projection_owner and three synthetic INHERIT roles (one inheriting each API role). It asserts that inheritance is active and unauthorized projection_owner memberships are absent. It then temporarily grants schema USAGE inside a transaction so schema denial cannot hide table/sequence privilege leakage. Every identity attempts SELECT, INSERT, UPDATE, DELETE and TRUNCATE against all seven archive tables, and reads/nextval/setval against all three retained identity sequences: **308 explicit denials per populated matrix run**. Only insufficient_privilege is accepted; unrelated SQL errors or successful operations fail verification. The transaction rolls back test roles, memberships and schema grants. The matrix runs on both the ordinary populated migration and migration-2 retry. Separate genuine SET SESSION AUTHORIZATION sessions prove anon/authenticated/service_role cannot SET ROLE projection_owner. No permissions were added to the migrations.

**Environment isolation:** child processes receive only explicitly constructed PATH, LANG, LC_ALL, TZ, TMPDIR, PGHOST, PGPORT, PGUSER, PGDATABASE, PGCONNECT_TIMEOUT, PGTZ and PSQLRC values. No process.env spread/filter/pass-through remains. The lock worker adds only its fixed PGAPPNAME. PostgreSQL executables use explicit paths; PHASE5_PG_BIN remains the intentional binary-directory override read by the parent, never forwarded. Temporary clusters now always originate under `/tmp`, independently of inherited TMPDIR. The harness executes `/usr/bin/env` with the same fixed environment and verifies the exact key/value set without printing inherited values. Private sockets, disabled TCP, no hosted URL argument and no .env loading remain unchanged.

**Second-migration atomicity:** a separate synthetic database commits migration 1, executes every migration-2 statement and raises an injected error before commit. Assertions require projection_owner, public enums and citext to be absent, and the pre-existing public-schema privilege to be restored. All nine committed raw rows, matching original payloads/digests, mapping IDs and absence of legacy public-name collisions remain verified. Retrying migration 2 then passes the complete foundation assertions and permission matrix. This preserves the intended transaction boundary: migration 1 remains committed and quarantined while migration 2 rolls back and can be retried.

[EXECUTED-CHECK] Under Node 22.23.2/PostgreSQL 16.15, executed:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH PGHOST=hosted-probe.invalid PGPORT=6543 PGDATABASE=hosted_probe PGSERVICEFILE=/nonexistent/phase52a-probe DATABASE_URL=postgresql://synthetic.invalid/probe SUPABASE_ACCESS_TOKEN=synthetic-not-a-credential TMPDIR=/nonexistent/phase52a-probe npm run db:verify:local
```

All supplied endpoints/values above are synthetic isolation probes. **Exit 0: 21 checks passed**, including the original preservation/concurrency/restore checks, exact child-environment check, expanded permission/inheritance checks and permanent migration-2 failure/retry checks. No hosted connection occurred; the test cluster used its newly generated private `/tmp/ieee-phase52a-*` socket and was stopped/removed. The same tests are always included in plain `npm run db:verify:local`; the extra variables above independently challenge parent-environment isolation.

[EXECUTED-CHECK] Node syntax and direct new-file whitespace checks passed; `git diff --check` passed. Both migration files, approved architecture and Copilot’s independent record remain unchanged. No frontend regression suite was rerun: production application code and dependency configuration are unaffected by this follow-up.

[UNVERIFIED-ENV] Full Supabase runtime/CLI migration compatibility remains a separate gate because Docker is unavailable. Copilot independently recorded successful Supabase CLI v3.0.0 version/help commands; that evidence supersedes any interpretation that the earlier telemetry error proved the CLI itself unusable, but does not prove runtime compatibility. The remaining approved Phase 5.2 security/recovery/provider gates and owner release conditions stay open. No system packages, hosted resources, commits, pushes or deployments were involved. Stop after this targeted remediation and local verification; Phase 5.2B remains unauthorized.

## Phase 5.2B pre-implementation gate — December 7, 2026

[SOURCE-OBSERVED] Read the latest targeted addendum in [Copilot’s independent verification](PHASE_5_2A_INDEPENDENT_VERIFICATION.md). Its recorded decision remains **APPROVED WITH REMAINING CONDITIONS**, with all 21 native checks independently passed and the permission/environment findings closed. That record still explicitly leaves Supabase startup/configuration/migration-history verification open. Gilbert now reports Docker installed and operational and assigns the final runtime verification to Copilot; the earlier missing-Docker statements are historical, not a claim about the current installation. No completed Docker-backed runtime result or explicit owner acceptance of Phase 5.2A/progression authorization was found in the inspected gate records.

**Status: preparation only; Phase 5.2B implementation has not begun.** Await Copilot’s final local Supabase result, Gilbert’s acceptance of Phase 5.2A and explicit authorization to progress, as required by the current assignment. No migrations, production files, existing verification suites or paused dashboard specimen were modified or executed for this preparation.

### Targeted sequence after gate clearance

1. Reconcile Copilot’s accepted Supabase migration path with the existing native harness; preserve migrations 0001/0002 and their checksum, legacy-preservation and permission guarantees. Reuse the approved inventory, not a new institutional schema. Colleges/campuses/academic affiliations use the approved affiliation fields and institutional settings; no additional college/campus tables or fabricated records.
2. Build a dependency checklist for the 14 requested approved content tables: leadership_terms, officer_profiles, site_settings, technical_communities, news_articles, projects, research_entries, opportunities, resources, content_revisions, gallery_albums, gallery_items, events and event_sessions. Resolve their already-approved prerequisites before assigning migration boundaries: auth.users/user_profiles and media_assets/media_asset_versions; forms/form_versions for event/session links; form_submissions for project/research provenance. Forms themselves reference communication templates. Coordinate these cross-module dependencies with Copilot’s acceptance matrix before implementation; do not silently expand later modules, create placeholder tables, omit declared FK columns or defer a committed schema’s integrity checks. Select a dependency-closed slice or obtain explicit authorization for the narrowly required approved prerequisite tables.
3. Within each authorized dependency-closed migration transaction, create prerequisite relations before referencing relations; add cyclic foreign keys after both endpoints exist, before commit. Apply the exact UUID identifiers, uniqueness/indexes, composite keys and referential actions from D §§2.2–2.6. Use institution/settings and leadership foundations first, then events/gallery and linked editorial content; create revisions only with the concrete-owner serialization/cleanup contract from D §3.5. No legacy classification/backfill or operational media/form/email/attendance features are implied by these schema dependencies.
4. Enable deny-by-default RLS and revoke API table/column/sequence/function access in the same transaction as creation. Do not expose public views/RPCs or activate publication reads before separately verified policies. Enforce non-null publication timestamps for published rows; test future timestamps against visibility predicates when that read boundary is implemented, rather than introducing an unapproved time-dependent CHECK. Preserve historical CST provenance and consent restrictions, community charter evidence and project/research verification rules.
5. Add synthetic SQL fixtures and assertions under the existing runner, coordinated with Copilot using **T-REL-01**, **T-GOV-01..02**, **T-RLS-01..02**, **T-MIG-01** and **T-R2** for applicable owner relationships. Cover valid/missing/cross-parent FK targets, required fields, duplicates, publication constraints, all relevant API/inherited-role denials, and failure/rollback/retry for each new migration. Preserve all 21 Phase 5.2A checks. Do not mark the broader identifiers fully passed when only this milestone’s subset is implemented.
6. Run the authorized native and accepted local Supabase migration paths on empty and synthetic legacy databases, record actual results and remaining gates here, and stop for Phase 5.2B independent verification. Hosted G-R1 and later provider/recovery gates stay separate. No frontend/dashboard work, hosted connection, provider operation, commit, push or deployment.

This is a focused implementation sequence under the existing approved architecture, not another architecture review or an authorization to start implementation. No new executable-test result is claimed in this addendum.

## Phase 5.2B — Institutional schema implementation, December 7, 2026

Gilbert accepted Phase 5.2A for local development with its remaining conditions and explicitly authorized Phase 5.2B after Copilot’s native and Docker-backed runtime verification. This supersedes the preparation-only gate above. Implementation author: Codex GPT-6.2 Sol. **Implementation evidence only; Phase 5.2B independent verification and owner acceptance remain pending.** Dashboard redesign remains paused.

### Preflight and exact scope

[SOURCE-OBSERVED] Preserved Copilot’s config changes: PostgreSQL major 17 and disabled `[local_smtp]`, while keeping native PostgreSQL 16 tests. Inspected the portable foundation assertion: allowing the trusted Supabase migration owner’s membership is correct, but its direct membership lookup alone did not test indirect membership/effective assumption. Replaced that lookup with `pg_has_role(...,'MEMBER') OR pg_has_role(...,'SET')` for each API role. A new synthetic NOINHERIT intermediary test proves indirect membership is rejected; legitimate migration-owner membership remains allowed and passes in Supabase. All three genuine API-session SET ROLE denials and the original 21 foundation checks remain.

Local Supabase commands now use **exact CLI 3.5.0** through `npm run supabase:local -- ...` / `npx --yes supabase@3.5.0`. No dependency or lockfile change was required. The Supabase verification runner checks the actual version and config before starting its separate unlinked project.

[SOURCE-OBSERVED] Created **23 of the approved 45 public tables**, with no invented table types. Fourteen requested institutional/content tables plus nine real foreign-key/reference prerequisites:

| Migration | Tables and purpose |
|---|---|
| `20261207000300_content_prerequisites.sql` | Eight prerequisite tables: user_profiles, media_assets, media_asset_versions, email_templates, email_template_versions, forms, form_versions, form_submissions. Complete approved columns/FKs, mandatory-identity bounded form-schema validator, cyclic composite FKs added after endpoints exist. No mock application relations or omitted cross-module FK targets. |
| `20261207000400_institutional_content.sql` | Fourteen content tables: leadership_terms, officer_profiles, site_settings, technical_communities, gallery_albums, gallery_items, events, event_sessions, news_articles, projects, research_entries, opportunities, resources, content_revisions. Exact enum/UUID/uniqueness/publication, charter/consent/evidence and parent relationship contracts. |
| `20261207000500_content_integrity.sql` | Ninth prerequisite table media_references; concrete-owner locks, direct-field synchronization, automatic revision-cover version pins, protected owner/reference guards, immutable identifiers/snapshots/media-file identities, resolution timestamp anchoring and FK/search/publication indexes. No remote deletion, quota worker or provider operation. |

The schema supports university-wide campus/college/department affiliation through the **approved existing fields and settings**, without adding college/campus lookup tables or assuming CST-only participation. Historical term flags, provenance notes, unknown officer names, historical authorization versus verified consent, global society tiers and concept project stages remain distinct. Nothing is seeded by migrations. Forms/templates/media are physical dependency prerequisites only: their feature APIs, accounts, transport, uploads, check-in and automation are inactive. Native `auth.users` is a minimal **test fixture only**; migrations reference the real provider table, also exercised on Supabase PostgreSQL 17.

Every new table has forced RLS, no policies, and no grants to PUBLIC/anon/authenticated/service_role/projection_owner. Helpers have empty search_path, explicit EXECUTE revocations and no externally callable privileged mutation surface. No public views or projection RPCs are exposed. Publication requires a non-null timestamp; future scheduling remains valid storage, but there is no public-read policy that could reveal it. Parent FKs and approved composite keys are fully validated before each migration commits. Immutable source snapshots and version pins cannot be silently reassigned. Direct reference writes lock concrete owners before assets/versions; owner deletion serializes and cleans up or fails for protected history. These are database contracts, not an implemented administration/editorial API.

Migrations 0001/0002 remain byte-identical to the accepted Phase 5.2A files:

```text
6411ece7a812e2c52f08b0416c71b49a255f218b88cb123005e5409681179cdd  20261207000100_preserve_and_quarantine_legacy.sql
217009f08f79f29247260e181e84f211c8562a8d56c9f079814670fb68cfc1f3  20261207000200_foundation.sql
```

### Changed files and reproducible checks

Besides the three new migrations, this milestone adds:

- `supabase/tests/institutional-fixture.sql`: synthetic records for every new entity and real dependency, reserved `.invalid` addresses/URLs, honest concept/research/global-society classifications and explicit synthetic historical provenance. Never an automatic seed.
- `supabase/tests/assert-institutional.sql`: valid/invalid simple and composite relationships, required fields, uniqueness, publication timestamps/lifecycles, detail-page evidence, consent/charter rules, version/schema immutability, media fencing/pins, protected history and cleanup.
- `supabase/tests/assert-institutional-access.sql`: effective ACL/RLS/helper checks and **460 explicit denial attempts** (23 tables × 5 operations × 4 API/inherited identities). Only insufficient_privilege is accepted.
- `scripts/database/institutional-checks.mjs`: shared native/Supabase transport-independent tests; each migration is forced to fail after all statements, checked for catalog rollback, then retried with archive data fingerprint comparison.
- `scripts/database/owner-concurrency.mjs`: two genuine sessions, both owner-delete/admission interleavings for media references and revisions; lock-timeout/retry, cleanup and no orphan acceptance.
- `scripts/database/verify-supabase.mjs`: exact CLI 3.5.0, fixed local Docker socket, allowlisted environment, random private temporary project identity, database-only runtime, local-only reset/history checks and cleanup of its own project.

Updated `scripts/database/verify-local.mjs`, `supabase/tests/assert-foundation.sql`, `package.json`, this record, `docs/PROGRESS.md` and `docs/DECISION_LOG.md`. Existing untracked architecture/independent review and paused specimen files were preserved. No production application/UI, approved specimen, `.env`, original schema.sql or approved architecture edits.

```sh
export PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH
npm run db:verify:local
npm run db:verify:supabase
git diff --check
```

The native runner first exercises the two foundation migrations against its existing empty/populated/failure fixtures, then uses a new synthetic populated database for the three content migrations. It still accepts no hosted connection argument and uses its own Unix-socket-only cluster. The Supabase runner copies only configuration/migrations into a new `/tmp` directory, never project links or `.env`; uses a distinct random project ID and local port 56322; and leaves the original `ieee-ur-local` project untouched. Stop/reset are restricted to that new unlinked project. Docker daemon access/local process spawning requires the corresponding sandbox execution permission, not hosted credentials.

### Execution evidence and acceptance boundaries

[EXECUTED-CHECK] Native Node 22.23.2/PostgreSQL **16.15**: `npm run db:verify:local` exited 0, **34 aggregate check groups passed**, including all original **21** foundation groups and both 308-denial archive matrix invocations (616 attempts). Added: indirect role-membership assertion, three migration fault/rollback/retry pairs with unchanged archive fingerprints, institutional constraint/access suites, and four two-session owner races.

[EXECUTED-CHECK] Exact Supabase CLI **3.5.0**, database-only Docker PostgreSQL **17.12**: `npm run db:verify:supabase` exited 0, **16 aggregate check groups passed**. Config validation succeeded; the runtime contained only its project database container. The same three migration fault/retry pairs, archive comparisons, institutional constraint suites, **460** API operation denials and four owner races passed on Supabase. A subsequent fresh local CLI reset applied all five versions and `supabase_migrations.schema_migrations` matched their timestamps exactly. The resulting CLI-created schema again passed fixtures, governance and 460 denial attempts. Both Supabase permission-matrix invocations are checks against the new content tables; the populated archive’s 616-denial matrix remains covered by the preserved native suite. The random project `ieee-ur-52b-84139de2` was stopped with `--no-backup` and its temporary directory removed. The original project was not reset/stopped.

[EXECUTED-CHECK] Node syntax checks passed for the verification modules, direct scans found no trailing whitespace in the implementation SQL/JS/test/document files, `git diff --check` passed, and enumeration confirmed exactly 23 distinct new public tables. No unrelated frontend/browser regression suites were rerun, since their source is unchanged. Approved specimen and legacy migration hashes remain unchanged.

Test identifiers are reused for their **implemented subsets**: T-MIG-01, T-REL-01, T-GOV-01..02, T-RLS-01..02 and T-R2. The check counts are test groups, not claims that all broader architecture scenarios under those identifiers have been completed. No public projection positive-read test (T-R1), scoped permission/MFA/last-admin suite or hosting capability gate is claimed complete. Development exposed a catalog fingerprint cast error and validator variable ambiguity, which were corrected; an intermediate run observed tests newer than its copied migrations and was discarded. Final evidence must come from rerunning the frozen final files.

Remaining scope/gates: production/hosted G-R1, complete RBAC/MFA and scoped mutation/audit policies, positive and negative publication projections, full editorial body/template reference extraction and safe privileged write APIs, form-purpose/window/capacity/submission workflows, provider lifecycle/deletion/retention operations, Auth/email/OTP, encrypted recovery/erasure journal and monitoring. The DB prerequisites do not authorize their live activation. Current institutional facts/identity/consent/branding and other release conditions remain open. Q1–Q9 are preserved. No production readiness or independent approval is inferred from local tests.

**Next recommended milestone:** after independent Phase 5.2B verification and Gilbert’s authorization, implement the bounded scoped RBAC/MFA/editorial mutation and public projection boundary on these real tables, with T-RBAC/T-R1 and remaining owner/reference tests. Keep forms/delivery/media provider and attendance activation in their approved later milestones. No dashboard redesign, hosted connections, live provider operations, commits, pushes or deployments were performed.

## Targeted attendance/form integrity remediation — December 7, 2026

[SOURCE-OBSERVED] Addressed Copilot’s confirmed defect in [PHASE_5_2B_INDEPENDENT_VERIFICATION.md](PHASE_5_2B_INDEPENDENT_VERIFICATION.md). Existing migrations **0001–0005 remain unchanged**. New forward migration `20261207000600_attendance_form_integrity.sql` adds only lifecycle triggers/helpers: no new application tables/columns, backfill, data deletion, grants, policies or feature activation. All nine owner decisions and the approved architecture remain unchanged. Phase 5.2C is not begun or authorized by this work. Independent re-verification remains pending.

### Reproduction and corrected lifecycle contract

[EXECUTED-CHECK] The permanent test first applies the original five migrations and synthetic fixture, marks its session open and changes its form to draft/general_institutional. It asserts the invalid **active** relationship exists, then rolls back. This reproduces the material defect rather than treating legitimate draft setup as a violation. Copilot’s original draft-only counterexample remains a valid draft configuration under the owner’s explicit restriction.

[SOURCE-OBSERVED] Eligibility is enforced on INSERT and every UPDATE when a session is scheduled/open, or closed with a live attendance_override_until. The referenced form must have purpose session_attendance, status published, a non-null nonfuture published_at and a real matching `(form_id,published_version)` immutable version whose publication time is not future. A missing form still fails with a foreign-key-class error. Draft setup remains governed by the original non-null FK only: draft sessions may reference draft, general-purpose or archived forms while being configured. Closed sessions without a live override and archived sessions retain historical references without new publication restrictions. Reopening or arming an override rechecks eligibility.

A reverse guard prevents purpose, publication status/time or version-pointer changes from invalidating any active referencing session. A valid newly published version can be adopted; prior immutable versions and submissions remain bound to their original composite keys. To unpublish/archive a form, first close/archive its active sessions and clear any live overrides in the same transaction. Existing version immutability and restrictive FKs remain in force. No history is silently repointed, erased or rewritten. Installation rejects already-invalid active sessions and rolls back, requiring explicit authorized reconciliation rather than inventing a repair.

**Transaction/locking contract:** statement triggers acquire transaction advisory gate **512006 before tuple locks** for form, form-version and session configuration writes. Active session validation additionally locks its form FOR SHARE. This narrow gate serializes competing lifecycle writes; VOLATILE checks at READ COMMITTED see post-lock committed session/form state. Future privileged configuration writers must acquire the same gate before explicit row locks and retry a whole transaction on deadlock/serialization failure. Ordinary participant submission writes are not added to this gate.

Active lifecycle writes and semantic form changes require READ COMMITTED (PostgreSQL READ UNCOMMITTED behaves equivalently). REPEATABLE READ/SERIALIZABLE callers fail with SQLSTATE 40001 and must retry at READ COMMITTED: an older snapshot must not silently miss a newly activated session after waiting for the gate. This is a configuration-transaction requirement, not a new form-purpose/publication restriction on draft sessions. Draft session configuration at stronger isolation remains allowed when it does not activate attendance. No feature endpoint or new authorization policy was introduced.

### Files and permanent coverage

- Added `supabase/migrations/20261207000600_attendance_form_integrity.sql`.
- Added `supabase/tests/assert-attendance-form.sql`: valid published attendance forms; draft/general/archived/future-published forms; nonexistent forms/versions; activation and reassignment through INSERT/UPDATE; status/type/version/time changes while active; closed override reopening; valid new-version adoption; closed/archived historical links and immutable submission preservation.
- Added `scripts/database/attendance-form-checks.mjs`: pre-fix reproduction, unsafe-existing-data installation failure, post-statements rollback/retry, isolation guard, both genuine two-session activation/form-change races and helper privilege checks.
- Updated `scripts/database/verify-local.mjs` and `verify-supabase.mjs` to include those tests. Supabase fresh CLI replay now checks all **six** migration versions and reruns the targeted SQL assertions.
- Updated `supabase/tests/assert-institutional-access.sql` with explicit `pg_has_role(...,'USAGE')` assertions for all three inherited API roles, closing Copilot’s directly related vacuous-inheritance coverage caveat.
- Updated this implementation record only among project documentation; the independent review and approved architecture records are preserved.

No production attendance_records table exists yet. Historical preservation is verified against actual immutable form_submissions/form_versions and existing closed/archived session links, plus a **test-only private-schema completed-record FK probe** created and rolled back inside the fixture transaction. It is not an implementation or certification of the future attendance module. The first native attempt exposed PostgreSQL’s prohibition on temporary-table FKs to permanent tables; the probe was corrected to an ordinary private test schema inside the rolled-back transaction before the successful run.

### Actual execution

```sh
export PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH
npm run db:verify:local
npm run db:verify:supabase
git diff --check
```

[EXECUTED-CHECK] Native PostgreSQL **16.15**, Node **22.23.2**: **exit 0, 42 aggregate check groups passed**. All prior 34 groups, including the original 21 foundation groups and the archive permission coverage, remain passing. Eight targeted groups cover reproduction, rejection of invalid pre-existing active data, migration rollback/retry, eligibility/history SQL cases, stale-snapshot isolation rejection, both concurrency orders and helper execution denial. Concurrency tests prove activation-first blocks archival and then rejects it; form-change-first blocks activation and then rejects the ineligible form. Both outcomes retain valid committed state.

[EXECUTED-CHECK] Database-only local Supabase PostgreSQL **17.12**, exact CLI **3.5.0**: **exit 0, 24 aggregate check groups passed**, preserving all preceding 16. The pre-fix counterexample, corrective migration failure/retry, eligibility/history cases, isolation guard, concurrency orders and helper denials passed. A fresh actual CLI reset applied all **six** migrations and exact history matched. The CLI-created database then reran both the institutional assertions/460-denial access matrix and targeted attendance assertions. Its disposable project `ieee-ur-52b-3d2e4ec6` was stopped with no backup and its temporary directory removed.

The first fresh CLI replay identified that CLI 3.5.0 did not supply an enclosing transaction for the new migration’s LOCK TABLE. Migration 0006 therefore explicitly owns **BEGIN/COMMIT**. The fault-injection harness inserts failures before that COMMIT (using the same transaction body), while normal execution runs the complete file unchanged. Both suites were rerun successfully after this correction. No earlier migration was rewritten.

[EXECUTED-CHECK] Node syntax checks, direct new/affected-file whitespace scans and `git diff --check` passed. SHA-256 comparison confirms migrations 0001–0005 unchanged. No unrelated frontend/browser suites were rerun.

[UNVERIFIED-ENV] This is local implementation evidence awaiting targeted independent re-verification, not independent approval or authority to progress to Phase 5.2C. Full attendance admission/records/OTP, form submission workflows, scoped RBAC/MFA, public projections, hosted capabilities and operational recovery/provider gates remain separately scoped. No unrelated frontend regressions were rerun, packages installed, `.env` opened, hosted database contacted, live service operated, commit created, push or deployment performed.

## Phase 5.2C authorization preflight — December 7, 2026

[SOURCE-OBSERVED] Copilot’s latest Phase 5.2B decision is **APPROVED WITH NONBLOCKING CONDITIONS**, with independently passing 42 native PostgreSQL and 24 Supabase groups. The active attendance/form defect is closed for local development; the real attendance-record integration gate and other release/security conditions remain. The review explicitly does not authorize Phase 5.2C. No formal owner acceptance of Phase 5.2B or explicit progression authorization was found in the inspected implementation/progress/decision records. The current assignment also makes those prerequisites mandatory. **Phase 5.2C implementation has not begun.** No security behavior, migrations, grants, policies or local services were changed/started in this preflight.

[EXECUTED-CHECK] Established `supabase/migrations.sha256` for existing migrations 0001–0006. From repository root, `sha256sum --check supabase/migrations.sha256` passed for all six files. This captures the baseline now, before any Phase 5.2C work; it does not retroactively claim independently recorded baselines that were absent from earlier reviews.

### Focused implementation/test sequence after formal authorization

1. Verify those checksums before/after work; add new explicitly transactional migrations, preserving 0001–0006. Implement only approved user_role_assignments, staff_resource_assignments, admin_invitations and the necessary audit_activity_logs prerequisite over existing real profiles/content tables. Keep remaining inventory and later provider/attendance modules out of scope.
2. Implement trusted role/active-profile and granular permission helpers, scoped owner locking/cleanup, aal2 checks, privilege-column restrictions and actor-derived audit contracts; revoke helper defaults and enforce appropriate role ownership/search paths. Add last-admin serialization covering demotion, deactivation, profile deletion and Auth cascades. Test T-RBAC-01..05, scoped resource violations, direct/indirect escalation and concurrent last-admin changes.
3. Implement email-bound invitation hashes, leases, expiration/replay and idempotent finalization contracts. Separate SQL atomicity from local Auth create-user/reconciliation failures; derive identity from the trusted Auth user/invited email, never client role or identity metadata. Do not send invitations or enable SMTP/Brevo delivery.
4. Apply consolidated publication transition policies, exact column/function grants and strict public predicates including parents, consent, publication eligibility and nonfuture timestamps. Implement the approved R1 bounded media/settings privileged projections with restricted projection_owner. Test T-R1 positive **and** negative access, internal field exclusion, private settings/media, missing/future timestamps, draft/archived parents, and preserved archive isolation. Do not count blanket permission denial as successful public-read verification.
5. Retain the 42/24 suites as regression evidence and add rollback/failure tests for each new migration. Exercise anonymous, unprovisioned/inactive authenticated users and all five roles, forged/missing claims, cross-resource access, aal1/aal2, invitations and concurrency in synthetic SQL tests. These SQL claims tests alone do not establish JWT authenticity.
6. Extend only the isolated temporary Supabase test project to enable the minimum local Auth/API services needed for genuine Auth-issued JWT, PostgREST authorization and actual MFA integration. Use exact CLI 3.5.0/PostgreSQL 17 plus native PostgreSQL 16. Provision only synthetic already-confirmed local accounts through the local administrative boundary; no external authentication email delivery. Validate real token verification and trusted assurance separately from injected SQL claims; do not label synthetic aal2 as real MFA. Keep institution-owned templates/Brevo-only delivery binding for the future delivery milestone.
7. Record exact implemented table inventory, actual results, limitations and remaining gates, then stop for independent Phase 5.2C security verification. Dashboard, hosted operations, external providers and production deployment remain unauthorized.

No executable security/Auth test is claimed in this preparation; only the checksum verification ran. Await Gilbert’s formal Phase 5.2B acceptance and Phase 5.2C authorization before proceeding.

## Phase 5.2C implementation — December 8, 2026

Gilbert’s December 7 authorization accepts/closes Phase 5.2B for local development and supersedes the historical preflight restriction above. This section records implementation evidence, not independent security approval. All nine owner decisions and the university-wide institutional scope remain binding.

[SOURCE-OBSERVED] New explicitly transactional migrations `20261207000700_identity_authorization.sql` and `20261207000800_publication_security.sql` preserve migrations 0001–0006. Four approved tables are added: `user_role_assignments`, `staff_resource_assignments`, `admin_invitations`, and `audit_activity_logs` (27 of the approved 45 public tables now implemented). No later module tables or fabricated institutional content are introduced.

Implemented database-derived five-role permissions, scoped resource access, privileged-operation aal2 enforcement, serialized last-active-Admin protection, immutable actor-derived audits, email-bound hashed invitation tokens with expiring leases/idempotent finalization, and owner-only first-Admin bootstrap. Explicit grants/RLS restrict identities, participant information and editorial writes. Publication triggers validate timestamps, derive actor/consent attribution, preserve revisions and enforce privileged publication transitions. Strict security-invoker public views and bounded R1 settings/media RPCs restrict fields, parents, consent and lifecycle visibility. The restricted projection owner cannot be assumed by API roles.

[SOURCE-OBSERVED] Claim helpers consume the trusted PostgREST request claims; writable user metadata never supplies application roles or MFA assurance. SQL claim injection tests are synthetic logic coverage. The separate genuine Auth runner verifies actual locally issued JWTs, password authentication, TOTP challenge/verification, API rejection of tampered JWTs and inaccessible claim-setting functions. Institution-owned templates and Brevo-only delivery remain required; no authentication email delivery or provider operation is activated here.

### Reproducible verification and evidence

```sh
export PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH
sha256sum --check supabase/migrations.sha256
npm run db:verify:local
npm run db:verify:supabase
npm run db:verify:auth
```

[EXECUTED-CHECK] Native PostgreSQL 16.15: **51 aggregate groups passed, exit 0**, preserving the previous 42. Security tests cover five roles, anonymous/inactive/unprovisioned identities, scopes, MFA logic, forged/missing claims, publication visibility and field restrictions, consent/audit attribution, invitation binding/replay/expiry/revocation, direct/indirect role assumption, last-Admin races, and new-migration injected failure/rollback/retry.

[EXECUTED-CHECK] Genuine local Supabase Auth/PostgREST/TOTP: **9 groups passed, exit 0**, using exact CLI 3.5.0 and disposable PostgreSQL 17. Actual JWT/MFA verification is distinct from the SQL suites. API probes cover extra claim parameters on exposed authenticated RPCs and inaccessible SQL/configuration helpers; real invitation finalization and stale-profile denial pass. Auth deletion of the final Admin fails with the database guard; deletion of a nonfinal Admin succeeds and safely clears authored-content references. Synthetic confirmed users are provisioned locally without sending email.

The first genuine Auth runs exposed migration-owner role-assumption requirements and legitimate Auth FK-clearing behavior. The corrections grant SET only to the trusted migration owner and permit only the precise trusted Auth referential nullification after profile removal; ordinary client writes remain authorized and audited. Final native and genuine Auth runs passed after these corrections.

The database-only PostgreSQL 17 runner preserves the original 24 groups, then creates a separate synthetic database clone for security SQL tests. It preserves source ACL/RLS signatures, installs only test-owned Auth adapters, and does not alter managed Auth tables. Managed default-privilege ownership and Unix peer authentication required harness transport adjustments. Restricted-role probes now prove successful login/role assumption before testing prohibited escalation, avoiding vacuous denial results. One subsequent run reached the indirect escalation probe but the harness expected only PostgreSQL’s generic permission-denied wording; Supabase correctly rejected modification of its reserved API roles instead. The assertion now accepts that specific denial and independently checks that neither intermediate nor privileged membership was acquired. [EXECUTED-CHECK] Final database-only Supabase PostgreSQL 17.12 rerun: **33 aggregate groups passed, exit 0**, preserving all 24 previous groups. Both new migration rollback/retry tests, security assertions, real restricted-login privilege probes and last-Admin concurrency passed. Its disposable project `ieee-ur-52b-f1049128` stopped cleanly with no backup. The final native rerun also passed all **51 groups** after the strengthened membership assertion.

### Changed files and remaining gate

New migrations 0007/0008; `supabase/tests/{native-auth-shim,security-fixture,assert-security,assert-invitations}.sql`; `scripts/database/{security-checks,verify-auth}.mjs`; updates to native/Supabase runners and `package.json`; checksum and implementation/progress/decision records. Earlier independent reviews, visual specimens and unrelated dashboard work are preserved.

[UNVERIFIED-ENV] Stop at independent Phase 5.2C security verification. Copilot’s interim review remains historical independent evidence; the genuine execution above addresses its runtime coverage request but is not independent acceptance. Hosted R1 capability verification, external authentication hook/template coverage and shared Brevo quota enforcement, real attendance-record integration, later-module workflows and production operational/privacy/recovery gates remain separate. No hosted connections, live providers, frontend changes, commits, pushes or deployments were performed. Unrelated frontend suites were not repeated.

[EXECUTED-CHECK] Final SHA-256 checks passed for all six frozen migrations and the separate 0007/0008 manifest. JavaScript syntax checks, direct SQL/script/document whitespace scans and `git diff --check` passed. Full eight-migration CLI replay also executed in the successful genuine Auth runner. Database-only PG17 security SQL uses the isolated synthetic clone described above; it must not be described as genuine authentication testing. No verification command remains running at handoff.

## Official owner acceptance and progression — December 8, 2026

Gilbert accepts and closes **Phase 5.2C for local development**, preserving Copilot’s independently recorded nonblocking hosted compatibility/JWT and authentication-email delivery conditions. After completing [Phase 5.3A technical review](PHASE_5_3A_TECHNICAL_REVIEW.md), both SHA-256 manifests were executed successfully: `migrations.sha256` covers 0001–0006; `security-migrations.sha256` covers 0007–0008. Copilot’s statement that the baseline manifest covered all eight was a reporting discrepancy only. No manifest or historical migration was changed to reconcile it.

Gilbert authorizes **Phase 5.2D — Operational Integrity**, strictly local/disposable, under the approved architecture and Q1–Q9. Preserve 51 native/33 Supabase SQL/9 genuine Auth groups. Stop at independent 5.2D verification; no hosted/live provider operations, commits, pushes or deployments. Copilot remains an independent reviewer without implementation/design authority. Concept B and its motion system are owner visually approved following the focused technical review; remaining administration screens are not authorized.

## Phase 5.2D — Operational integrity implementation (December 8, 2026)

[SOURCE-OBSERVED] Resumed the interrupted working tree without restarting completed work. Migration 0012 ended after the phone-policy trigger and lacked remaining operational contracts, grants and its final COMMIT. Completed it; migrations 0001–0008 and both earlier manifests are unchanged. Phase 5.2C owner acceptance/closure is recorded above and in the decision/progress logs. The independently approved nonblocking hosted/Auth-email conditions remain open. Phase 5.3A was not repeated during this resumption.

### Implemented database scope

- `20261208000900_operational_tables.sql`: 13 approved tables, bringing the public inventory to **40/45**. Attendance: session_qr_tokens, event_registrations, attendance_email_challenges, attendance_records, attendance_corrections. Delivery/operations: email_suppressions, email_daily_quota_ledger, email_outbox_queue, media_deletion_queue, api_rate_limits. Real FK prerequisites: communication_campaigns, automation_workflows, automation_executions. These prerequisite tables retain their approved columns/relationships but do not activate campaign/automation execution. The remaining five tables (communication_contacts, internal_notifications, provider_quota_snapshots, external_api_cache, pii_erasure_ledger) remain outside this milestone.
- `20261208001000_operational_media.sql`: exact additional owner branches; immutable version activation; configured retention (current plus one previous by default), protected/current/pinned version preservation; manual-only trash purge; eligible orphan/expired-upload preparation; durable whole-asset/version fences; leased deletion completion with mocked 204/404 idempotency. Flickr/static/brand assets are excluded from remote deletion. No provider request occurs in SQL.
- `20261208001100_delivery_integrity.sql`: one serialized account-wide recipient-unit ledger for Auth, OTP, transactions, campaigns and tests; atomic whole-envelope reservation; P0/P1 reserves and P2/P3 limits; idempotency payload matching; conservative unknown outcomes and UTC carry; inline-only Auth/OTP dispatch; lease/result contracts and idempotent delivery events. Auth/OTP database rows forbid recipient addresses, rendered bodies and credential ciphertext. Only fixed allowlisted provider metadata is retained. No raw error/provider payload is stored.
- `20261208001200_form_attendance_integrity.sql`: shared schema/answer validation, bounded identity-bearing form submission with capacity/duplicate/idempotency locks, session/QR window checks, registration ownership/capacity/pass bounds, mandatory proof before linking a registered email, durable OTP attempts and cumulative issue/verify rate scopes, challenge generations/expiry/consumption, conditional phone uniqueness, history preservation, scoped officer entry and MFA correction contracts. Attendance, immutable-version answers, OTP consumption and confirmation enqueue commit together. P1 quota exhaustion delays confirmation dispatch; it does not reject a valid attendance admission.

All new tables force RLS and deny raw reads/writes to API roles, including service_role; bounded RPCs grant only required server/staff execution. Internal helpers have no PUBLIC/browser grants. Existing protected actor/RBAC/MFA/public projection/archive behavior is preserved. No real institutional/participant records are seeded.

### Verification design and reproduction

```sh
export PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH
sha256sum --check supabase/migrations.sha256
sha256sum --check supabase/security-migrations.sha256
npm run db:verify:local
npm run db:verify:supabase
npm run db:verify:auth
git diff --check
```

`operational-checks.mjs` extends both existing SQL runners, preserving their original groups. Each new explicitly transactional migration receives a before-COMMIT injected exception followed by rollback/retry. Synthetic media/delivery/attendance/access assertions run in rolled-back transactions. Two real connections exercise quota/form serialization, competing duplicate admission and media attachment after a deletion fence commits. `attendance-proof.mjs` is a pure trusted-runtime primitive module: unbiased CSPRNG six-digit OTP, 256-bit capabilities, context/purpose/generation-bound HMAC and constant-time verification. Test peppers stay in process memory; they are never database fixtures. SQL claim tests remain synthetic; genuine JWT/Auth/TOTP tests remain separately reported.

Intermediate native execution reached **69 passing groups**, retaining all previous 51. Subsequent checks add abuse/expiry/pass-rotation/capacity cases and deferred confirmation behavior; final executed results are recorded below after completion. No intermediate passing count is substituted for an unexecuted final run.

Confirmed issues corrected during execution: invalid underscore slugs in synthetic fixtures; PostgreSQL's bounded-regex repetition limit in provider metadata validation (replaced with separate length validation); ambiguous fixture variable names; challenge expiry using statement time against transaction-time creation (creation/expiry now use the same statement timestamp). These failures were local and disposable, not hosted observations.

### Implementation boundary and remaining acceptance gates

This is a **local operational database foundation**, not production workflow/provider activation or independent approval. A future trusted Edge adapter must validate request signatures, derive identity/IP HMAC scopes, perform actual constant-time OTP verification with versioned external peppers, normalize phone input, map generic public 202/denial responses, enforce unlisted-form capability access and execute bounded serialization/deadlock retries with the same idempotency key. Direct browser calls to server proof RPCs remain denied. Rotating-projector rendering/encrypted rotation-secret custody, live ImageKit private URLs/uploads/quota reconciliation, actual Brevo Hook/template coverage and provider outcome reconciliation remain separately gated. No SMTP, hosted Auth or provider fallback is enabled. Later automation/UI/privacy-recovery modules remain unimplemented here.

Stop at **Phase 5.2D independent verification**. Preserve Q1–Q9, university-wide scope and all nonblocking 5.2B/5.2C conditions. No hosted operations, live provider operations, dashboard/frontend changes, commits, pushes or deployments are authorized or performed by this implementation.

### Final executed results — December 8, 2026

[EXECUTED-CHECK] Node **22.23.2**, native PostgreSQL **16.15**: `npm run db:verify:local` **exit 0, 69 aggregate groups passed** (all original 51 preserved). Final log `/tmp/ieee-52d-native.log`.

[EXECUTED-CHECK] Database-only Supabase PostgreSQL **17.12**, exact CLI **3.5.0**: `npm run db:verify:supabase` **exit 0, 51 aggregate groups passed** (all original 33 preserved). Final log `/tmp/ieee-52d-pg17.log`. Owned disposable database project stopped with no backup. Security/operational SQL claims use the isolated synthetic clone, not genuine JWT issuance.

[EXECUTED-CHECK] Genuine local GoTrue/PostgREST/Auth/TOTP: `npm run db:verify:auth` **exit 0, 10 groups passed** (all original nine preserved). Added real browser-JWT denial of server admission RPCs, positive bounded service invocation, and exact full **twelve-migration CLI history** verification. Only DB/Auth/gateway/REST services ran; no mail service or email delivery. Owned project `ieee-auth-906e91bf` stopped and temporary directory removed. Final log `/tmp/ieee-52d-auth.log`.

[EXECUTED-CHECK] Both earlier checksum manifests passed; their files and migrations 0001–0008 are unchanged. Added `supabase/operational-migrations.sha256` for 0009–0012. All twelve hashes, JavaScript syntax checks, direct affected-file whitespace scan and `git diff --check` passed. No verification process remains active. No unrelated frontend suites were repeated.

The final assertion fix separated a mutating dispatch RPC from its subsequent SQL check: evaluating both in one boolean expression could observe a pre-mutation snapshot. The final native and PG17 runs execute the corrected assertion. Added positive own-session officer QR tests and a Viewer denial; scoped access derives actual session/event ownership. Both public and officer attendance use the same private confirmation enqueue contract.

Changed files: migrations 0009–0012; the operational checksum manifest; `attendance-proof.mjs`/`operational-checks.mjs`; existing three verification runners and the two-manifest checksum helper; synthetic operational fixture plus four assertion files; this implementation record and progress/decision logs. Earlier migrations, manifests, independent reviews, approved public visuals and Phase 5.3A review are preserved.

Recommended next action: independent Phase 5.2D verification using the three commands above, review of transaction/locking/assurance contracts, followed by Gilbert's explicit acceptance. Do not progress to later implementation or provider activation on this implementer's evidence alone.

## Phase 5.2D targeted D1/D2 remediation — December 8, 2026

Copilot's [independent verification](PHASE_5_2D_INDEPENDENT_VERIFICATION.md) rejected Phase 5.2D despite passing 69/51/10 suites. This section is an implementer's remediation record, not independent approval. Only D1/D2 and directly related regression tests are changed. Phase 5.2E is not started.

### Reproduction and correction

[EXECUTED-CHECK] `reproduce-52d-defects.sql` executes after the original 69 native / 51 PG17 groups, **before migration 0013**. Its rolled-back transactions prove that an unassigned AAL2 Approver could correct the stored attendance record and that a registration-pass envelope with changed ciphertext/key version returned the original reservation IDs. Both reproductions passed on native PostgreSQL before the corrective migration was applied locally.

[SOURCE-OBSERVED] New `20261208001300_correction_scope_and_pass_replay.sql` preserves migrations 0001–0012. D1 resolves the authoritative record and session under the existing attendance gate; privileged identity changes serialize through the existing identity gate. The approved `attendance.override` permission and AAL2 remain mandatory. Admin retains branch-wide correction authority. Approver corrections require actual session/event ownership or an explicit matching session/event assignment; matching assignment rows are locked FOR SHARE so deletion cannot invalidate authorization before commit. The broad existing `op_can_access_session` helper alone cannot close D1 because it grants Approvers broad access. Its unrelated read/QR semantics and the general RBAC map remain unchanged. Out-of-scope, missing/revoked assignment, forged IDs/claims, Editor/Coordinator/Viewer and AAL1 paths reject without attendance, correction-history or audit mutation. Successful corrections derive actor/audit identity from trusted database identity.

[SOURCE-OBSERVED] D2 checks the registration-pass ciphertext/key-version tuple on each replay. A new private queue column, `credential_payload_fingerprint`, stores SHA-256 of its canonical JSON representation; an immutable-identity trigger derives it and rejects in-place credential replacement. This is necessary because the approved delivery lifecycle removes ciphertext on acceptance. The digest permits identical replay after scrubbing without retaining ciphertext or storing decryption keys. Errors are fixed codes and never include credential material. A separately authorized new delivery generation uses a new envelope/recipient key and its own quota reservation; it cannot overwrite the previous delivery identity.

Migration backfills fingerprints only where reviewed rows still contain ciphertext. **Already-scrubbed pre-0013 rows cannot be fingerprinted retrospectively**: their ordinary accepted-delivery lookup remains valid, but encrypted-payload replay fails closed until reconciled or a separately authorized new generation is issued. The migration never invents an original payload digest. Existing rows, identifiers and lifecycle state are preserved. No hosted dataset is inspected or modified.

### Executable evidence

`remediation-52d-checks.mjs` extends the two existing SQL runners after their unchanged groups. It reproduces both defects on the old schema, injects failure before 0013 COMMIT, verifies both function definitions and queue schema roll back, retries the migration, then runs the new assertions. Two live connections exercise concurrent ciphertext and key-version conflicts: the second transaction first blocks on the reservation gate, then rejects after the winner commits; exactly one row/unit and the original encrypted identity remain. No provider is called.

`assert-52d-correction-scope.sql` covers assigned session/event scope, outside/missing/revoked scope, forged scope claims/resource identifiers, all relevant roles, MFA, preserved Admin authority and audit/attendance snapshots on rejection. `assert-52d-pass-replay.sql` covers identical/conflicting ciphertext and key-version replay, replay after successful ciphertext scrubbing, and separate-envelope generation. Synthetic fixture failures (a missing JSON-to-text cast, mandatory assigned_by and mutation/assertion evaluation ordering) were corrected without relaxing assertions or changing reviewed migrations.

[EXECUTED-CHECK] Final native PostgreSQL 16.15 run: **77 groups passed, exit 0**, preserving all 69 original groups. Log: `/tmp/ieee-52d-remediation-native.log`. PostgreSQL 17 and genuine Auth final results follow below after collection.

Reproduce with Node 22.23.2 from repository root:

```sh
npm run db:verify:local
npm run db:verify:supabase
npm run db:verify:auth
sha256sum --check supabase/migrations.sha256
sha256sum --check supabase/security-migrations.sha256
sha256sum --check supabase/operational-migrations.sha256
sha256sum --check supabase/remediation-0013.sha256
git diff --check
```

The original three manifests remain unmodified (baseline 0001–0006, security 0007–0008, operational 0009–0012). The new checksum is recorded separately in `remediation-0013.sha256`. New files: migration 0013, that manifest, targeted verification module and three SQL reproduction/assertion files; the two SQL runners and implementation/progress/decision records are updated. The independent review is preserved unchanged. No frontend, unrelated module, provider or production functionality is added.

Stop at **targeted independent Phase 5.2D re-verification**. All earlier nonblocking hosted/Auth/email/HMAC/Edge/provider conditions remain. No hosted operations, live provider operations, commits, pushes or deployments were performed. Copilot remains an independent reviewer only.

[EXECUTED-CHECK] Genuine local Auth/API/TOTP: **10 groups passed, exit 0**, preserving all ten pre-remediation groups and verifying exact CLI history for all **thirteen** migrations. No SMTP/Brevo delivery occurred; owned Auth/API project cleanup completed. Log `/tmp/ieee-52d-remediation-auth.log`. This is genuine Auth boundary/regression evidence; the new D1/D2 claim-based SQL cases remain separately labeled synthetic.

[EXECUTED-CHECK] Final database-only Supabase PostgreSQL **17.12**, exact CLI **3.5.0**: **59 groups passed, exit 0**, preserving all 51 original groups. The old-schema counterexamples, 0013 rollback/retry, all D1/D2 assertions and both concurrent conflicts passed. Log `/tmp/ieee-52d-remediation-pg17.log`. The owned disposable project stopped cleanly.

Final disposition: **77 native / 59 Supabase SQL / 10 genuine Auth groups passed**. All four checksum checks (three preserved manifests plus 0013), syntax/targeted whitespace and `git diff --check` passed. No verification process remains running. This is targeted remediation evidence awaiting independent re-verification, not approval or Phase 5.2E authorization. Already-scrubbed historical registration-pass rows retain the explicit fail-closed limitation above.

## Official owner acceptance — Phase 5.2D / Phase 5.2E authorization, December 8, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, accepts and closes Phase 5.2D for local development following Copilot's [targeted independent approval](PHASE_5_2D_INDEPENDENT_REVERIFICATION.md), preserving all nonblocking conditions. All four existing checksum manifests passed before work; migrations 0001–0013 remain immutable.

Gilbert authorizes Phase 5.2E — Migration, Backup and Recovery under approved R5, strictly local/disposable with synthetic data. Preserve 77 native / 59 PG17 / 10 genuine Auth groups. Local journal/monitor transports are simulations, not provisioned offsite custody or hosted capability. Stop at independent Phase 5.2E verification. Copilot remains independent QA without implementation/design authority. No hosted/live provider operations, production data, commits, pushes, deployments, unrelated frontend or Phase 5.2F work.

## Phase 5.2E — Local migration, backup and recovery (implementation record, December 9, 2026)

Gilbert's December 8 acceptance closes Phase 5.2D with its nonblocking conditions and authorizes Phase 5.2E only. Copilot's independent re-verification is preserved. No Phase 5.2F work or hosted/provider activation is authorized.

[SOURCE-OBSERVED] New migration `20261208001400_recovery_foundation.sql` adds the approved `communication_contacts`, `internal_notifications` and `pii_erasure_ledger` tables: **43/45 public tables** are now implemented. Provider snapshots/cache remain outside this milestone. Dedicated NOLOGIN migration/privacy/recovery capabilities are not granted to API roles. The ledger's auxiliary `scope_sha256` binds preparation retries after redaction. An internal `recovery_runtime.control` singleton is operational isolation metadata, not another public-domain table. It replaces a per-database custom-GUC design after executed PostgreSQL 17 evidence showed the managed postgres role cannot set that parameter; no superuser/parameter privilege was granted to work around it. API CONNECT is revoked before import, and the private isolation control is set before restored data can be released.

Implemented controlled, idempotent contact backfill into a supplied verified contact-form version, explicit classification and validation of officer-normalized draft editorial targets, and reconciliation of legacy IDs/counts/raw digests/retained originals. Unknown/missing facts remain quarantined; no event venue, name, officer or achievement is fabricated. Initially preserved rows remain intact until a later explicit journaled erasure. Four canonical archive tables and additional retained originals are not silently dropped.

R5 preparation expands bounded primary scopes into allowlisted row/mask targets, including linked submissions, registrations, attendance, corrections, proof challenges, contacts, declared notification links, mail and legacy copies. Pending targets block staff PII reads, relevant writes and dispatch. No deletion/anonymization may run without an applicable journaled context. Import/replay accepts verified current-journal intents even when absent from an older dump. Application is atomic, idempotent and auditable. Automatic retention uses the same write-ahead protocol; mail-body-only 30-day masks remain separate from 90-day address scrubbing. Unknown policies, scope kinds or unsupported legacy shapes fail closed.

`LocalJournal` uses actual age X25519 ciphertext, Ed25519 signatures, a sequence/hash chain, immutable content-addressed objects and conditional head updates; file and parent-directory fsync precede acknowledgement. Two independent processes exercise CAS conflict/retry. A separately signed custody checkpoint rejects rollback. This is a **local transport simulation** of the approved separate private journal, not a GitHub repository implementation or offsite durability certification. No Git command/commit or journal provider request is executed. Keys stay outside DB dumps/artifacts. An interrupted append is reconciled by operation ID; authoritative intents are not canceled.

The trusted driver verifies cryptographic signatures, full chain, current head/custody checkpoint and encrypted intent **outside SQL**, then passes a bounded verified receipt through restricted SQL capabilities. SQL validates manifest/digest/receipt binding and state, not Ed25519 cryptography. Private connector custody and a sole trusted receipt-verifying service are required infrastructure gates; no public/staff RPC can submit a receipt or arbitrary mask.

Real custom-format pg_dump/pg_restore rehearsals encrypt and sign snapshots, including a snapshot completed **before 0014 DDL**. Restoration addresses only fresh owned random targets, revokes API CONNECT first, restores transactionally, sets private isolation, replays the current independent journal, re-evaluates retention, invalidates proofs/leases and prevents blind mail retries. Charged uncertain jobs remain charged. Schema/function/RLS/canonical effective ACL checks and legacy reconciliation precede a signed `ready_for_custodian` checkpoint. This is readiness evidence, **not traffic/worker activation or custodian release**. Targets remain isolated and are dropped after the synthetic run.

Independent-monitor contracts verify signed upload receipts and journal heads, preserve signed checkpoint/pulse/incident/acknowledgement records, and invoke only a host/on-call non-email alarm. Simultaneous DB/backup/journal outages, rollback, restart, >36h backup age, overdue pending erasure and missing pulse are exercised with controlled probes/clocks. The hourly systemd timer/service are **uninstalled templates**; no independent always-on host or scheduled backup service is claimed.

### Final executed evidence

[EXECUTED-CHECK] Native PostgreSQL **16.15**, Node **22.23.2**: **99 groups passed, exit 0**, preserving all 77 earlier groups. Actual age encryption/decryption, SQL migration rollback/retry, encrypted pre-migration snapshot, journal CAS/tampering/stale-head checks, erasure interruption/rollback/retry, older-dump replay and erased-canary absence passed. A synthetically dated 40-day on-demand export still replays current tombstones beyond the ordinary 14-day artifact window. A truncated real pg_restore rolls back schema/data; an interrupted restore retains isolation with API reads denied. Final native log: `/tmp/ieee-52e-native.log`.

[EXECUTED-CHECK] Genuine local Auth/API/TOTP: **10 groups passed, exit 0**, preserving all ten and verifying exact history for fourteen migrations. This verifies fresh local managed Auth/API integration, **not managed Auth backup/restoration**. No mail/provider delivery occurred. Log: `/tmp/ieee-52e-auth.log`.

[EXECUTED-CHECK] Final database-only Supabase PostgreSQL **17.12**, exact CLI **3.5.0**: **81 aggregate groups passed, exit 0**, preserving all 59 earlier groups. All 22 recovery groups passed, including real encrypted dump/restore, concurrent journal updates, rollback/retry, tampering, stale-head rejection and erased-data resurrection prevention. The owned disposable project stopped cleanly. Log: `/tmp/ieee-52e-pg17.log`.

Corrected local failures included a misplaced void-function return, JSON operator grouping, a fixture variable/column collision and missing synthetic archive fixtures. PostgreSQL 17 restore exposed three platform differences: unsupported database custom-GUC changes (replaced by private isolation control), fresh-target DROP POLICY failures with --clean (removed; standard transactional restore retains every policy/grant), and projection function ownership requiring temporary target-schema CREATE (granted only during restore, revoked in finally, with final ownership/privilege assertions). Canonical effective ACL comparison handles array ordering without weakening permission checks. These were failed checks followed by successful full reruns, not hidden passes.

Native rehearsal encrypted 656,020 bytes and took 7,918 ms for combined restore/failure checks; PostgreSQL 17 encrypted 666,722 bytes and took 19,721 ms. These are synthetic aggregate measurements, not production RTO evidence. Existing **77/59/10** regression groups remain passing; final totals are **99/81/10**. No unrelated frontend suites were repeated because no frontend files changed.

### Reproduction and infrastructure boundary

See [the local runbook](../ops/recovery/RUNBOOK.md) and [pinned test-tool instructions](../ops/recovery/TOOLS.md). Use `node scripts/recovery/install-test-tools.mjs`, then the existing three `npm run db:verify:*` commands. No new application dependency or system package is installed. age v1.2.1 was downloaded from its official release into `/tmp`; archive/executable hashes are pinned, without claiming independent upstream-signature verification or production tool approval.

G-R5-JOURNAL/G-R5-MONITOR, actual private artifact upload/access/retention, provider quotas, supported hosted/Auth export/restore privileges, institution key custody/rotation and a maintained independent host/alarm remain unverified activation gates. Media files/static assets and secrets are not recovered by pg_dump; the DB contains their metadata only. Supported subject scopes are explicit; unknown identity/consent/content surfaces require a reviewed policy and complete linkage inventory before live erasure. RPO 24h/RTO 2h remain targets, not guarantees or production measurements. Local printed timings cover combined synthetic restore/failure checks and are not single-restore RTO claims.

Migrations 0001–0013 and all four existing manifests remain unchanged. Migration 0014 is recorded separately in `supabase/recovery-0014.sha256`. No frontend changes, real participant data, hosted operations, live provider operations, commits, pushes, deployments or Phase 5.2F implementation occurred. Stop at the independent Phase 5.2E verification gate; this record is not independent approval.

[EXECUTED-CHECK] Final five checksum manifests, syntax checks for eleven recovery/runner modules, affected new-file whitespace and `git diff --check` passed. Read-only Docker listing confirmed no running containers after cleanup. Temporary fixed-path pg_restore diagnostic logging was removed after diagnosis; this logging-only cleanup passed syntax/whitespace checks. No test process remains running.

## Phase 5.2F handover — December 9, 2026

Gilbert accepted Phase 5.2E for local development and authorized final acceptance. See [final handover](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md) for fresh 99/81/10 passing runs, preserved fourteen-migration/five-manifest evidence, R1–R5/Q1–Q9 traceability and F1: two approved public tables remain absent (43/45 implemented). No SQL changes or waiver were made; await independent final acceptance. All recorded hosted/provider/custody conditions remain.

## Phase 5.2F targeted completeness remediation — December 9, 2026

Gilbert authorizes additive `20261209001500_provider_observations_and_cache.sql` for the two approved missing tables. All columns/types/defaults in D §2.8 are implemented, with provider/status constraints, PK uniqueness, cache expiry index and forced RLS. No FK is specified for these provider-keyed records. Both tables deny raw API access. Trusted service RPCs validate bounded numeric observations/public Flickr metadata; quota reads require ADMIN `system.manage` + aal2. No row/provider figure is seeded. Snapshots do not change or replace the authoritative email reservation ledger.

Cache entries require explicit finite future expiration, never serve after expiry and are eligible for idempotent pruning. No numerical TTL or snapshot history/retention period is invented. Unknown cache payloads/providers remain closed pending a reviewed allowlist. Recovery-control row locks serialize provider operations with isolation; restoration clears cache and invalidates observations before release. This is a database contract, not live Flickr ingestion, provider monitoring or production scheduling.

New `completeness-checks.mjs` runs after all previous SQL groups and verifies byte-preserved five manifests/14 migrations, separate `completeness-0015.sha256`, injected migration rollback/retry, exact 45 active table names, archive inventory, columns/indexes/forced RLS, unauthorized role/MFA boundaries, safe payload/expiration behavior, ledger independence and four two-connection races. New synthetic assertion files are `assert-provider-security.sql` and `assert-provider-lifecycle.sql`. The genuine Auth runner adds real server/staff JWT verification without weakening its original ten groups.

[EXECUTED-CHECK] Native PostgreSQL 16.16: **110 groups passed, exit 0**, preserving all 99. Final log `/tmp/ieee-52f15-native.log`. Earlier failed checks exposed a retained synthetic FK probe in public (moved intact to the private harness schema after original regressions) and an incorrectly ordered stale-date fixture (corrected without changing enforcement). Final PostgreSQL 17/Auth results follow after collection.

All previous owner decisions and offsite/hosted/provider/security conditions remain. See the [updated acceptance and handover](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md#targeted-f1-remediation--migration-0015-december-9-2026) for exact contracts, traceability and reproduction commands. No approved migrations/manifests were rewritten; no frontend changes, live operations, commits, pushes or deployments. Stop at final independent database acceptance.

[EXECUTED-CHECK] Final PostgreSQL 17.12/exact CLI 3.5.0: **92 groups passed, exit 0**; genuine local Auth/API/TOTP: **11 groups passed, exit 0**. Logs `/tmp/ieee-52f15-pg17.log` and `/tmp/ieee-52f15-auth.log`. Combined with native **110**, all original **99/81/10** groups remain. Fresh Auth CLI applies all 15 migrations and confirms exact 45 active public tables plus four canonical archives; all public tables have forced RLS. All six manifests pass and original fourteen migrations/five manifests remain byte-preserved. F1 is locally resolved; await independent final acceptance. No live operations, commits, pushes or deployments.

## Official owner closure — Phase 5.2 / Phase 5.3B preparation, December 9, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, officially accepts Phase 5.2F and closes **the entire Phase 5.2 database engineering milestone for local development**. [Copilot's final independent acceptance](PHASE_5_2F_FINAL_INDEPENDENT_ACCEPTANCE.md) is APPROVED WITH NONBLOCKING CONDITIONS. F1 is resolved and accepted; historical pending-gate statements above are superseded by this owner closure.

The independently verified accepted baseline is **45/45 active public tables; 15 migrations; six checksum manifests; PostgreSQL 16: 110 groups; Supabase PostgreSQL 17: 92 groups; genuine Auth/API/TOTP: 11 groups — all passed**. Four canonical legacy archives and retained originals where present remain separate. Preserve accepted migration bytes, RBAC/RLS/MFA, scoped RPCs, publication timestamps, media fences, quota/idempotency and erasure-safe recovery guarantees.

All nonblocking hosted/production conditions remain binding: hosted role/ownership/Auth compatibility; institution-owned Brevo templates, sender/DNS/Reply-To and all-channel accounting; ImageKit/Flickr validation/lifecycle; HMAC/proxy custody; private journal/CAS/offsite artifacts; independent monitor and custodian release; privacy/linkage/consent, branding, native zoom/screen-reader/accessibility, external destinations and hosting. Local acceptance does not enable traffic, provider workers, live erasure or migrations.

Gilbert authorizes **preparation only** of the [GitHub checkpoint](PHASE_5_2_GITHUB_CHECKPOINT_PREPARATION.md) and [Phase 5.3B reusable component plan](PHASE_5_3B_ADMIN_COMPONENT_IMPLEMENTATION_PLAN.md), using approved Concept B and its GSAP motion system. No code, dependency, accepted migration, staging, commit, push, hosted/live provider operation or deployment is authorized. Copilot remains independent QA only. Stop at **Gilbert's checkpoint and implementation-plan approval gate**.

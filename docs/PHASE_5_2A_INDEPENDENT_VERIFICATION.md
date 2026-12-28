# Phase 5.2A — Independent Database Foundation Verification

- **Date:** 2026-12-07
- **Reviewer:** GitHub Copilot
- **Implementation under review:** GPT Sol, Phase 5.2A
- **Decision:** **APPROVED WITH CONDITIONS FOR LOCAL DEVELOPMENT**

## Decision and scope

The two migrations and the isolated native PostgreSQL harness passed the checks executed below. The legacy copy/quarantine behavior, collision handling, access denial, and transactional recovery are suitable for continued **local-only development**.

This decision does not certify the Supabase CLI migration path, hosted PostgreSQL capabilities, the complete approved Phase 5.2 architecture, or production readiness. Do not connect this project to a hosted database, enable live services, or proceed to Phase 5.2B under this review. Keep the Supabase-runtime, authorization-matrix, and broader Phase 5.2 exit gates listed below open.

## Evidence reviewed

Read the approved Phase 5.1 architecture and gate documents:

- [`PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md`](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md), especially §§1.1–1.2, 2.1, and 6.1–6.3.
- [`PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md`](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md), especially the local/disposable milestone and Phase 5.2 exit gates.
- [`PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md`](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md) and [`PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md`](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md) for the authorized scope and acceptance boundaries.
- [`PHASE_5_DATABASE_IMPLEMENTATION.md`](PHASE_5_DATABASE_IMPLEMENTATION.md), [`DECISION_LOG.md`](DECISION_LOG.md), and [`PROGRESS.md`](PROGRESS.md) for the Phase 5.2A owner authorization and implementation claims.

Inspected both migration files, `supabase/config.toml`, `supabase/.gitignore`, `.env.example`, all three SQL fixtures/assertion files, `scripts/database/verify-local.mjs`, `package.json`, and the unchanged legacy [`schema.sql`](../supabase/schema.sql).

## Architecture and authorization comparison

### Migration ordering and scope

`20261207000100_preserve_and_quarantine_legacy.sql` sorts before `20261207000200_foundation.sql`; both names satisfy the Supabase 14-digit timestamp convention. The harness independently sorts the files, validates the naming expression, and records checksums in its own `phase52a_harness.applied` table. It rejects changed checksums and skips an identical applied version. This is **harness-local** tracking, not verification of Supabase's migration history.

The first migration implements the authorized preservation-first boundary: it locks present legacy sources in fixed order; checks for ordinary owned tables with a bigint `id` primary key; copies every row to the matching `_raw` archive with a JSONB payload and SHA-256 digest; reconciles count, identifier, payload, and digest; creates unclassified mapping rows; removes non-owner grants and legacy policies; forces RLS; then moves and renames the original tables. Its explicit shape/view failures leave source tables untouched. A UUID `public.events` can be created after the bigint table is moved.

The second migration creates the seven enums specified in architecture §2.1, creates the restricted `projection_owner`, removes relevant schema/default grants, and does not create application tables or identities. These are the approved Phase 5.2A foundation operations, not the complete Phase 5.2 schema. Classified backfill, the 45 application tables, RLS/RBAC feature contracts, projection functions, ownership triggers, and recovery/erasure workflows remain unimplemented and are not represented as passed here.

### Clean install, populated migration, and preservation

The empty-database scenario completed with zero seeded mapping rows and closed default privileges. The populated scenario used only synthetic data: three rows in each source table, IDs including `9007199254740993`, `.invalid` email addresses, Unicode/newline/empty/NULL values, fixed dates, an extra JSON column, non-default identity sequence state, and a dependent foreign key. The post-migration checks compared complete JSON payloads and digests, counts, IDs, extra-column content, sequence state, and the surviving foreign-key target. All matched; a UUID-keyed `public.events` was then created successfully.

### Quarantine access and isolation

The migrations revoke schema, table, column, sequence, and policy access from non-owners on the legacy/archive objects. The executable assertions and role tests confirmed archive reads are denied to `anon`, `authenticated`, and a simulated `BYPASSRLS` `service_role`; prior contact-email column access is denied; and the API role cannot assume `projection_owner`. Forced RLS is present on the retained legacy tables. No API grants or policies are added to the archive.

The direct negative permission tests focus on reads and role assumption; the code's `REVOKE ALL` coverage is inspected, but a full attempted `INSERT`/`UPDATE`/`DELETE` matrix across every API role and archive object is not separately exercised. Add that to the local acceptance tests before relying on those checks as a complete permission matrix.

### Failure atomicity and recovery

The harness injects a failure during migration 1 and confirms its transaction rolls back without losing source rows or creating the archive schema; retry then succeeds. It also checks lock-timeout rollback, a dependent-view fail-closed case, and an unexpected UUID legacy source without partial archive state.

Because migration 1 commits before migration 2 begins, a migration 2 failure leaves the completed legacy quarantine in place. I independently exercised that boundary in a fresh private PostgreSQL 16 cluster: migration 2 was forced to fail after its statements, and the enum types and `projection_owner` were absent afterward while the committed archive still held all three event rows; retrying migration 2 then completed. This is a safe, documented resumable state, not an all-migrations atomic cutover.

The synthetic `pg_dump`/`pg_restore` round trip succeeded. It does not test encrypted operational backups, hosted Auth recovery, or off-site erasure-journal replay.

## Commands executed and results

Runtime and tool discovery:

```text
/home/gilbert/.nvm/versions/node/v22.23.2/bin/node --version
v22.23.2
/home/gilbert/.nvm/versions/node/v22.23.2/bin/npm --version
10.9.8
postgres/initdb/pg_ctl/psql/pg_dump/pg_restore --version
PostgreSQL 16.15
command -v docker
no executable found
```

Required independent run:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH npm run db:verify:local
```

**Result:** exit code 0; all 14 reported checks passed:

1. Empty database migration, closed defaults, and no institutional seed.
2. Identical checksum-tracked rerun skips applied migrations.
3. Changed applied checksum is rejected.
4. All nine legacy rows, bigints, JSON/digests, extra column, sequence, and dependent FK survive; UUID collision is cleared.
5. Anonymous archive reads are denied.
6. Authenticated legacy contact PII reads are denied.
7. A `BYPASSRLS` role without archive grants is denied.
8. API role cannot assume `projection_owner`.
9. Injected migration-1 failure rolls back quarantine.
10. Retry after rollback succeeds without duplicate snapshots.
11. Concurrent source lock produces bounded atomic failure.
12. Dependent view fails closed for explicit reconciliation.
13. Unexpected UUID legacy source fails without partial archive state.
14. Synthetic dump/restore preserves archive data and permissions.

Additional second-migration failure injection: executed a one-off Node ESM verifier against a newly created private PostgreSQL 16 cluster, applied migration 1, injected an exception before migration 2 commit, asserted rollback of migration-2 objects and retention of quarantined data, then retried migration 2. **Both rollback-state and retry assertions passed.**

Configuration and CLI checks:

```sh
python3 -c "import tomllib; p='supabase/config.toml'; d=tomllib.load(open(p,'rb')); assert d['db']['major_version']==16 and d['db']['migrations']['enabled'] and not d['db']['seed']['enabled']; assert not any(d[k]['enabled'] for k in ('api','studio','inbucket','storage','auth','edge_runtime','analytics')); print('PASS TOML syntax and inspected local-disabled service settings')"
supabase --version
supabase start --help
```

Python TOML parsing and inspected settings passed: PostgreSQL major 16, migrations enabled, seeding disabled, and API/Auth/Studio/Inbucket/Storage/Edge Runtime/Analytics disabled. The installed Supabase CLI reports **v3.0.0** (`v3.5.0` update notice). Its version command succeeded; the telemetry permission failure described in the implementation handoff was **not reproduced** in this environment. `supabase start` was not run: Docker is absent, and the CLI help identifies startup as a local container operation. No Supabase CLI config validation, local Supabase startup, or Supabase migration execution is claimed.

The runner source was inspected for false positives and destructive behavior. Its private cluster uses a fresh `mkdtemp` directory, a mode-0700 Unix socket, `listen_addresses=''`, fixed local connection parameters, no connection-URL argument, and removal of inherited `PG*` variables before database subprocesses. Destructive SQL is limited to harness-created databases/roles and explicitly named synthetic probe objects; the backend-specific temporary cluster is removed at exit. No hosted URL, Supabase link/push/reset, shared database, or live migration was used.

The added environment template contains blank public Supabase URL/key values and no service-role key. Credential-pattern searches across the new config, migrations, tests, and runner found no matches. Fixtures contain only synthetic records and reserved `.invalid` email domains. No `.env` file was loaded and no credential values were logged or intentionally inspected. The runner does enumerate and pass through non-`PG*` process environment variables to its local child processes, as noted in the hardening finding above. No system packages were installed.

## Confirmed defects, test limitations, and infrastructure blockers

1. **Non-blocking runner hardening:** `verify-local.mjs` removes inherited `PG*` settings but passes other inherited environment variables through to its local PostgreSQL child processes. No credential values are embedded, logged, or used by the migrations, and the tested cluster had no network listener; nevertheless, minimizing child environments to an explicit allowlist would avoid exposing unrelated shell variables to database subprocesses. This is not a failed PostgreSQL check, but should be reported to GPT Sol for consideration.
2. **Permission test coverage:** explicit denial tests cover reads and role assumption, not a complete write-operation matrix for each archive table/role. Code review supports the broad revocations, but executable coverage is incomplete.
3. **Supabase-specific compatibility:** unverified. Docker is unavailable, so no local Supabase containers, CLI migration history, managed roles/extensions, or Supabase Auth/PostgREST behavior could be exercised. PostgreSQL-only success is not Supabase-runtime proof.
4. **CLI discrepancy:** the reported telemetry-permission failure did not occur for `supabase --version` here. This only establishes that the version command ran; it does not validate Supabase's local runtime.
5. **Architecture exit gates:** the larger Phase 5.2 tests and hosted capability gates in [`PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md`](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md) remain open, including projection/RLS/RBAC/ownership concurrency and hosted `G-R1`; Phase 5.2B and later features are outside this authorization.

## Outstanding acceptance conditions

- Keep work local and disposable; do not link, connect to, or migrate any hosted database.
- Before claiming Supabase compatibility, run the project configuration and ordered migrations through the Supabase CLI in an isolated Docker-backed local environment.
- Extend executable negative permission tests to cover writes and all relevant archive objects/roles; consider narrowing subprocess environment inheritance.
- Keep all remaining Phase 5.2 exit gates and later authorization gates in the approved plan open until their own evidence and owner authorization exist.
- Stop at Gilbert's Phase 5.2A acceptance gate. This review does not authorize implementation beyond Phase 5.2A.

## Final targeted re-verification — December 7, 2026

**Decision: APPROVED WITH REMAINING CONDITIONS.** This targeted decision supersedes the earlier finding that the runner passed inherited environment variables and lacked a full archive permission matrix. Those two findings are resolved in the inspected implementation and passed the independent run below. Approval remains limited to local native PostgreSQL development; the Supabase runtime gate remains open.

The earlier “Confirmed defects” and “Outstanding acceptance conditions” sections above are the historical initial-review record. Their environment-inheritance and permission-matrix items are closed by this addendum; only the Docker-blocked Supabase runtime verification and the separately scoped Phase 5 gates remain open.

### Remediation verification

1. **Child-process environment allowlist — verified.** `verify-local.mjs` now constructs a frozen environment containing only `PATH`, `LANG`, `LC_ALL`, `TZ`, its own `TMPDIR`, and explicit local PostgreSQL connection/configuration variables. It does not spread or filter `process.env`. Executables are resolved from the explicit PostgreSQL binary directory; the only parent environment setting used for that purpose is the documented `PHASE5_PG_BIN` override.
2. **Inherited connection redirection — verified.** The harness independently launches `/usr/bin/env` and checks exact child key/value equality against the allowlist. I additionally ran it with a non-existent `PGHOST` socket path, fake `PGPORT`/`PGDATABASE`/`PGSERVICEFILE`, a synthetic invalid `DATABASE_URL`, synthetic `SUPABASE_ACCESS_TOKEN`, and nonexistent inherited `TMPDIR`. The run still used its new private `/tmp/ieee-phase52a-*` socket and passed the child-environment assertion. Those probe values were synthetic; no hosted endpoint or credentials were used.
3. **Archive permission matrix — verified.** `assert-archive-permissions.sql` creates three synthetic INHERIT roles inheriting `anon`, `authenticated`, and `service_role`; verifies inheritance and absence of unauthorized `projection_owner` membership; then grants schema USAGE only inside a rolled-back test transaction so namespace denial cannot mask object-level privilege leaks. It checks effective schema, table/column, sequence, and role-membership privileges and explicitly attempts SELECT/INSERT/UPDATE/DELETE/TRUNCATE for each of seven archive tables and SELECT/nextval/setval for each of three retained sequences. Only `insufficient_privilege` satisfies an attempted denial. The asserted formula is `7 identities × (7 tables × 5 operations + 3 sequences × 3 operations) = 308` denials per invocation. Both populated-database and post-migration-2-retry invocations passed (616 denial attempts total).
4. **Unauthorized writes, sequences, and inherited roles — verified** by the matrix above. Separate non-superuser session-authorization tests reject `SET ROLE projection_owner` for `anon`, `authenticated`, and `service_role`.
5. **Migration 2 permanent failure/rollback/retry — verified.** The runner now creates a separate failure database, commits migration 1, injects a failure after migration-2 statements, checks that the foundation role, enums, `citext`, and temporary privilege changes rolled back while the committed archive payloads/digests/IDs remained intact, then retries migration 2 and runs the foundation assertions and permission matrix.
6. **Migration and approved architecture comparison — no changes observed.** The two migration SQL bodies match the versions inspected for the original review. Relevant approved architecture provisions (§§1.1–1.2, 2.1, 6.1–6.3) remain unchanged in the reviewed content. No implementation or architecture files were edited during this re-verification.

### Independent execution

Docker was checked again and remains unavailable (`docker` executable not found). `supabase --version` succeeds and reports CLI **v3.0.0**. Since Docker is unavailable, no `supabase start`, Supabase CLI migration, or local Supabase service was attempted. **Native PostgreSQL functionality is verified; Supabase-specific runtime functionality remains unverified.**

Command executed independently with synthetic inherited-variable probes:

```sh
PATH=/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH \
PGHOST=/nonexistent/phase52a-probe \
PGPORT=6543 \
PGDATABASE=hosted_probe \
PGSERVICEFILE=/nonexistent/phase52a-probe \
DATABASE_URL=postgresql://synthetic.invalid/probe \
SUPABASE_ACCESS_TOKEN=synthetic-not-a-credential \
TMPDIR=/nonexistent/phase52a-probe \
npm run db:verify:local
```

**Result:** exit code 0; all **21 checks** reported by the harness passed:

1. Spawned child has only the fixed environment allowlist and private socket settings.
2. Empty database migrates with closed defaults and no institutional seed.
3. Identical checksum-tracked migration rerun is skipped.
4. Applied migration checksum drift is rejected.
5. Archive table/write/sequence denial matrix passes (308 checks per invocation; run for both populated and retry databases).
6. All nine legacy rows, bigints, JSON/digests, extra columns, sequence and dependent FK survive; UUID collision is cleared.
7. `anon` archive reads are denied.
8. Authenticated legacy PII reads are denied.
9. `BYPASSRLS` without archive grants is denied.
10. `anon` cannot assume `projection_owner`.
11. `authenticated` cannot assume `projection_owner`.
12. `service_role` cannot assume `projection_owner`.
13. Injected migration-1 failure rolls back quarantine.
14. Injected migration-2 post-statements failure rolls back.
15. Migration-2 rollback preserves committed migration-1 payloads, digests, and identifiers.
16. Migration-2 retry completes the foundation and archive permission matrix.
17. Retry after migration-1 rollback succeeds without duplicate snapshots.
18. Concurrent legacy write lock causes bounded atomic failure.
19. Dependent view fails closed for explicit reconciliation.
20. Unexpected UUID legacy source fails without partial archive state.
21. Synthetic dump/restore round trip preserves archive data and permissions.

### Remaining conditions and boundary

- Keep the local Supabase runtime/configuration/migration-history verification gate open until Docker-backed local Supabase startup and migrations can be executed. This is the only unresolved condition from the two targeted findings; CLI version success is not runtime verification.
- The broader Phase 5.2 exit gates, hosted `G-R1`, and later security/provider/recovery gates remain outside this targeted decision and require their own evidence and Gilbert's authorization.
- No unrelated audits or frontend regressions were rerun. No implementation files were changed, system packages installed, hosted databases contacted, migrations run against hosted services, commits created, pushes made, or deployments performed.
- Stop at Gilbert's Phase 5.2A milestone acceptance gate.

## Supabase Docker runtime verification — December 7, 2026

[EXECUTED-CHECK] The actual Docker context is `default`, backed by `unix:///var/run/docker.sock`. Docker Engine 29.1.3 and Docker Compose 2.40.3+ds1 are running; Docker API access requires no `sudo`.

[EXECUTED-CHECK] CLI compatibility was determined from actual startup behavior:

1. Supabase CLI 3.5.0 was selected for the runtime run. It is available through `npx --yes supabase@3.5.0`.
2. CLI 3.5.0 rejected the checked-in `[inbucket]` section and the local PostgreSQL 16 pin. The compatibility migration renamed the disabled mail section to `[local_smtp]`, and changed `db.major_version` to 17, the closest supported current major for this CLI.
3. `npx --yes supabase@3.5.0 config validate` returned `valid=true`, `complete=true`, and no errors.
4. CLI 3.0.0 was not compatible with the same configuration: it rejected PostgreSQL 16 and lacked the 3.5 configuration validation subcommand. It was not used for the successful runtime rehearsal.

[EXECUTED-CHECK] A database-only local stack was started with Supabase CLI 3.5.0, excluding all optional containers. The resulting runtime had exactly one container:

```text
supabase_db_ieee-ur-local
public.ecr.aws/supabase/postgres:17.12.0.006
Up (healthy)
```

Supabase reported no hosted connection or remote migration. The local database was reached only at `127.0.0.1:55322`.

[EXECUTED-CHECK] The Supabase CLI migration runner applied both project migrations:

```text
20261207000100_preserve_and_quarantine_legacy.sql
20261207000200_foundation.sql
```

`supabase migration list` reported both migrations in the local history and local/remote target arrays. PostgreSQL reported version `17.12 on x86_64-pc-linux-gnu`.

[EXECUTED-CHECK] Relevant runtime assertions passed:

1. The database-only foundation assertion script passed after a portability correction that distinguishes the migration owner `postgres` from API-role membership; the migration SQL itself was unchanged.
2. The inventory script observed the four archive objects created for an empty installation, with forced RLS on raw/archive tables and no institutional fixture data.
3. Direct session checks confirmed `anon`, `authenticated`, and `service_role` cannot read `legacy_archive.contact_messages_raw`.
4. Direct session checks confirmed each API role cannot assume `projection_owner`.
5. The runtime contains `projection_owner` with login, inheritance, superuser, role-creation, database-creation, replication, and bypass-RLS disabled.
6. All 31 enum labels across the seven approved enum types were present.

[EXECUTED-CHECK] The full populated archive permission matrix was not repeated in this Docker run because the native PostgreSQL 16 harness and matrix remain the populated-database test; this rehearsal used an empty installation, as required by the project’s `supabase start` path. The native 21-check result and 616 populated-matrix denials remain recorded above and were not unnecessarily repeated.

[UNVERIFIED-ENV] This runtime run certifies local Supabase CLI migration execution and PostgreSQL 17 database state only. It does not certify PostgreSQL 16 hosted/provider behavior, populated Supabase archive migration preservation, hosted roles/extensions, or production backup/recovery controls.

[EXECUTED-CHECK] After verification, the Docker-backed local stack was stopped through `supabase stop`; no hosted connection, live migration, commit, push, or deployment was performed.

## Final targeted runtime verification and recommendation — December 7, 2026

This addendum supersedes the earlier runtime-gate-open statements above. The Supabase local runtime/configuration/migration-history gate is now **verified for the empty-install local database path**. The populated preservation and 21-check adversarial scenarios remain evidenced by the native PostgreSQL harness; they were not redundantly rerun here.

### Environment and CLI

[EXECUTED-CHECK] Docker context `default` uses `unix:///var/run/docker.sock`; `docker info` succeeded without sudo and reported Engine 29.1.3, Linux Mint 22.3, 4 CPUs, and approximately 7.6 GiB total memory. No container was running before this verification.

[EXECUTED-CHECK] The system `supabase` command is CLI 3.0.0, but its startup rejected this project's PostgreSQL 16 configuration. CLI **3.5.0**, invoked explicitly as `npx --yes supabase@3.5.0`, was used consistently for config validation, startup, reset/migration replay, migration history, and shutdown. Its local-only config validator reported valid/complete with no errors after the existing compatibility changes to `[local_smtp]` and PostgreSQL major 17.

### Actual local Supabase migration-runner execution

[EXECUTED-CHECK] Started only `supabase_db_ieee-ur-local`, image `public.ecr.aws/supabase/postgres:17.12.0.006`, healthy. `docker ps` showed exactly this single project container; no API, Auth, Realtime, Storage, Studio, mail, Edge Runtime, analytics, or other optional service was left running.

[EXECUTED-CHECK] The local database volume contained a prior stopped run. To prove a fresh runner execution, invoked `npx --yes supabase@3.5.0 db reset --no-seed` against the local project. The CLI recreated that local database and printed successful application of both:

```text
Applying migration 20261207000100_preserve_and_quarantine_legacy.sql...
Applying migration 20261207000200_foundation.sql...
```

No remote target was selected. The resulting database was PostgreSQL 17.12. `supabase migration list` and `supabase_migrations.schema_migrations` both showed exactly `20261207000100` and `20261207000200`.

### Runtime foundation, roles, extensions, and archive controls

[EXECUTED-CHECK] `supabase/tests/assert-foundation.sql` passed on the freshly reset database. The test accounts for the Supabase migration owner being recorded as a member of its created role while explicitly denying `anon`, `authenticated`, and `service_role` membership in `projection_owner`.

[EXECUTED-CHECK] `supabase/tests/inventory.sql` found the four expected empty-install archive tables: `contact_messages_raw`, `events_raw`, `updates_raw`, and `id_mappings`. RLS and FORCE RLS were enabled on all four; the empty-install archive contains no fixture or institutional records.

[EXECUTED-CHECK] Runtime extension checks confirmed `pgcrypto` and `citext` are installed in the configured `extensions` schema and that `extensions.digest(bytea,text)` and `extensions.citext` resolve. PostgreSQL 17/Supabase-managed roles and both migrations therefore support the required extension objects in this local runtime.

[EXECUTED-CHECK] Role attributes matched Supabase expectations: `anon` and `authenticated` are non-superuser, non-login, and do not bypass RLS; `service_role` is non-superuser/non-login and has the expected `BYPASSRLS`; `projection_owner` is non-login, NOINHERIT, non-superuser, non-BYPASSRLS, and has no create-role/database, replication, or login privileges. `service_role`'s standard BYPASSRLS attribute makes the archive's explicit ACL boundary material, so checks did not incorrectly treat this platform role attribute as a defect.

[EXECUTED-CHECK] Archive schema usage was initially absent for all three API roles. Within a rolled-back transaction, schema USAGE was temporarily granted solely to ensure namespace denial could not mask object-level privilege problems. `anon`, `authenticated`, and `service_role` each attempted SELECT, INSERT, UPDATE, DELETE, and TRUNCATE against every one of the four archive tables. All **60 of 60** table-operation attempts failed with insufficient privilege. The grant was rolled back and no local privileges were retained.

[EXECUTED-CHECK] Direct role-assumption assertions confirmed none of the three API roles can assume `projection_owner`. The foundation and extension/API checks passed; the migration list remained at the two expected versions.

### Cleanup and decision

[EXECUTED-CHECK] `npx --yes supabase@3.5.0 stop` stopped the local project. A subsequent `docker ps` showed no running containers. `git diff --check` passed. No hosted database, remote link, live migration, commit, push, or deployment was used.

**Final independent recommendation: APPROVE Phase 5.2A for continued local-only development, with conditions.** The Supabase Docker/configuration/migration-runner gate is closed for the tested clean-install path; the existing native harness remains the evidence for populated migration preservation, recovery, and expanded adversarial coverage. This is not a production-readiness decision, does not verify a hosted PostgreSQL 16 provider or hosted role/extension capabilities, and does not close the broader Phase 5.2 RLS/RBAC, identity/MFA, provider, recovery, monitoring, or owner-release gates. It does not by itself authorize Phase 5.2B; Gilbert's phase approval remains required under the project's gate process.

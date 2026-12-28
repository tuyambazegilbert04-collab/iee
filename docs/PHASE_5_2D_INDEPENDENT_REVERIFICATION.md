# Phase 5.2D — Targeted Independent Re-verification

- **Review date:** 2026-12-08
- **Reviewer:** Copilot
- **Review type:** Independent, read-only targeted re-verification
- **Verdict:** **APPROVED WITH NONBLOCKING CONDITIONS**

## Executive Result

Migration `0013` closes both defects reported in the prior independent verification:

1. **D1 attendance correction scope:** corrections now require `attendance.override` plus a branch-wide Admin authority or an authoritative session/event/explicit staff assignment.
2. **D2 credential replay binding:** replay now binds registration-pass ciphertext and key version through a stored SHA-256 fingerprint and rejects conflicts.

All three existing verification suites passed at the expected counts.

## Independent Execution Results

| Check | Result |
|---|---|
| `npm run db:verify:local` | PASS — PostgreSQL 16.15; 77 aggregate groups passed |
| `npm run db:verify:supabase` | PASS — PostgreSQL 17.12; Supabase CLI 3.5.0; 59 aggregate groups passed |
| `npm run db:verify:auth` | PASS — 10 genuine local Auth/API groups passed |
| Original migration manifest `supabase/migrations.sha256` | PASS — migrations 0001–0013 |
| Security migration manifest `supabase/security-migrations.sha256` | PASS — migrations 0007–0013 unchanged where applicable |
| Operational migration manifest `supabase/operational-migrations.sha256` | PASS — migrations 0009–0013 |
| Remediation manifest `supabase/remediation-0013.sha256` | PASS |
| `git diff --check` | PASS |
| Disposable container cleanup | PASS — no Docker containers remained |

The security migration and operational manifests do not contain altered previous migration hashes; migration `0013` is separately pinned.

## D1 — Attendance Correction Scope

**PASS**

Migration `0013` replaces `op_correct_attendance()` with a scoped implementation that:

- rejects changes outside read-committed transactions;
- serializes against identity-role writes and attendance locks;
- requires `attendance.override`;
- validates correction status and reason;
- locks and resolves the attendance record and session;
- permits branch-wide Admin authority;
- permits session owner and event owner authority;
- permits an explicit `event_session` or `event` staff resource assignment;
- denies missing, unrelated, revoked and unrelated JWT-provided scope claims.

Evidence:

- [`op_correct_attendance()`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql:31)
- [`staff_resource_assignments` scope query](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql:54)
- [`D1 assertion suite`](/home/gilbert/Documents/Project/iee/supabase/tests/assert-52d-correction-scope.sql:1)
- [`D1 remediation runner`](/home/gilbert/Documents/Project/iee/scripts/database/remediation-52d-checks.mjs:14)

### D1 verification coverage

The runner passed checks for:

- Approver session assignment authorization;
- Approver event-assignment inheritance;
- Missing assignment denial;
- Another real session assignment denial;
- Fabricated JWT `resource_ids` denial;
- AAL1 denial;
- Viewer and Editor assignment/AAL1 denials;
- Branch-wide Admin authority;
- Correction audit row and actor role integrity;
- No attendance/correction/audit state mutation on denied attempts.

The assertion helper snapshots attendance, correction and audit state before each denied attempt and compares it after. This is strong negative evidence rather than only checking an expected exception.

## D2 — Registration-Pass Replay Binding

**PASS**

Migration `0013` adds `credential_payload_fingerprint` to the delivery queue and computes its value as SHA-256 of the JSON tuple containing ciphertext and key version. It is:

- assigned on registration-pass insert;
- checked by the queue trigger;
- immutable after insertion;
- checked in replay;
- not used to expose ciphertext or key material.

Evidence:

- [`fingerprint column and backfill`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql:9)
- [`credential identity trigger`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql:13)
- [`replay ciphertext/key binding`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql:91)
- [`D2 assertion suite`](/home/gilbert/Documents/Project/iee/supabase/tests/assert-52d-pass-replay.sql:1)

### D2 verification coverage

The suite passed checks for:

- identical legitimate replay returns the original queue IDs;
- conflicting ciphertext is rejected;
- conflicting key version is rejected;
- concurrent conflicting ciphertext and key-version requests serialize;
- concurrent conflicts do not create duplicate reservations or duplicate P1 quota claims;
- ciphertext cleanup preserves replay identity;
- post-cleanup identical replay succeeds;
- post-cleanup conflicting replay fails;
- historically scrubbed rows with no fingerprint fail closed;
- separate delivery generations receive separate envelopes;
- binding metadata exposes no ciphertext or key version in the queue's binding column.

The historical-scrub behavior is not explicitly dependent on a live provider result. The assertion suite requires a non-null fingerprint for replayable registration-pass rows and rejects rows that lack it.

## False-Positive Review

The targeted assertions were inspected for misleading success conditions.

### D1

- Denial tests compare a snapshot of attendance records, correction records and audit records before and after each rejected RPC call.
- A successful correction requires both the corrected record state and an actor-bound correction/audit row.
- The suite verifies reason text, status transition, actor ID and actor role.
- AAL1, Editor, Viewer, missing scope, unrelated scope and revoked scope all require explicit exceptions and unchanged state.
- Admin authority is tested separately and remains branch-wide.
- The JWT scope fabrication test is synthetic and is paired with database-state scope checks.

### D2

- Conflicting replay tests verify queue, ledger and audit snapshots remain unchanged.
- Concurrent replay tests require exactly one retained reservation and exactly one P1 unit, as opposed to merely checking that a worker threw.
- Scrubbing is simulated by a normal delivery-acceptance state transition, not by manually fabricating the fingerprint.
- Separate legitimate generations use a separate envelope key and changed recipient key, ciphertext and key version.
- The binding column is a fixed 64-hex-character digest and does not store plaintext ciphertext or key-version text.

No identified assertion converts an exception-only check into a success without verifying state or idempotency.

## Migration Integrity

Migration `0013` passed:

- injected post-statements rollback;
- complete function and queue-schema restoration after rollback;
- migration retry;
- independent re-verification of migrations 0001–0013;
- preservation of migration manifests 0001–0012 and all prior guarantees.

The implementation also reproduced D1/D2 on the pre-0013 schema before applying migration `0013`, confirming the remediation suite is exercising the reported defects rather than only the corrected final state.

## Remaining Conditions

The following nonblocking conditions remain:

- Hosted Supabase Auth and JWT configuration remains outside this local verification.
- Trusted Edge function deployment and runtime authorization remain a future gate.
- Live Brevo credential, webhook, quota and delivery verification remains unperformed.
- HMAC secret/key custody and rotation remain outside the local database contract.
- Authentication-email and live registration-pass delivery remain separate provider gates.

These are future hosted/provider conditions, not defects in the local database contract.

## Cleanup

- Native PostgreSQL 16 temporary cluster stopped and removed.
- Supabase PostgreSQL 17 project stopped.
- Genuine GoTrue/PostgREST project stopped.
- No Docker containers remained.
- No hosted operations, live provider operations, commits, pushes or deployments were performed.

## Final Verdict

**APPROVED WITH NONBLOCKING CONDITIONS**

Migration `0013` closes D1 and D2 for the local database, synthetic SQL, and genuine local Auth/PostgREST contracts. The owner acceptance gate may proceed subject only to the separately identified hosted Edge/provider gates.

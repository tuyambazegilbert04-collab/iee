# Phase 5.2D — Independent Operational Integrity Verification

- **Review date:** 2026-12-08
- **Reviewer:** Copilot
- **Review type:** Independent, read-only operational verification
- **Verdict:** **REJECTED — REMEDIATION REQUIRED**

## Executive Result

The implementation passed all three independently executed verification commands and all migration/checksum integrity checks. However, the independent source review confirmed two defects that the existing operational test suite does not cover:

1. Attendance corrections are granted to authenticated approvers/admins without resolving or authorizing the attendance record's session scope.
2. Delivery-envelope replay comparison omits registration-pass credential ciphertext and key version.

Because these are confirmed authorization/idempotency defects, the Phase 5.2D milestone is rejected at this independent review gate.

## Independent Execution Results

| Check | Result |
|---|---|
| `npm run db:verify:local` | PASS — PostgreSQL 16.15; 69 aggregate groups passed |
| `npm run db:verify:supabase` | PASS — PostgreSQL 17.12; Supabase CLI 3.5.0; 51 aggregate groups passed |
| `npm run db:verify:auth` | PASS — 10 genuine local Auth/API groups passed |
| `supabase/migrations.sha256` | PASS — migrations 0001–0012 passed |
| `supabase/security-migrations.sha256` | PASS — migrations 0007–0008 passed |
| `supabase/operational-migrations.sha256` | PASS — migrations 0009–0012 passed |
| `git diff --check` | PASS |
| Temporary service cleanup | PASS — no Docker containers remained |

The local runners separate synthetic SQL claim fixtures from genuine GoTrue/PostgREST JWT verification. The operational SQL suites use synthetic database claims; the genuine runner verifies Auth-issued JWT and TOTP behavior.

## Confirmed Defects

### 1. Cross-session attendance correction authorization

**Severity:** MEDIUM

`op_correct_attendance()` requires `attendance.override`, which is appropriately AAL2-gated for `ADMIN` and `APPROVER`, but it does not call `op_can_access_session()` or otherwise establish scope for the session containing the attendance record.

Evidence:

- [`op_correct_attendance()`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001200_form_attendance_integrity.sql:242) reads the attendance record and performs the correction/update without a session-scope check.
- The correction RPC is granted to `authenticated` in [`20261208001200_form_attendance_integrity.sql`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001200_form_attendance_integrity.sql:259).
- Scoped QR creation/revocation and manual attendance check `op_can_access_session()` before mutation in [`20261208001200_form_attendance_integrity.sql`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001200_form_attendance_integrity.sql:99) and [`20261208001200_form_attendance_integrity.sql`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001200_form_attendance_integrity.sql:275).
- The access suite tests QR and media scope but contains no cross-session correction case: [`assert-operational-access.sql`](/home/gilbert/Documents/Project/iee/supabase/tests/assert-operational-access.sql:14).

**Reproducible concern:**

An AAL2 `APPROVER` or `ADMIN` can supply an attendance record ID belonging to a session outside all assigned events/sessions and call `op_correct_attendance()`. The function's role/MFA gate passes, so it can update status and insert a correction audit row unless a separate SQL policy or caller boundary denies it. The existing suite does not perform this negative test.

**Required remediation evidence:** A session/record lookup guard followed by `op_can_access_session()`, plus positive and negative tests for `ADMIN`, `APPROVER`, scoped and unscoped coordinators/editors, and cross-session correction attempts.

### 2. Registration-pass replay omits credential fields

**Severity:** MEDIUM

The delivery-envelope replay branch compares envelope ID, template, action, priority, credential class, channel, expiry, recipient key and recipient email. It does not compare `credential_payload_ciphertext` or `credential_key_version`.

Evidence:

- Replay comparison: [`20261208001100_delivery_integrity.sql`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001100_delivery_integrity.sql:55)
- Credential columns are inserted from the replayed recipient objects: [`20261208001100_delivery_integrity.sql`](/home/gilbert/Documents/Project/iee/supabase/migrations/20261208001100_delivery_integrity.sql:68)
- The delivery test suite has allocation and mismatch coverage but no registration-pass ciphertext/key-version mismatch: [`assert-operational-delivery.sql`](/home/gilbert/Documents/Project/iee/supabase/tests/assert-operational-delivery.sql:1)

**Reproducible concern:**

Reuse an existing `registration_pass` envelope key and `key` while changing only `ciphertext` or `key_version`. The replay branch may return the original queue IDs instead of rejecting the payload mismatch. This can permit an idempotency-key collision to preserve the wrong credential material.

**Required remediation evidence:** Compare both `credential_payload_ciphertext` and `credential_key_version` on every existing registration-pass recipient row, and add positive/negative idempotency tests for both fields.

## Security and False-Positive Review

### Passed areas

- Media version and asset ownership constraints, reference-aware deletion, purge leases and concurrency fences passed.
- Recipient-based quota reservations, concurrent quota serialization, UTC rollover and unknown-in-flight carryover passed.
- Form submission validation and attendance identity binding passed.
- Ticket/pass and OTP purpose/binding tests passed.
- OTP cumulative attempt behavior passed in the existing suite.
- Transaction rollback and operational migration retry passed.
- Default-deny raw operational-table privileges passed.
- Genuine local Auth/API JWT, TOTP, metadata elevation and RPC claim-context resistance passed.
- 0001–0012 and security manifests passed.

### Coverage limitations and false positives

1. The two source defects above are absent from the operational assertions.
2. The runner does not prove hosted Brevo, HMAC custody, Edge runtime deployment, provider signatures or live email delivery.
3. The genuine runner reports 10 local Auth/API groups but does not activate SMTP/Brevo or send email.
4. The SQLite/local no; no live provider or hosted infrastructure verification was performed.
5. The operational test runner is embedded in the local, Supabase and Auth verification scripts; no separate `db:verify:operational` package script exists. This is a usability gap, not a pass/fail override.

## Critical Acceptance Areas

### R2 — Media ownership and reference-aware deletion

**PASS WITH DEFECT-FREE COVERAGE, NOT APPROVED END-TO-END**

The migration and runner cover version/asset identity, reference fences and concurrent attachment/deletion behavior. The existing suite does not change or weaken R2; no further R2 defect was identified.

### R3 — Atomic email quota and delivery integrity

**CONDITIONALLY PASS; ONE DEFECT CONFIRMED**

The recipient-based ledger and replay behavior generally passed. The registration-pass replay comparison omission prevents approval for that exact credential identity case.

### R4 — Forms, attendance proof and impersonation controls

**CONDITIONALLY PASS; ONE DEFECT CONFIRMED**

The pass/OTP, duplicate prevention, form answer, rollback and cumulative-attempt checks passed. Cross-session attendance correction scope is not enforced or tested.

## Remaining Acceptance Conditions

Even after remediation of the two confirmed defects, the following future gates remain:

- Trusted Edge function implementation and hosted runtime verification
- Brevo live-provider credential and webhook verification
- HMAC secret/key custody and rotation verification
- Hosted JWT and Auth configuration verification
- Authentication-email delivery verification
- Live provider quota behavior and reconciliation

These are separate from database-contract verification and are not accepted by this local database milestone.

## Cleanup

- Native PostgreSQL 16 temporary cluster stopped and removed.
- Supabase PostgreSQL 17 project stopped.
- Genuine GoTrue/PostgREST project stopped.
- No Docker containers remained.
- No hosted operations, live provider operations, commits, pushes or deployments were performed.

## Final Verdict

**REJECTED — REMEDIATION REQUIRED**

No owner acceptance gate is reached until the cross-session attendance correction authorization and registration-pass replay comparison defects are remediated and independently reverified.

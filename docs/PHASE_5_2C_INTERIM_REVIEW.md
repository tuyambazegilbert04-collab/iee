# Phase 5.2C — Interim Security Review

- **Date:** 2026-12-07
- **Reviewer:** GitHub Copilot
- **Review type:** Read-only interim inspection of the current working tree
- **Status:** Phase 5.2C remains in progress. This is not final milestone approval.

## Summary

No confirmed exploitable vulnerability was identified in the reviewed SQL changes. This finding is limited to source inspection and the reported checksum verification; the new security/Auth verification runner was not executed for this review.

The change from `auth.jwt()` to direct reads of `request.jwt.claims` does not itself authenticate a claim. Its trust depends on the caller boundary: PostgREST must set the claims only after verifying the JWT, and untrusted callers must not gain an arbitrary SQL execution path or callable function that can set the same custom GUC and then exercise authorization checks. Synthetic SQL tests explicitly set this GUC and therefore test authorization logic with supplied claims, not JWT authenticity. The genuine local Auth/PostgREST/TOTP harness exists but remains unexecuted. This trust-boundary verification is an outstanding acceptance gate, not evidence that a forged claim succeeds through the application API.

No production readiness, hosted compatibility, or phase acceptance is inferred. No implementation files were modified.

## Scope inspected

- New migrations:
  - `supabase/migrations/20261207000700_identity_authorization.sql`
  - `supabase/migrations/20261207000800_publication_security.sql`
- Migration checksum manifest: `supabase/migrations.sha256`
- Relevant tests/runners:
  - `supabase/tests/assert-security.sql`
  - `supabase/tests/assert-invitations.sql`
  - `supabase/tests/security-fixture.sql`
  - `supabase/tests/native-auth-shim.sql`
  - `scripts/database/security-checks.mjs`
  - `scripts/database/verify-auth.mjs`
- Approved-contract references in `docs/PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md` and `docs/PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md`.

## Migrations 0001–0006 preservation

[EXECUTED-CHECK] The reviewer-reported `sha256sum -c supabase/migrations.sha256` passed for migrations 0001–0006. The manifest contains:

```text
6411ece7a812e2c52f08b0416c71b49a255f218b88cb123005e5409681179cdd  20261207000100_preserve_and_quarantine_legacy.sql
217009f08f79f29247260e181e84f211c8562a8d56c9f079814670fb68cfc1f3  20261207000200_foundation.sql
321957ed18216372910d2d5726dc37e6dfb7b711be028ab1b373afb061f9e01b  20261207000300_content_prerequisites.sql
dd6c096bb7057f6542837f12dc2bc351a1e6ac6611dbe9c559b7faf662c0f7e4  20261207000400_institutional_content.sql
b7200da7197a5e128cea3e5f687b58834e0fdf4bb6484a985eb49ba9cbbd24f2  20261207000500_content_integrity.sql
f401a42eba367c00eb18a45239ac75a882f575d2efc673c413b63866e547b101  20261207000600_attendance_form_integrity.sql
```

The new migrations are numbered 0007 and 0008; the reviewed tree preserves the earlier migration files according to the checksum manifest.

## Authorization, scoping, RLS, and function privileges

[SOURCE-OBSERVED] Migration 0007 creates:

- `public.user_role_assignments`
- `public.staff_resource_assignments`
- `public.admin_invitations`
- `public.audit_activity_logs`

These tables have RLS enabled and forced, with broad API privileges revoked (`20261207000700_identity_authorization.sql:4-38`). Authorization is derived from database role assignments and active profile state rather than a client-provided role or user-metadata field:

- `security_user_id()` and `is_mfa_aal2()` read the request claims (`:40-50`).
- `current_active_role()` consults role assignments and active profiles (`:44-47`).
- `has_admin_permission(text)` defines permission and AAL2 checks (`:51-70`).
- `can_access_scoped_resource(text,uuid,uuid)` checks ownership or scoped assignment (`:71-77`).
- `is_trusted_database_actor()` checks database role identity (`:78-81`).

Staff role, active-state, resource-assignment, invitation, and bootstrap routines are defined at `:146-240`. Direct privilege-table writes and direct audit inserts are not granted; role-specific policies and function grants/revocations are at `:242-260`. Invitation claim/finalization is limited to `service_role`; bootstrap is owner-only and rejects `service_role`.

Migration 0008 adds publication and scoped-access policies/RPCs at `20261207000800_publication_security.sql:216-293`. The reviewed source separates bounded public settings/media RPC grants from authenticated staff operations. This is source-level permission review only; runtime PostgREST behavior was not exercised.

## JWT claim trust and forgery boundary

[SOURCE-OBSERVED] `security_user_id()` and `is_mfa_aal2()` directly parse `request.jwt.claims.sub` and `.aal` (`20261207000700_identity_authorization.sql:40-50`). Source comments treat the request claims as trusted because PostgREST sets them after JWT verification. Role and AAL elevation through JWT `role` or user/client metadata is not used as the authorization source; `current_active_role()` and the permission helpers use database state and the assurance claim (`:44-70`). The reviewed grants restrict the normal staff RPCs to `authenticated` and invitation claim/finalization to `service_role` (`:252-260`).

**Important distinction:** PostgreSQL custom settings such as `request.jwt.claims` can be set by a SQL session that can execute `set_config`. The synthetic fixtures set claim JSON directly:

- `supabase/tests/assert-security.sql:12-30,55-69`
- `supabase/tests/assert-invitations.sql:8-12,24-26`
- `supabase/tests/native-auth-shim.sql:1-8`

Those tests establish behavior for supplied claim values; they do not prove signature validation, authentic `aal` issuance, or that untrusted API clients cannot influence the trusted request context. No confirmed source-level path was identified that grants ordinary clients a raw SQL session or an RPC for arbitrary SQL execution. However, the actual PostgREST/Auth boundary and callable-function behavior have not been executed in this interrupted milestone. It therefore remains unverified that untrusted callers cannot invoke a function that changes the GUC and then reaches a privileged authorization check in the same request.

**Recommendation for GPT Sol:** Run the local Auth/PostgREST verification before treating claim handling as accepted. Include valid and invalid signatures, missing/forged `sub` and `aal`, and attempts through every exposed RPC to inject claims or chain into privileged operations. Confirm that no user-callable function can change the authorization GUC in a way that persists into a protected operation. Keep synthetic SQL claim tests clearly labeled as logic tests, not JWT verification.

## MFA, invitations, and last-administrator controls

### MFA

[SOURCE-OBSERVED] MFA-sensitive permission checks require `aal2` in `has_admin_permission()` (`20261207000700_identity_authorization.sql:51-70`) and the publication/settings policies in migration 0008 (`:45-51,80-89`). Synthetic tests set `aal='aal2'` and exercise allow/deny paths (`assert-security.sql:12-30,55-69`).

The genuine harness is present at `scripts/database/verify-auth.mjs:74-84`; it is designed to verify TOTP enrollment/challenge and server-issued AAL2 tokens through the local Auth/API services. It was not executed here. Synthetic `aal2` must not be reported as proof of real MFA enforcement.

### Invitations

[SOURCE-OBSERVED] `admin_invitations` stores token hashes rather than raw tokens and validates token format (`20261207000700_identity_authorization.sql:176-185`). Claim/finalization logic has a bounded lease, expiry/revocation/replay checks, confirmed Auth email and normalized-email matching, existing-role protection, and idempotent finalization (`:189-220`). Synthetic SQL cases are in `supabase/tests/assert-invitations.sql:18-54`; genuine Auth email-binding and stale-token checks are intended in `scripts/database/verify-auth.mjs:97-104`, which remains unexecuted. No invitation delivery or external email operation was performed.

### Last administrator

[SOURCE-OBSERVED] Migration 0007 uses a statement-level advisory lock and guards demotion/removal, deactivation, and deletion of the last active administrator (`20261207000700_identity_authorization.sql:98-126`). Synthetic concurrency coverage is present in `scripts/database/security-checks.mjs:48-75` and `supabase/tests/assert-invitations.sql:58-65`. The real Auth-user deletion/cascade path is covered by the intended `verify-auth.mjs:105-112` harness but was not executed.

## Confirmed vulnerabilities and material verification gaps

No confirmed vulnerabilities were reported by the read-only security reviewer. One material security verification gap remains: the Auth-issued JWT, PostgREST claim-setting, genuine MFA, and Auth deletion/invitation integration paths have not been executed. The severity below describes the gap, not a confirmed exploit.

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | scripts/database/verify-auth.mjs | 74-112 | Genuine Auth-issued JWT/PostgREST claim trust and TOTP behavior remain unverified; this is a verification gap, not a confirmed vulnerability. | 9/10 |

## Incomplete work and recommendations

1. Execute `scripts/database/verify-auth.mjs` against a disposable local Supabase project using the approved CLI/runtime, including genuine JWT verification, PostgREST authorization, TOTP/AAL2, invitation email binding/replay/stale-token behavior, and Auth deletion.
2. Keep SQL tests that set `request.jwt.claims` labeled as synthetic authorization-logic coverage. Do not treat them as proof that a client cannot forge claims.
3. Specifically test whether any exposed/callable database function can invoke `set_config` for the request claim GUC and then perform or chain into a protected action. Verify client attempts to submit forged claims through the actual API are rejected or ignored.
4. Run adversarial tests for cross-resource scope access, anonymous/unprovisioned/inactive identities, all application roles, role escalation, invitation concurrency/replay, and competing last-administrator changes against the final migration state.
5. Record results and unresolved gaps for independent Phase 5.2C acceptance. No hosted operations, commits, pushes, or deployments are authorized by this interim review.

**Conclusion:** Interim source inspection only. No final Phase 5.2C approval is issued.

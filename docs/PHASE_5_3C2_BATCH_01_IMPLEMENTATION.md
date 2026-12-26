# Phase 5.3C.2 — Batch 01 implementation (ADMIN-011, ADMIN-013)

26 December 2026 · Claude Opus · **Conditional pass, accepted by Gilbert.** The backend is installed on the hosted Supabase project and its database and sign-in checks pass there. **Batch 01 is not closed:** no invitation email has been sent and the website does not have the administration pages. Gilbert approved a local commit on 26 December 2026. Nothing was pushed, and Vercel was not touched.

## What works

- **ADMIN-011 `/admin/people`**: officers, roles, scopes, invitations and participants, with filters, detail pane, confirmations and denied states.
- **ADMIN-013 `/admin/system/settings`**: identity, media policy, privacy retention, provider status and recovery status.
- **Shared**: one route tree (`src/admin/AdminApp.tsx`), required Synthetic/Live labels, a separate Permission Denied state, and operations that are either available or say why not.
- **Fonts**: Open Sans is served from the project. Google Fonts is no longer requested.
- **Production entry** (`src/adminEntry.tsx`): left out of builds unless `VITE_ADMIN_ENABLED=true`. It shows sign-in, MFA setup or challenge, invitation acceptance (`/admin/accept-invitation`) and sign-out.

The screens still run on synthetic data at `/__dev/admin` (`npm run dev`).

## Live operations

"Verified" means real Supabase Auth sessions and TOTP codes, the real Edge Function and the built administration in Chrome, all on a disposable local stack `[EXECUTED-CHECK]`. In the Hosted column, "database verified" means the real functions ran on the hosted project inside a transaction that was rolled back, with simulated session claims `[EXECUTED-CHECK]`. Only sign-in and the Overview have been used against the hosted project; the People and Settings screens have not `[UNVERIFIED-ENV]`.

| Operation | Backend | Local | Hosted |
|---|---|---|---|
| Sign-in, TOTP setup and challenge, sign-out | Supabase Auth | Verified | Verified through the Auth API with a temporary account, since removed |
| Send an invitation | Edge Function `admin-auth-invitations`, Brevo, email quota ledger | Verified with an email stub | Deployed; refusals verified; Brevo key and sender accepted; no email sent yet |
| Accept an invitation | Same Edge Function | Verified | Database verified; function deployed; not run end to end |
| List and revoke invitations; expiry | `list_admin_invitations`, `revoke_admin_invitation` | Verified | Database verified |
| Remove a scope | `remove_staff_resource` | Verified | Database verified |
| Officers, roles, activation, scope assignment | Accepted migrations | Database functions verified; not repeated in the live browser run | Database verified |
| Participant directory and CSV export | `list_participants`, `export_opted_in_participants` | Verified | Database verified |
| Identity and media-policy settings | `get_admin_settings`, `save_identity_settings`, `save_media_policy` | Verified | Database verified |
| Other officers' MFA status; erasure-journal status | `list_staff_mfa_status`, `get_erasure_journal_status` | Verified | Database verified |

**Still unavailable:** password reset by email, removing or replacing a lost authenticator, double opt-in sign-up (so no participant contacts are created yet), provider status collection, and the Overview figures. A real Brevo email has never been sent.

## Backend design

- **Migration `20261226001600_staff_operations.sql`** only adds functions. Its checksum is `supabase/staff-operations-0016.sha256`. The fifteen accepted migrations and six manifests are unchanged.
- Every staff function checks role and MFA in the database. Visitors, the service role and lower roles are refused.
- The invitation token exists only in the email. It is not returned to the browser, stored or logged. The acceptance page removes it from the address bar.
- If the email is refused or the quota is used up, the invitation is withdrawn. If the outcome is unknown, it stays listed and the email still counts against the quota.
- Accepting an invitation cannot change an existing officer's password.
- Participant addresses are masked in the database. The export holds only opted-in, unsuppressed contacts, neutralizes spreadsheet formulas and is audited.
- A settings save made from out-of-date values is refused. Saving identity publishes it to the public settings, as the confirmation says; the public website does not read those settings yet.

## Hosted project

Gilbert confirmed project `tghxmaaelmhurkzxozgp` and authorized its initialization on 26 December 2026. Supabase labels its `main` branch **PRODUCTION**.

**Done** `[EXECUTED-CHECK]`

- Before the first write the project was empty: no tables, users, files or migration history. A schema, role and data backup was saved outside the repository. The project has no provider backups and no point-in-time recovery.
- All sixteen migrations were applied, without a reset. Tables, views, functions, policies, triggers, grants, columns, constraints and history match a clean local install exactly.
- Auth: public sign-up off (it was on), minimum password 12 (was 6), Site URL `https://ieee-univ-rwanda.vercel.app`, redirects limited to `/admin` and `/admin/accept-invitation`. TOTP was already on.
- `admin-auth-invitations` is active with JWT verification on, and its four secrets are set. `BREVO_SENDER_NAME` was set to "IEEE University of Rwanda Student Branch" because the local value is misspelled.

| Check | Hosted result |
|---|---|
| `node scripts/hosted/verify-auth.mjs`: visitor and service-role refusals, function refusals and CORS, password, TOTP, sign-out | 4 of 4 groups pass |
| `scripts/hosted/role-matrix.sql`: five roles, with and without MFA, on eleven functions | 110 of 110 as expected |
| `scripts/hosted/operations.sql`: invitations, scopes, officers, participants, export, settings, MFA status, erasure status | 25 of 25 pass |

After those checks the project held no users, profiles, events, contacts, settings or audit rows. Session tokens last 60 minutes; expiry was read from the token, not waited for.

**Remaining, in order**

1. **First Admin: done.** Gilbert ran `scripts/hosted/bootstrap-first-admin.mjs`, confirmed the mailbox and approved the invitation wording. The hosted project shows one confirmed user, one active ADMIN, template version 1 approved, and both audit entries `[EXECUTED-CHECK]`. The first two attempts failed before changing anything: the script did not understand the Supabase CLI's normal terminal output. Fixed. The address used differs from the one named in the owner confirmation.
2. **Authenticator: done.** Gilbert's screenshot shows the Overview from a local build, signed in to the hosted project as ADMIN with "MFA verified (aal2)". It greeted the officer by email address; it now uses the stored full name, and a long name or address wraps instead of widening the sidebar.
3. **Brevo: working.** The earlier "API Key is not enabled" refusal is gone, and the sender address is active in Brevo.
4. **Acceptance page.** `/admin/accept-invitation` exists only in uncommitted code, so an invitation link would not work on the website today. It needs an approved commit, push and Vercel deployment with `VITE_ADMIN_ENABLED=true`. The website could not be reached from this network, so its current state is unverified.
5. **One test invitation** to the approved recipient, after checking the wording and opening the link's page on the website. Then repeat the screens against the hosted project.

## Differences from the approved specimens, for Carbon

- Invitations expire after 7 days, not 48 hours, and have no initial scope: this is what the database does.
- Scope assignment has no per-operation checkboxes. Operations follow the officer's role.
- Deactivation keeps role, scopes and invitations. It blocks access; it does not delete grants.
- A role change asks for a reason, which the database requires.
- Reply-To and the Brevo reserve are read-only: neither is an editable setting in the database.
- Provider status says "Reachable" or "Degraded". The database cannot confirm that a key is present or that SPF/DKIM passed.
- Participant detail opens in a drawer at every width.
- Administration buttons now use the approved 12px bold label, including on the Overview.

## Live integration tests `[EXECUTED-CHECK]`

Evidence: `docs/evidence/batch-01-live/2026-12-26/`. Synthetic accounts only.

- `npm run db:verify:staff`: 10 of 10 groups, including the browser journey when `PLAYWRIGHT_MODULE` is set.
- `db:verify:local` 110, `db:verify:supabase` 92 and `db:verify:auth` 11: all pass.
- Batch 01 browser suite 16 of 16. ADMIN-001, focus, Phase 2, 3, 4, 5.3B, photography, production-bundle and all static checks pass.
- Re-running the ADMIN-001 suite replaced five earlier screenshots in `docs/evidence/admin-001/` (`mobile-drawer`, `overview-640`, `search-dialog`, `state-loading`, `task-dialog`) with new captures of the same states.

## First test run, on synthetic data `[EXECUTED-CHECK]`

Logs and screenshots: `docs/evidence/batch-01-production/2026-12-26/`.

- Typecheck, lint and production build pass, as do all seven static checks.
- Batch 01 browser suite: 16 of 16 pass at 320, 390, 640, 768, 1023, 1024, 1440 and 1920px. It covers roles, MFA, keyboard, focus, dialogs, rejected saves and every data state.
- Existing ADMIN-001, focus, Phase 5.3B, Phase 3, Phase 4 and photography suites pass, including image failure.
- Production bundle with administration on: signed out, no external requests, no fixtures. With it off: no administration code.
- All six checksum manifests matched and `supabase/` was unchanged at that point.
- **Phase 2 browser suite is intermittent**: 2 of 4 runs timed out at the sticky-header step (`phase-2-browser.mjs:67`). The page's own scroll-to-top on load can land after the test scrolls. Forcing that order reproduced it 4 of 4 times, and the header matched the real scroll position each time. Neither the test nor the header code was changed.

Not tested: screen readers, Safari, Firefox, the screens against the hosted project, or a real Vercel deployment.

## Deployment (Vercel and Supabase)

GitHub remains the source of truth. No separate Node server is needed. `vercel.json` sets the build, page routing, basic security headers and asset caching.

1. After approval, commit and push, then import the repository in Vercel.
2. Set Node.js to **22.x** in the Vercel project settings.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the public anon key only). Leave `VITE_ADMIN_ENABLED` unset.
4. **Never** copy the local `.env` into Vercel. It also holds the service-role secret, database URL and the ImageKit and Brevo private keys. Server secrets belong in Supabase Edge Function secrets. Never prefix one with `VITE_`: that publishes it.
5. Do not set `NODE_ENV=development`. The build stops on purpose if development code would ship.
6. Deploy a preview. Check `/`, a refreshed deep link such as `/events`, a missing page, and that `/admin` shows the not-found page.
7. Set `VITE_ADMIN_ENABLED=true` only with Gilbert's approval; the invitation page needs it.

To roll back, promote the previous deployment in Vercel.

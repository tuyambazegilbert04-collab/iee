# Phase 5.3C.2 — Batch 03 implementation (ADMIN-004, ADMIN-006)

28 December 2026 · Claude Opus · **Built and tested locally. Waiting for independent QA by Codex and Copilot.**

**Release:** on 28 December 2026 Gilbert approved merging this work into `main` and deploying the website. Migrations 0017, 0018 and 0019 were then applied to the hosted database with Gilbert's approval. The administration pages are still switched off on the live site, and the new screens have not been used there while signed in.

## What works

| Screen | Address | Working functions |
|---|---|---|
| ADMIN-004 Session attendance | `/admin/events/attendance`, `/admin/events/:eventId/attendance` | Create, edit, schedule, open, close and archive sessions; late check-in; manual check-in; roster with search and filters; corrections with history; full check-in; registrations; CSV export of one session; revoke a check-in code |
| ADMIN-006 Form submissions | `/admin/forms/submissions` | Queue with form, state and name filters; read one submission with the questions it answered; review state, reviewer and private notes; history; CSV export of one form |

All of it reads and writes the real database functions.

## Who can do what

| Action | Needs |
|---|---|
| See sessions and totals | Access to events. Coordinators and Editors see their own or assigned events |
| Create, open, close, archive | `events.manage` and event scope |
| Check a person in by hand | `attendance.checkin` and session scope. Name, email and a reason are required |
| Roster and registrations | `attendance.checkin`, MFA and scope. Emails are masked and each load is recorded |
| Corrections and late check-in | `attendance.override`, MFA. Approvers must be assigned |
| Full check-in, reading or reviewing a submission | `contact.view_pii` and MFA. Each opening is recorded |
| Attendance export | `exports.csv`, `contact.view_pii`, MFA. Approvers must be assigned |
| Submissions export | `exports.csv`, `contact.view_pii`, MFA |

Viewers see sessions and totals only: no names, codes, submissions or exports. The database enforces every row above; hiding a control is only a convenience.

## Not available yet

The screens state these openly. No button pretends to do them.

| Function | Waits for |
|---|---|
| Participants scanning a code or checking themselves in | Phase 5.4 |
| Creating or printing a code, and rotating projector codes | Phase 5.4 (a printed code would lead to a page that does not exist) |
| Public form submissions and event registration | Phase 5.4 |
| Check-in confirmation emails | Phases 5.4 and 5.6 |
| Replying by email; turning a proposal into a draft | Phase 5.6 |

Until Phase 5.4, the submissions queue holds only the check-ins that officers record.

## Migration 0019

It was changed **in place**, not followed by a new migration. The owner's rule forbids that only if 0019 was already applied or recorded. The persistent local database records only `20261207000100` and `20261207000200`, 0019 was never committed, and until now it had run only in disposable test databases.

- **Changes:** `list_event_sessions` returns `exportable_count`; `export_session_attendance` records refused attempts and answers with a reason.
- **Checksum:** `948351cf90d6748638370c4251ae1afa6f27f9013f5c079a666a46f9a1c1591e` (before: `1c968cca…`), in `supabase/attendance-submissions-0019.sha256`.
- Accepted tables, policies and grants are unchanged. All 19 migrations match their checksums.

## Test results

All run on 28 December 2026 with Node 22.23.2 `[EXECUTED-CHECK]`.

| Command | Result |
|---|---|
| `npm run verify` | Pass: types, lint and build |
| `npm run db:verify:attendance` with a browser | 12 of 12 groups |
| `node scripts/batch-03-check.mjs` | 5 of 5 |
| `node scripts/batch-03-browser.mjs` | 11 of 11 groups, no console errors, no outside requests |
| Earlier database suites: local, Supabase, Auth, staff, institutional | Pass: 110, 92, 11, 10 and 10 groups |
| Checks: `admin-001`, `design-system`, `phase-2`, `phase-3`, `phase-4`, `batch-01`, `batch-02` | Pass |
| ADMIN-001 browser and focus suites | Pass |
| Batch 02 browser suite | 14 of 14, one group at a time |
| Batch 01 browser suite | 17 of 17, one group at a time |

The Batch 01 and 02 browser suites failed when run as written, in parallel: pages did not open in time because this computer ran out of memory. The same tests with the same time limits pass one group at a time.

| Required check | Where it is proven |
|---|---|
| Eight widths | Browser suite: 320, 390, 640, 768, 1023, 1024, 1440, 1920, measured inside tables; every attendance dialog at 320 and 1024 |
| Real data, saving and changes | Live journey: create, open, check in, correct, extend, close, archive and review; the stored rows are then read from the database |
| Roles, assignment, MFA, Viewer limits | Database suite with real sign-in and authenticator codes; live journey records which requests each browser makes |
| Roster access and audit records | Database suite and live journey |
| Export: 5,000 rows, 5,001 refused, refusals recorded, formulas neutralized | Database suite; the live journey also checks the downloaded file |
| Archive confirmation; loading, empty, error and denied states | Browser suite; archiving also live |
| Keyboard, focus return, reduced motion | Browser suite |

The live database suite runs the built site, not the development server. Screenshots are kept on the project computer in `docs/evidence/phase-5-3c2-batch03/` and are not in Git; in full-page pictures the "Skip to main content" link can appear, because the capture enlarges the page. In use it stays off-screen until focused.

## Choices to review

1. **The roster has four columns instead of the specimen's seven.** Time and check-in method moved under status and identity check. This is what makes it fit at 1024.
2. **The roster does not refresh by itself**, because each load is recorded as a view of personal data. It reloads when an officer asks, or after their own change. Session states and totals do refresh, every 30 seconds.
3. **Refused submissions exports are not recorded.** The owner asked for this only for attendance.

## Known limits

- An officer with `events.manage` can still move a session's closing time directly, which avoids the 60-minute late check-in rule. This is an accepted function, and the change is recorded.
- No screen reader or physical phone was used, and this is not a WCAG certification.
- Only Chrome was tested.

## Handover for independent QA (Codex and Copilot)

Please review only; do not edit, commit or contact the hosted project.

**Quick look, sample data:** run `npm run dev` and open `/__dev/admin/events/attendance` or `/__dev/admin/forms/submissions`. **Development controls** at the top change role, MFA level and page state.

**Real copy, sign-in and database on this computer** (Docker needed):

1. Run `HOLD_FOR_REVIEW=1 npm run db:verify:attendance`. It runs the tests first.
2. Open the address it prints and sign in with a synthetic account from the terminal. Press Enter there for current MFA codes.
3. Press Ctrl+C to stop. This erases the local copy.

**Automated tests:** the browser scripts need `PLAYWRIGHT_MODULE` set to a Playwright `index.mjs`, and `BRANCH_TEST_URL` set to the development server. Run browser and Docker suites one after another: with little free memory, pages stall and look broken.

**Codex, screens:**

- Roster and sessions at 320, 1023 and 1024, with menus open on the first and last rows.
- Check-in at the door on a phone, with the keyboard only, and after an error.
- Archive, late check-in and export dialogs: wording, focus and what happens on Escape.
- Submissions on a phone: open, go back, unsaved-changes warning.

**Copilot, behaviour and security:**

- Sign in as each role and try to reach names, codes and exports outside its scope, in the screens and through direct requests.
- Confirm that refused attendance exports are recorded without participant details.
- Compare each of the [14 resolutions](PHASE_5_3C1_BATCH_03_TECHNICAL_DESIGN_REVIEW.md#8-resolution-of-the-14-findings) with the code and tests.
- Repeat the Batch 01, ADMIN-001 and Batch 02 regression commands above.

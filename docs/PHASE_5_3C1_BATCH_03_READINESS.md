# Phase 5.3C.1 — Batch 03 readiness (ADMIN-004 and ADMIN-006)

28 December 2026 · Claude Opus · For Gilbert Tuyambaze, Carbon and the independent reviewers

> **Update, 28 December 2026:** both production screens are now built and tested locally. Current state: [implementation report](PHASE_5_3C2_BATCH_03_IMPLEMENTATION.md). This page records the state before that work.

**The database layer for both screens is built and passes on a real local database. Production screens wait for Carbon's specimens and Gilbert's approval of them.** Participants still cannot check in or answer forms themselves, because the public services for that do not exist yet.

## What works now, in the local database

Migration `20261228001900_attendance_and_submissions.sql` adds functions only. It changes no accepted table, policy, grant or function. Checksum: `supabase/attendance-submissions-0019.sha256`.

| Need | Function | Rule |
|---|---|---|
| Sessions of an event | `list_event_sessions`, `save_event_session` | Event scope. Check-in policy, duplicate rule and form are fixed while a session is open or once anyone has attended |
| Open, close, archive | `set_session_status` | Closing or archiving ends the session's code for good |
| Live state | `list_event_sessions` (`window_state`) | Upcoming, waiting, open, closing soon, extended, ended or closed, by the server's clock |
| Late check-in | `extend_session_window` | Up to 60 minutes, with a reason. Also reopens a closed session for that time. Needs `attendance.override`, MFA and real scope |
| Check-in codes | `replace_session_qr`, `list_session_qr`, accepted `op_revoke_qr` | Exactly one valid code. It is shown once; only its hash is stored |
| Manual check-in | Accepted `op_record_manual_attendance` | Name, email and a reason are required |
| Roster | `list_session_roster` | `attendance.checkin`, MFA and scope. Addresses are masked. Officers with `contact.view_pii` can open the full check-in |
| Registrations | `list_session_registrations` | Kept separate from attendance. Needs access to the event, not just one session |
| Corrections | Accepted `op_correct_attendance`, `list_attendance_corrections` | Reason of 10 to 500 characters; history is kept |
| Attendance CSV, one session | `export_session_attendance` | `exports.csv`, `contact.view_pii`, MFA, and for Approvers real ownership or assignment. Recorded |
| Submission queue | `list_form_submissions`, `list_submission_forms` | Form or event scope. Names and masked addresses only with `contact.view_pii` and MFA |
| Read one submission | `open_submission` | `contact.view_pii` and MFA. Every view is recorded |
| Review | `save_submission_review`, `list_submission_reviewers` | Same permission. Stale copies are refused; notes never enter the audit log |
| CSV export | `export_form_submissions` | `exports.csv`, `contact.view_pii` and MFA. Formulas are neutralized; private notes, spam and erased records are left out |

Visitors and the service role can call none of the new functions.

**Evidence** `[EXECUTED-CHECK]`: `npm run db:verify:attendance` passes 10 of 10 groups with real sign-in, authenticator codes, five roles, concurrent saves and refusals. Regression results: with all 19 migrations applied, the native, Supabase, Auth, staff and institutional suites pass (110, 92, 11, 10 and 10 groups). `npm run verify` and the Batch 01 and 02 checks pass. All checksums match.

## What stays blocked

| Function | Missing dependency | Phase |
|---|---|---|
| Participants scanning a code | The public `/attend/:token` page and its server function, with protected keys and rate limits by address | 5.4 |
| Email codes and personal passes at check-in | The same server function, plus proven email delivery | 5.4 |
| Rotating projector codes | An encrypted secret and a key-custody decision. Replacing a code by hand works | 5.4 |
| Participants submitting or registering through a form | The public form page and submission service | 5.4 |
| Check-in confirmation emails | An approved template and a sender. The option is refused until a template exists | 5.4, 5.6 |
| Replying by email; turning a proposal into a draft | The communications service; not in the authorized Batch 03 scope | 5.6 |

**Effect on daily use:** manual check-in by an officer would work. The submissions queue would hold only those check-ins until the public form service exists. In the tests, the server functions already accepted for that service created the sample submissions.

## Decisions taken, for review

1. **Issuing a code stays blocked in the production screen** until `/attend` exists, because a printed code would lead nowhere. The database side is ready.
2. **Rosters need MFA**, which is stricter than the accepted check-in permission, because they show many names at once. Manual check-in keeps its accepted rule.
3. **Coordinators and Editors see the queue without names or addresses.** The original specification suggested wider access, but the accepted database function and the owner's instruction limit it to officers with `contact.view_pii`.
4. **A form that accepts one response per email can serve only one session.** Otherwise everyone who attended the first session would be refused at the second.
5. **Attendance and registration answers cannot be accepted or declined in the queue.** Attendance is corrected in ADMIN-004.

## Known limits

- An officer with `events.manage` can still move a session's closing time directly, which avoids the 60-minute rule. This comes from an accepted function and is recorded in the audit log.
- Migrations 0017, 0018 and 0019 are not on the hosted project.

## The earlier NiCE attendance source

`Nice_at-main.zip` was re-read on 28 December 2026 against this batch `[SOURCE-OBSERVED]`. Nothing in it was run, and no code was copied. The [master plan](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md) already covers it under owner decision Q1.

- **It does not remove any blocker above.** Its public check-in page and service work, but they are written for Next.js with a direct database connection and have no rate limit or email check. They are a reference for Phase 5.4.
- **It has nothing to reuse for manual check-in or QR rotation:** the manual check-in window and the QR token files are empty. It has no attendance corrections.
- **It informed the design brief:** late check-in choices, the flyer, and the roster layout on phones.
- **It shaped session management:** live states with "closing soon", late check-in after closing, opening a full check-in from the roster, and attendance export for one session. All of it was written for this project.
- **Boundary (owner, 28 December 2026):** ideas and behaviour only. No NiCE code, assets, credentials, data or branding may be copied, run or imported. Reusing source code needs a separate provenance and licence review and Gilbert's explicit authorization. The archive has no licence file.

## Approved extension: attendance export for one session

Gilbert added this to ADMIN-004 on 28 December 2026. The database part is built and tested; the screen waits for Carbon's design. How the decision was applied:

- **Approvers need a real assignment.** They can read all sessions, so a plain access check would have let them export any of them. This is stricter than the submissions export.
- **Only the listed information is exported.** Phone numbers and answers are left out.
- **"Recorded by an officer"** replaces "checked by an officer" everywhere, because the system does not verify that check.
- **Late** means after the session's normal check-in closing time. It is worked out at export, so changing the closing time later changes it.
- **Refused exports are not in the audit log.** *(Superseded: refused attendance exports are recorded since the owner's 28 December approval. The submissions export is unchanged.)* A refusal undoes its whole transaction, including any audit entry. Completed exports record the officer, session, time, outcome and row count. The submissions export works the same way. Recording refusals would need a trusted server function in front of the database.
- **For the screen:** add the UTF-8 marker so Excel shows accented names correctly, and do not download a file when the count is 0.

## Order of work

1. Carbon designs both screens from the [design brief](PHASE_5_3C1_BATCH_03_CARBON_DESIGN_BRIEF.md).
2. Claude Opus reviews the specimens against this contract.
3. Gilbert approves the designs.
4. Claude Opus builds the adapters and screens and tests them at eight widths, in the browser and against the local database.
5. Independent QA by Codex and Copilot.

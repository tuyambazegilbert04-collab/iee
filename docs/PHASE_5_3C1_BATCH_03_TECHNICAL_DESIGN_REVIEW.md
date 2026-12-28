# Batch 03 technical design review: ADMIN-004 and ADMIN-006, revision 2

- **Date:** 28 December 2026
- **Reviewer:** Claude Opus 5.6 (technical lead). Read-only review of Carbon's revised specimens.
- **Compared with:** the [design brief](PHASE_5_3C1_BATCH_03_CARBON_DESIGN_BRIEF.md), migration [0019](../supabase/migrations/20261228001900_attendance_and_submissions.sql), and the permission functions in migrations 0007, 0012, 0013, 0014 and 0016

> **Update, 28 December 2026:** Gilbert approved the designs subject to every correction below. **All 14 findings are resolved in the production screens and migration 0019; none was waived.** See [section 8](#8-resolution-of-the-14-findings). Sections 1 to 7 are the review as first written. Carbon's specimens were not edited, so they still show the original findings.

## Verdict: CONDITIONAL PASS

| Screen | Verdict |
|---|---|
| ADMIN-004 Attendance | Conditional pass: 3 medium and 8 low findings |
| ADMIN-006 Submissions | Conditional pass: 3 low findings |

No high-severity finding. All seven requested ADMIN-004 changes are present. The specimens do not weaken any permission or privacy rule: the database enforces each one whatever the screen shows.

**Recommendation:** no further Carbon round. Every finding can be corrected during implementation with existing components. The owner's approval should accept section 3 as binding conditions.

## 1. Requirement results

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Eight export states | Met | Confirmation, authenticator needed, no permission, empty, working, success, failure and over 5,000 all seen on screen or in captures |
| 1 | 13 columns, exact order | Met | Specimen list (`admin-004-attendance.html`, export dialog) compared by script with the 0019 CSV heading: identical |
| 1 | Formula protection | Met | `op_csv_cell` (0016:96-99) on every cell; database suite confirms a title and a name starting with `=` |
| 1 | Permission, `aal2`, assignment | Met | 0019:210-212. Suite refuses Coordinator, Editor, Viewer, Approver without MFA and unassigned Approver |
| 1 | Audit | Met for completed exports | Officer, session, time, row count and outcome. Refused attempts are not recorded, because a refusal rolls back its transaction |
| 1 | 5,000-row limit | Built, **not tested** | 0019:221. No test creates more than 5,000 rows (T-2) |
| 2 | Late check-in choices and reason | Met | 5, 10, 15, 30, 60 are within the database range of 1-60. Reason 10-500 characters on both sides |
| 2 | Reopening a closed session | Met, one gap | Database suite confirms it. See finding A-5 |
| 2 | Kigali time | Met | "Open until 16:32". See finding A-4 |
| 3 | Roster authorization and audit | Met | `op_open_roster` (0019:165) needs check-in permission, `aal2` and session scope. First page of each load writes `pii.roster_viewed` |
| 3 | Full check-in answers | Met | `open_submission` needs `contact.view_pii` with `aal2` and scope, and writes `pii.submission_viewed`. Hidden for the other roles and erased rows |
| 4 | Identity labels | Met | See section 2 |
| 5 | ADMIN-006 contract | Met | Queue, review saved together, answers from the answered version, linked and erased locks, hidden search, 5,000-row single-form export |
| 6 | 55/55 checks | Reproduced | See section 4 |
| 7 | Workspace isolation | Met | See section 5 |

## 2. Identity labels

| Label | What the database recorded | Accurate? |
|---|---|---|
| Personal pass checked | Unexpired pass whose hash matched (0012) | Yes |
| Email code checked | Matching, unexpired email code (0012) | Yes |
| Recorded by an officer | Manual entry only. Neutral style, not "verified" | Yes |
| Self-reported | No check made. Distinct style | Yes |

The first two cannot occur in real use before Phase 5.4. The screen also says that no label proves physical presence.

## 3. Findings

File is `specimen/admin-c1-batch03/admin-004-attendance.html` for A items and `admin-006-submissions.html` for S items.

### Medium

| ID | Line | Requirement | Finding | Correction |
|---|---|---|---|---|
| A-1 | Roster table, 381-394 | No sideways scrolling at 1024 px | At 1024 the roster table is 42 px too wide and cuts off "Open full check-in" and "Correct / history". The sessions table is 37 px too wide at 1200. Carbon's 55 checks measure only the page, not this table | Use the card layout, or stack the last columns, until the table fits. Test inside the table at every width |
| A-2 | 229, 532, 1682, 1865 | Role visibility | A Viewer sees the check-in code state and code history. The database refuses this: `list_session_qr` needs `attendance.checkin`, which Viewers do not hold | Hide the code panel and code figure for Viewers |
| A-3 | 1030, 2405-2410 | Record count before export | The confirmation shows how many records will be exported, but no database function supplies that number without loading the roster, which records a personal-data view | Add the count to `list_event_sessions` in 0019, which is still local (T-1) |

### Low

| ID | Line | Finding | Correction |
|---|---|---|---|
| A-4 | 2215 | The specimen shows "Open until" as soon as late check-in is allowed. The database reports `extended` only after the normal closing time, and `open` or `closing_soon` before it | Show "Open until HH:MM" whenever the saved late time is later than the normal closing time |
| A-5 | 1645, 1817 | For a session closed early, the top button allows late check-in but the row menu does not | Offer it in both places, or in neither |
| A-6 | 2141 | On an open session, a too-short choice advises "use normal Reopen", which does not apply | Say only "Choose a longer duration" |
| A-7 | 436, 921 | Text says rules are fixed while "open or once anyone has attended". They are also fixed on a closed session | "Fixed once check-in has opened or anyone has attended" |
| A-8 | 160 | "Access across all events is reserved to Administrators" is wrong. Approvers and Viewers can also read all sessions | Reword for Coordinators and Editors only |
| A-9 | 220, 1676 | Excused and voided totals are shown before the roster is opened, and to Viewers. The database gives them only through the roster | Show them only after the roster loads |
| A-10 | 1801-1807 | Archive is permanent but happens on one click | Add a confirmation, as for revoking a code |
| A-11 | 2502; 2481 | A manual revocation shows a reason the database does not store. After a successful export, keyboard focus is lost | Show "Revoked" without a reason. Move focus to the success message |
| S-1 | 205, 853 | "Names masked in list" is wrong: names are shown, only emails are masked | "Emails masked in list" |
| S-2 | 263-268 | The form filter says 4 forms but lists 5, and a Coordinator sees forms outside their scope | Fill it from `list_submission_forms`, which is already scoped |
| S-3 | 1141 | Exporting a form with no matching rows announces a file with 0 submissions | Offer no file, as in ADMIN-004 |

### Database follow-ups (Claude Opus)

| ID | Item |
|---|---|
| T-1 | Supply the exportable record count (finding A-3) |
| T-2 | Test that 5,000 rows export and 5,001 are refused, for both exports |
| T-3 | An empty export is still recorded with 0 rows. With T-1 the screen will not request one |

## 4. Test and visual evidence

| Check | Result |
|---|---|
| `verify-batch03-pipe.mjs`, rerun with output sent to a temporary folder | 55/55, no console or page errors |
| Submitted `results.json` | 55 passed, 0 failed, 50 screenshots listed and present |
| `npm run db:verify:attendance` on a disposable local stack | 10/10 groups |
| Own browser probe | No console errors, no outside requests, nothing in browser storage or the address. Escape returns focus, arrow keys move between tabs, five dialogs fit 320 px |
| Reduced motion | No running animation, no hidden content |
| 50 screenshots | All viewed: 48 as reduced overview sheets and 2 at full size |

**Limits of the evidence**

- The 55 checks test the specimen's own simulated data. They do not prove server permissions; the database suite does.
- `admin-006-special-linked-1440.png` and `admin-006-special-erased-1440.png` stop above the detail panel, so they do not show the state they are named for. I opened both states directly: linked locks the review state only, and erased locks everything.
- This is not a WCAG certification. No screen reader or real phone was used.

## 5. Workspace isolation

- By modification time, everything Carbon changed is in `specimen/admin-c1-batch03/`, `docs/evidence/phase-5-3c1-batch03/` and its own report.
- No file under `src/`, `supabase/` or `scripts/` changed after 00:41, before the revision. That last change was mine.
- All migration checksums match.
- `Nice_at-main.zip` is unchanged since 7 December, still ignored by Git, and not referenced by the specimens.
- The work is uncommitted, so this rests on file times and checksums, not Git history.

## 6. Still blocked

Issuing and printing codes, public check-in, rotating codes and public forms wait for Phase 5.4. Confirmation emails wait for 5.4 and 5.6. Email replies and turning a proposal into a draft wait for 5.6. The specimens show all of these as not available.

## 7. Next step

Wait for Gilbert's approval. No production screen, migration or specimen was changed by this review.

## 8. Resolution of the 14 findings

Tests: **D** = `npm run db:verify:attendance` (real database), **L** = the live browser journey it starts, **B** = `scripts/batch-03-browser.mjs` (synthetic data), **C** = `scripts/batch-03-check.mjs`.

| ID | What was done | Evidence |
|---|---|---|
| **A-1** medium | The roster has four columns: participant, identity check, status with time, and one Actions menu. Sessions use the same pattern | B measures inside each table at all eight widths and confirms every action button is reachable; at 1024 it also opens the menu of an upper and a lower row and runs the action |
| **A-2** medium | Viewers get no code panel, figure or history, and their browser never asks for one. The database refuses reading, issuing and revoking codes, also with MFA, and the code table cannot be read directly | D, L (requests recorded), B |
| **A-3** medium | `list_event_sessions` returns `exportable_count`, only to officers who may export that session. It leaves out erased records and does not open the roster | D (exact at 5,000 and 5,001, empty for other roles), L ("2 records", then 2 rows in the file) |
| A-4 | "Open until HH:MM" appears as soon as late check-in passes the normal closing time | C, L |
| A-5 | The top buttons and the row menu use one shared list of actions | C, B |
| A-6 | On an open session: "Choose a longer duration." | C, B |
| A-7 | "Fixed once check-in has opened or anyone has attended", and the fields are locked in those cases | C, B |
| A-8 | The note is shown only to Coordinators and Editors, and says what they can see | B |
| A-9 | Excused and voided totals appear only after the roster loads. Viewers never get them | B |
| A-10 | Archiving needs a ticked statement and an "Archive permanently" button. It does nothing before that | B, L |
| A-11 | A revoked code shows a reason only when the database holds one. Focus moves to the success message | B |
| S-1 | "Emails masked in list" | B |
| S-2 | The filter comes from `list_submission_forms`, so names and counts match the officer's reach | C, D, B |
| S-3 | No file is created when nothing matches | C, B |

| Follow-up | Result |
|---|---|
| T-1 | Done, see A-3 |
| T-2 | Done for both exports: 5,000 rows are written and 5,001 refused (D) |
| T-3 | The screen does not request an empty attendance export |

**Refused attendance exports are now recorded.** The function answers with a reason instead of raising an error, so the audit entry is kept. It holds the officer, session, time and reason (`mfa`, `permission`, `scope` or `too_large`), and no participant details. Signed-out visitors, inactive officers and recovery mode still raise an error before anything is recorded.

**Two more defects found while testing, both fixed:** on phones, row menus opened partly off the left edge; on wider screens, the last row's menu was cut off by its table.

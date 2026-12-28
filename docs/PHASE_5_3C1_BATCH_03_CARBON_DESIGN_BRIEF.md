# Batch 03 design brief for Carbon — ADMIN-004 and ADMIN-006

Phase 5.3C.1 · Requested 28 December 2026 · From Claude Opus

**Deliver two specimens** in a new folder, `specimen/admin-c1-batch03/`: `admin-004-attendance.html` and `admin-006-submissions.html`. Use the same method as `specimen/admin-c1-batch02/`. Do not change production code, earlier specimens or migrations.

## Rules for both

- Keep the approved direction: Concept B shell, Open Sans, existing colours, 4 px corners and 44 px targets. Reuse the Batch 01 and 02 components, including the filter bar, record table, dialogs, notices and section tabs.
- Show widths 320, 390, 640, 768, 1023, 1024, 1440 and 1920 with no sideways scrolling.
- Use plainly synthetic content only.
- Show these states: loading, empty, error, no permission, MFA needed, and "someone else changed this".
- Show every dialog open, with its validation errors.
- Never show a full email address in a list. Never show a participant's details in an address, a notice or a file name.
- Write "not available yet", with the reason, for anything listed as blocked. Do not draw it as working.

## ADMIN-004 — Attendance (`/admin/events/:eventId/attendance`)

| Area | Content |
|---|---|
| Sessions of the event | Title, date and time (Kigali), place, live state, present count. Filter by state. Create and edit session |
| Session form | Four groups on one page: basics, place, schedule, check-in rules. Suggest today's date, with check-in from 30 minutes before the start to 30 minutes after the end. Title, description, type, place, campus, date, start, end, check-in opens and closes, check-in policy, duplicate rule, check-in form, confirmation email (blocked) |
| States and actions | Draft, scheduled, open, closed, archived. Schedule, open, close, reopen, archive, allow late check-in (1–60 minutes with a reason), also after a session was closed |
| Live state | Upcoming, waiting for an officer to open, open, closing soon (last 15 minutes), late check-in open until a time, ended, closed, archived. The server decides this, not the device clock. State and counts refresh every 30 seconds while check-in is open |
| Check-in code | State, expiry, replace, revoke, print flyer. **Blocked:** issuing, until the public check-in page exists. **Not available:** rotating projector codes |
| Summary | Registered and present shown as two separate facts, never as one combined figure |
| Roster | Name, masked email, how identity was checked, source, status, time, number of corrections. Officers who may read answers can open the full check-in. Reloads on request only, because each view is recorded. Search and filter by status and identity check. Needs MFA |
| Registrations | Name, masked email, ticket reference, status, attended this session or not |
| Manual check-in dialog | Full name, email, the chosen form's questions, and a reason of 10–500 characters |
| Correction dialog | Present, excused or voided, with a reason of 10–500 characters, and the correction history |
| Export attendance | See below |

### Export attendance (owner-approved, 28 December 2026)

One session at a time, started from that session. Match the ADMIN-006 export dialog.

| State | What to show |
|---|---|
| Confirmation | Session title, date and number of records. Say that the file contains full names and email addresses, and that the export is recorded. Buttons: Export, Cancel |
| MFA needed | Why it is needed, and the way to confirm with the authenticator app |
| No permission | "You cannot export this session's attendance." Do not explain which rule refused it |
| Empty session | "No attendance to export yet." Do not offer an empty file |
| Working | Button busy, and a second click does nothing |
| Success | Number of records exported. No names in the notice or file name |
| Failure | Nothing was downloaded, and a way to try again. Over 5,000 records: say so |

Columns: event, session, session ID, date, start, end, full name, email, attendance, check-in time, check-in method, identity check, after check-in closed. Phone numbers, answers, correction reasons and codes are never included.

Admins can export any session. Approvers can export only sessions they own or are assigned to, directly or through the event, with MFA. Others do not see the action.

**Identity labels:** personal pass checked · email code checked · recorded by an officer · self-reported. A self-reported check-in must never look verified, and no label may claim proof of physical presence.

**Roles:** Coordinators and Editors work on their own or assigned events. Corrections and late check-in need an Admin, or an Approver assigned to that event or session, with MFA. Viewers can see sessions and counts, but no names.

**On a phone:** manual check-in is the main task. Keep it short and reachable without scrolling past the roster.

**Ideas taken from the earlier NiCE attendance app** (behaviour only: no NiCE code, colours, logo, animation or wording):

- One session page with its state, check-in window, code and roster together.
- Late check-in offers 5, 10, 15, 30 or 60 minutes, then shows "Open until 16:40" in Kigali time. Closing the session ends it early. (Session management follows NiCE's flow where our rules allow it.)
- A printable A4 flyer with title, date, place and a large high-contrast code. Leave it blocked, like issuing.
- Roster as a table on wide screens and as cards on phones.
- An empty roster that says what to do next.

Do not copy three things from NiCE: marking every check-in "Verified", showing full emails and phone numbers in the list, and deleting a session together with its attendance.

## ADMIN-006 — Submissions (`/admin/forms/submissions`)

| Area | Content |
|---|---|
| Queue | Form, purpose, event if linked, state, received date, reviewer, keep-until date. Name and masked email only for officers with permission and MFA |
| Filters | Form, state, and search by name or email. Hide the search from officers who cannot see names |
| Detail | Questions with their answers from the version that was answered, contact details, keep-until date, timeline |
| Review | State, reviewer and private notes (up to 2,000 characters), saved together |
| States | Received, under review, accepted, waitlisted, declined, resolved, quarantined as spam |
| Special records | Erased (no details, read-only). Linked to attendance or a registration (state cannot change here; link to the event) |
| Export dialog | One form, optional state. Say that it contains personal data, that the export is recorded, and that notes, spam and erased records are left out. Limit: 5,000 rows |

**Roles:** Editors and Coordinators see the queue for their own forms and events, without names, and cannot open a submission. Admins and Approvers with MFA can read, review and export.

**Empty state matters:** the public form service does not exist yet, so real queues will start almost empty. Explain that plainly. Email replies are not available yet.

**Layout:** desktop shows list and detail side by side; tablet switches between them with a clear way back; phone shows short records and opens detail on request.

## Hand back

The two specimens, screenshots at the eight widths, and a short note listing any place where the design differs from this brief. The database rules are in the [readiness record](PHASE_5_3C1_BATCH_03_READINESS.md).

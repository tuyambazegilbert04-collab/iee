# Phase 5.3C.1 Batch 03 — Visual Design Specimens Report (`ADMIN-004` & `ADMIN-006`, Revision 2)

- **Date:** 28 December 2026
- **Visual design & specimen author:** Antigravity Carbon
- **Authoritative design & database contracts:**
  - [`docs/PHASE_5_3C1_BATCH_03_CARBON_DESIGN_BRIEF.md`](./PHASE_5_3C1_BATCH_03_CARBON_DESIGN_BRIEF.md) *(updated 28 December 2026)*
  - [`docs/PHASE_5_3C1_BATCH_03_READINESS.md`](./PHASE_5_3C1_BATCH_03_READINESS.md) *(updated 28 December 2026)*
  - [`supabase/migrations/20261228001900_attendance_and_submissions.sql`](../supabase/migrations/20261228001900_attendance_and_submissions.sql) *(read-only)*
- **Isolated specimen workspace:** [`specimen/admin-c1-batch03/`](../specimen/admin-c1-batch03/)
- **Verification result:** `[EXECUTED-CHECK]` **`55/55` headless Chromium checks passed (`exit code 0`, `0` console/page errors)** across all eight mandatory widths (`320`, `390`, `640`, `768`, `1023`, `1024`, `1440`, and `1920px` with `15px` desktop scrollbar gutters active), with `50` PNG evidence screenshots written to [`docs/evidence/phase-5-3c1-batch03/`](./evidence/phase-5-3c1-batch03/).
- **Gate status:** Presented for Claude Opus 5.6's technical/visual review and Gilbert Tuyambaze's owner approval. Production application implementation has not started.

---

## 1. Summary of Revision 2 Changes

All seven `ADMIN-004` contract revisions and the cross-screen plain-wording revision requested on 28 December 2026 were applied in place to the existing Batch 03 specimens:

1. **Per-session attendance CSV export (`ADMIN-004`, `export_session_attendance`):**
   - Added **Export attendance…** to the selected-session bar, Session Actions, and per-session row menus, visible **only** to Administrators and Approvers (hidden from Coordinators, Editors, and Viewers).
   - Implemented `#a-export-dialog` matching `ADMIN-006`'s dialog geometry across all **8 required states**:
     - *Confirmation*: Displays session title, Kigali date/time, and exportable record count (`5 records`, excluding erased rows); states that full names and email addresses are included and completed exports are recorded; lists the exact 13 columns (*Event, Session, Session ID, Session date, Starts, Ends, Full name, Email, Attendance, Checked in (Kigali time), Check-in method, Identity check, After check-in closed*) and excluded fields (*no phone numbers, form answers, correction reasons, or check-in codes*); buttons: **Export** and **Cancel**.
     - *Authenticator needed*: Explains why confirmation is required and provides **Confirm with your authenticator app**.
     - *No permission* (unassigned Approver): Displays `"You cannot export this session's attendance."` with **Close** only, without explaining which internal rule refused it.
     - *Empty session* (`0` records, e.g., `ses-2`): Displays `"No attendance to export yet."` and offers **no empty file download**.
     - *Working*: Marks the button `Exporting…` (`aria-busy="true"`) while ignoring repeated clicks.
     - *Success*: Displays exported record count (`5 attendance records exported.`) and a PII-free UTF-8 filename (`attendance-ses-1-2026-12-28.csv`) with zero participant names or emails in notices or filenames.
     - *Failure*: States `"Nothing was downloaded."` with **Try again** and **Cancel**.
     - *More than 5,000 records*: States `"Nothing was downloaded — more than 5,000 records."`
2. **Server-supplied live check-in state (`window_state`), session filter, 30s refresh & on-request roster reload (`ADMIN-004`):**
   - Represented all server-decided states (`Draft`, `Upcoming`, `Waiting for an officer to open`, `Open`, `Closing soon (last 15 minutes)`, `Open until HH:MM`, `Ended`, `Closed`, `Archived`), explicitly stating that the server clock in Kigali time (not the officer's device clock) decides the state.
   - Added **Filter sessions by live state** (`#a-sessions-state-filter`) with zero-match empty feedback and reset.
   - Documented automatic 30-second refresh of session state and summary counts while check-in is open, paired with an explicit **Reload roster** button (`#a-reload-roster-btn`) explaining that the roster reloads only on request because every roster view is recorded.
3. **Late check-in (`extend_session_window`) on open AND closed sessions (`ADMIN-004`):**
   - Replaced the free numeric input in `#a-late-dialog` with the approved **`5`, `10`, `15`, `30`, and `60` minute** choices while preserving the `10–500` character reason requirement.
   - Enabled late check-in on **closed** sessions (`ses-3`) as well as open sessions (`ses-1`), provided check-in has already started and the new end time is later than the normal closing time. Closing the session ends late check-in immediately.
   - Updated the post-extension display from `"+N min"` to **`"Open until HH:MM"`** in Kigali time (e.g., `Open until 16:32`).
   - Restricted normal **Reopen check-in** on closed sessions strictly to sessions whose normal closing time is still ahead (`ses-5`); after normal closing time has passed (`ses-3`), normal *Reopen* is omitted and **Allow late check-in…** is offered instead.
4. **Identity check wording (`ADMIN-004`):**
   - Replaced `"Checked by an officer"` with **`"Recorded by an officer"`** everywhere (roster badges, filter options, manual check-in dialog/notices, correction dialog, full check-in dialog, gallery, and this report), keeping neutral non-verified styling so officer-recorded and self-reported entries never appear system-verified.
5. **Full check-in from the roster (`ADMIN-004`, `#a-checkin-detail-dialog`):**
   - Added **Open full check-in** on non-erased roster rows for **Administrators and Approvers** who have confirmed with their authenticator app (hidden for Coordinators, Editors, Viewers, unconfirmed authenticator sessions, and erased rows).
   - `#a-checkin-detail-dialog` displays participant contact details and answers from the completed check-in form version with a prominent **"This view is recorded"** callout.
6. **Four-group session form & ±30-minute defaults (`ADMIN-004`, `#a-session-dialog`):**
   - Grouped all 14 session fields on one page under **1. Basics**, **2. Place**, **3. Schedule (Kigali time)**, and **4. Check-in rules**.
   - Creating a new session pre-fills **today's Kigali date** and suggests check-in opening **30 minutes before start** and closing **30 minutes after end**, updating automatically when date/start/end change prior to manual edits.
7. **Check-in codes without prefixes (`ADMIN-004`):**
   - Removed all visible code prefixes (such as `qr_9f3a`) from the code panel, code history, revoke dialog, and notices. Displays only **State**, **Created (Kigali)**, **Expires (Kigali)**, and **Revoke reason**, while keeping code issuance, printable A4 flyers, rotating projector codes, and confirmation emails disabled as **Not available yet**.
8. **Plain officer wording across BOTH `ADMIN-004` and `ADMIN-006`:**
   - Replaced internal permission names, assurance levels, SQL error constants, and RPC/audit identifiers (`aal1`, `aal2`, `TOTP`, `MFA`, `PII`, `window_state`, `contact.view_pii`, `exports.csv`, `forms.manage`, `SESSION_*`, `SUBMISSION_*`, `EXPORT_TOO_LARGE`, `40001`, function names, and audit keys) across both screens with plain officer phrasing (*"Confirm with your authenticator app"*, *"Authenticator confirmed"*, *"Completed exports are recorded in the activity log"*). Technical names remain only in `index.html` and this engineering report.

---

## 2. Deliverables Inventory

1. [`specimen/admin-c1-batch03/index.html`](../specimen/admin-c1-batch03/index.html) — Batch 03 deep-link gallery and migration `0019` capability matrix.
2. [`specimen/admin-c1-batch03/admin-004-attendance.html`](../specimen/admin-c1-batch03/admin-004-attendance.html) — Revised **ADMIN-004 Native Attendance Management**.
3. [`specimen/admin-c1-batch03/admin-006-submissions.html`](../specimen/admin-c1-batch03/admin-006-submissions.html) — Plain-wording **ADMIN-006 Form Submissions Management**.
4. [`specimen/admin-c1-batch03/batch03.css`](../specimen/admin-c1-batch03/batch03.css) — Scoped Batch 03 stylesheet extending `../admin-c1-batch01/batch01.css`.
5. [`specimen/admin-c1-batch03/batch03.js`](../specimen/admin-c1-batch03/batch03.js) — Shared Concept B shell, GSAP `3.15.1` + `Flip` controller, email masker, and query-parameter simulator.
6. [`specimen/admin-c1-batch03/verify-batch03-pipe.mjs`](../specimen/admin-c1-batch03/verify-batch03-pipe.mjs) — Expanded headless Chromium CDP verification & regression harness (`55` checks).
7. [`docs/evidence/phase-5-3c1-batch03/`](./evidence/phase-5-3c1-batch03/) — [`results.json`](./evidence/phase-5-3c1-batch03/results.json) and `50` updated PNG captures.

`[SOURCE-OBSERVED]` Zero files under `src/`, `supabase/`, `specimen/admin-c1-batch01/`, `specimen/admin-c1-batch02/`, `package.json`, or `.env` were modified, and `Nice_at-main.zip` was neither opened nor used.

---

## 3. Notes & Minor Presentation Choices Relative to the Brief

No requirement in the updated brief or migration `0019` was found contradictory or unworkable. Three presentation details are noted for review transparency:

1. **Four-group session form inside a dedicated wide dialog (`ADMIN-004`):** All four required groups (*Basics*, *Place*, *Schedule*, *Check-in rules*) are presented together on one scrollable modal page (`#a-session-dialog`) rather than permanently expanded above the roster, keeping **Manual check-in** reachable inside the initial `320x640` and `390x844` phone viewports (`btnBottom: 545px <= 640px`).
2. **Preset buttons paired with an accessible `<select>` for late check-in duration (`ADMIN-004`):** `#a-late-dialog` renders the five `5 / 10 / 15 / 30 / 60 min` choices both as one-tap `>= 44px` preset buttons and a synchronized `<select>` so touch and keyboard/screen-reader users can select durations effortlessly, with no free-number entry.
3. **Seeded prefix-free active code record for Revoke inspection (`ADMIN-004`):** While *Issue / replace code (not available yet)* and *Print A4 flyer (not available yet)* remain strictly disabled, `ses-1` includes one synthetic active code entry (showing only *State*, *Created*, and *Expires*, with zero code prefix) so `Revoke code` and its permanent transition to `No valid code` can be exercised interactively.

---

## 4. Executed Eight-Viewport & Regression Verification (`55/55 PASS`)

`[EXECUTED-CHECK]` Command executed under Node `v22.23.2` and headless Chromium (`chrome-headless-shell`, `--remote-debugging-pipe`, `15px` desktop scrollbar gutters active, zero external network calls):

```bash
/home/gilbert/.nvm/versions/node/v22.23.2/bin/node specimen/admin-c1-batch03/verify-batch03-pipe.mjs
```

- **Static Markup & Plain-Wording Audit (`3/3 PASS`):** Unique IDs, valid ARIA references, zero stray backticks, and zero forbidden technical tokens in static HTML across `index.html`, `admin-004-attendance.html`, and `admin-006-submissions.html`.
- **Eight-Viewport Responsive Sweep (`18/18 PASS`):** `320`, `390`, `640`, `768`, `1023`, `1024`, `1440`, and `1920px` across `ADMIN-004` and `ADMIN-006` (plus `1440px` & `320px` on `index.html`) — `overflow: 0`, `undersized: []` (`>= 44px` targets), `4` self-hosted `Open Sans` weights loaded, and `activeTweens: 0`.
- **Phone Door Check-In Reachability & Mobile Drawer Trap (`5/5 PASS`):** `Manual check-in` verified inside initial viewport at `320x640` and `390x844`; `390px` navigation drawer verified for modal role, `main.inert`, hidden `.concept-pill`, `Shift+Tab` focus wrap, and `Escape` focus restore.
- **`ADMIN-004` Revised Contract Regressions (`9/9 PASS`):**
  - `[Changes 2 & 4]` `32px / 300` display numerals, separate Present (`4`) vs Registered (`6`) figures, 30s server-clock refresh note, on-request `Reload roster`, masked list emails, and `"Recorded by an officer"` (zero `"Checked by an officer"`).
  - `[Change 5]` `Open full check-in` visible to `Admin` and `Approver` with authenticator confirmation only (hidden for `Coordinator`, `Editor`, `Viewer`, `aal1`, and erased rows), showing answers and `"This view is recorded"`.
  - `[Change 1]` `Export attendance` visible to `Admin` and `Approver` only, plus all 8 export dialog states (*Confirmation*, *Working* double-click lock, PII-free *Success*, *Authenticator needed*, rule-silent *No permission*, file-less *Empty session*, *Failure*, and *>5,000 records*).
  - `[Changes 2 & 7]` Live server states, session state filter + reset, zero `qr_` code prefixes anywhere, disabled code issuance/A4 flyer/projector rotation, and working active-code revocation.
  - `[Change 3]` `5/10/15/30/60` minute choices (no free number field), reopening past-close session `ses-3` as `"Open until 16:32"`, offering normal *Reopen* only on ahead-of-close session `ses-5`, and ending late check-in when closed.
  - `[Change 6]` 4 session form groups (*Basics*, *Place*, *Schedule*, *Check-in rules*), today's Kigali date (`2026-12-28`) with `-30m / +30m` suggested check-in window, dynamic update on time change, 5 validation rules, and disabled confirmation email.
  - Manual check-in and Correction dialogs validated with plain-language history and PII-free notices.
- **Rendered DOM Plain-Wording Gate (`10/10 PASS`):** Live Chromium scan of `document.body.innerText` across 10 populated, authenticator-needed, coordinator, conflict, denied, and empty URLs on both `ADMIN-004` and `ADMIN-006` confirmed `0` technical tokens.
- **`ADMIN-006` Regressions, Responsive Split/Switch & Reduced Motion (`10/10 PASS`):** `32px / 300` numerals, `0` inner horizontal table overflow at `1440px`, masked emails, atomic review, linked/erased guards, role/authenticator shielding, `5,000`-row single-form CSV export, `1024px` side-by-side layout, `768px`/`390px` list-detail switching, `prefers-reduced-motion: reduce`, and `0` console/page exceptions.

---

## 5. Still-Blocked Future-Phase Dependencies (`Not available yet`)

1. **Public participant check-in page & admission service (Phase 5.4):** Keeps QR code issuance/replacement, printable A4 check-in flyers, and public scan/OTP/pass check-in disabled.
2. **Encrypted projector rotation secret & key custody (Phase 5.4):** Keeps rotating projector codes unavailable.
3. **Public website form submission pages & ingestion service (Phase 5.4):** Explains why live `ADMIN-006` queues start nearly empty until Phase 5.4 launches.
4. **Approved confirmation templates, outbound email replies & draft promotion (Phase 5.4 / 5.6):** Keeps session confirmation emails, submission email replies, and proposal-to-draft conversion disabled.

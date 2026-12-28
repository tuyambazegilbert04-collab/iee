# Phase 5.3C.2 — Batch 02 final completion audit

27 December 2026 · Claude Opus · For Gilbert Tuyambaze · ADMIN-002, ADMIN-003, ADMIN-005

The auditor also wrote this implementation, so this is not an independent review. Every result below was run for this audit unless marked otherwise.

> **Update, later on 27 December 2026.** Gilbert authorized the four missing plan items, and they are now built and tested on the local database. Condition 2 below is closed; condition 1 remains and now covers migrations 0017 and 0018. **[Part 8](#part-8--completion-of-the-four-plan-gaps) is the current record.** Parts 1 to 7 are kept as the audit found them.

## Part 1 — Executive verdict

**CONDITIONAL GO — limited, documented non-blocking gaps**

All three modules store, reload, update, protect and publish real records on a local PostgreSQL/Supabase stack. Two conditions apply:

1. **The hosted project cannot run these screens yet.** Migration 0017 is not installed there, by your instruction. This audit proves the modules on the local database only.
2. **Three items in the approved plan are not built:** viewing revision history, direct addresses for single records, and campus and date filters for events. See Part 6.

## Part 2 — Deliverables matrix

Evidence codes: **A** acceptance proof through the application · **D** database suite · **L** live journey · **B** Batch 02 browser suite · **R** regression. Commands are in Part 4.

### ADMIN-002 — Public Website Content

| Requirement | Status | Evidence | Remaining gap |
|---|---|---|---|
| News, projects, research, communities, leadership, opportunities, resources | PASS | A, D | None |
| Create and save drafts; edit; retrieve after reload | PASS | A | None |
| Submit for review, approve, publish, return to draft, archive | PASS | D (every type), A, B | None |
| Reject content | PARTIAL | D, B: a reviewer can return a record to draft | No rejection reason is recorded |
| Create revisions | PASS | A, D: snapshots stored for news, projects, research, communities and events when approved, published, changed while public, or archived | Draft saves, leadership, opportunities and resources have audit entries only, by existing database design |
| Retrieve revision history; compare versions | FAIL | A: an Admin's request is refused (`42501`) | No staff read function or screen. Deferred in your Stage B brief |
| Publication time rules | PASS | D: officers cannot set the time; the database sets it | None |
| Role, MFA and assignment enforcement | PASS | D, L | None |
| Leadership, consent and charter rules | PASS | D, B | None |
| Public website shows published records | PASS | A, L | Off by default; see Part 5 |
| Loading, empty, error, restricted and unconfigured states | PASS | B (empty, error, denied); R (shared state component) | None |
| Choose images and portraits | BLOCKED | B: shown as unavailable | Needs the media library (ADMIN-009) |

### ADMIN-003 — Events

| Requirement | Status | Evidence | Remaining gap |
|---|---|---|---|
| Create, save, edit, retrieve, change status | PASS | A, D | None |
| List and month calendar | PASS | B | None |
| Filters | PARTIAL | B: search, state and timing | The plan also lists campus and date filters |
| Undated historical records | PASS | A: stored with no date and registration off | None |
| Africa/Kigali time | PASS | A: 14:30 entered, 12:30 UTC stored, 14:30 shown to visitors | None |
| Event-to-form link and its rules | PASS | D, L | None |
| Invalid dates, missing fields, bad links, unauthorized changes refused | PASS | D, B | None |
| Correct public event information | PASS | A, L | None |
| Direct address for one event (`/admin/events/:eventId`) | FAIL | Source: no such route | Records open from the list; the address and reload do not keep the selection |
| Attendance, QR check-in, rosters | Not claimed | — | ADMIN-004 |

### ADMIN-005 — Forms

| Requirement | Status | Evidence | Remaining gap |
|---|---|---|---|
| Ten question types | PASS | A: all ten stored and reloaded | None |
| Mandatory full name and email | PASS | D, B | None |
| Add, edit, remove and order questions; keyboard ordering | PASS | A | None |
| Conditions and their checks | PASS | A, D, B | None |
| Ten starter templates | PASS | A: each saved to the database | None |
| Participant preview with conditions | PASS | B | None |
| Privacy notice check | PASS | D | None |
| Save and retrieve drafts | PASS | A, D | None |
| Publish fixed versions; protect earlier ones | PASS | A: version 1 unchanged after version 2; even the database owner cannot rewrite it | Officers cannot open earlier versions |
| Form-to-event relationship | PASS | D, L | None |
| Search and state filter (Codex B02-UX-001) | PASS | B | None |
| Direct address for the builder (`/admin/forms/:formId/edit`) | FAIL | Source: no such route | Same as events |
| Participants answering forms online | Not claimed | The screen says so | Needs the submission service and ADMIN-006 |

## Part 3 — Database integration

**Target.** The project has no separate hosted development database. Its documents name only a disposable local stack and the hosted project, which Supabase labels PRODUCTION. All testing used the local stack: real PostgreSQL, sign-in, authenticator codes and API at `127.0.0.1:57521`. The hosted project was not contacted.

**Migrations.** All 17 were applied in order to an empty database. All 17 checksum entries match. Migration 0017 adds functions and one trigger; it changes no accepted table, policy or grant.

**Functions used:** `list_content_editor_state`, `save_content_record`, `list_staff_forms`, `save_form_draft`, `publish_form_version`, `set_form_status`. Visitors read only the `*_public_v` views.

**Nine-step proof** `[EXECUTED-CHECK]`, repeated for news, projects, research, communities, opportunities, resources, leadership terms, officers and events:

| Step | Result |
|---|---|
| 1–2. Create a uniquely named record and save it in the application | Pass |
| 3. Read it directly from PostgreSQL | Pass |
| 4–5. Reload the page; the record returns with its values | Pass |
| 6–7. Edit, save, reload; the new value is in the database and on screen | Pass |
| 8. Viewer and signed-out saves | Refused (`42501`); record unchanged |
| 9. Clean up | Named content and event records deleted; forms and versions erased with the stack |

Forms had their own proof: ten templates saved, ten question types stored, two versions published, and an unauthorized archive refused. Raw results: [proof.json](evidence/phase-5-3c2-batch02-audit/proof.json).

**Missing contracts:** staff reading of `content_revisions` and earlier form versions, media listing, homepage introduction saving, and public form submission.

## Part 4 — Local verification

| Command | Result |
|---|---|
| `npm run verify` (types, lint, build) | Pass |
| `ACCEPTANCE=1 npm run db:verify:institutional` | 10 of 10 groups, including A, D and L |
| `node scripts/batch-02-browser.mjs` | 11 of 11 groups at 320, 390, 640, 768, 1023, 1024, 1440 and 1920 px; no overflow or console errors |
| `node scripts/batch-02-check.mjs` | Pass |
| `node scripts/batch-01-browser.mjs`, `batch-01-check.mjs` | Pass (ADMIN-011, ADMIN-013) |
| `admin-001-browser`, `admin-001-focus-browser`, `admin-001-check` | Pass |
| Phase 2, 3 and 4 browser suites; Phase 2, 3, 4 and design-system checks | Pass |
| `db:verify:local` / `supabase` / `auth` / `staff` | 110 / 92 / 11 / 10 groups, all pass |
| `phase-5-3b-check` | **Fails.** It requires `supabase/` to match a commit from before Batch 01, which added migration 0016. The check is out of date |

The browser commands need `PLAYWRIGHT_MODULE` and, except the database one, `BRANCH_TEST_URL` pointing to `npm run dev`. `admin-001-check` needs `VITE_ADMIN_ENABLED=false`.

**Extra checks for this audit** (temporary scripts, not in the repository):

- **Firefox 132 and WebKit 18.2** (Safari's engine): all eight widths, plus news, event and form tasks at 390 and 1440 px. No overflow or errors.
- **Automated accessibility scan** (axe-core): no violations on the main views, one editor per screen and the form preview.
- **200% zoom equivalent:** no overflow. **Doubled text size:** one number box in the form builder runs past the right edge.

**Failed runs, for the record**

- Two browser suites timed out when three ran at once; both passed alone.
- Two database suites stopped because a recovery test tool was missing from `/tmp`; both passed after the project's installer restored it.
- Firefox failed twice: once from a fault in the test script and once from an unexplained click timeout. It then passed three times in a row.

**Screenshots**

- Real database: [news editor](evidence/phase-5-3c2-batch02-audit/admin-news-1440.png), [event editor](evidence/phase-5-3c2-batch02-audit/admin-event-1440.png), [form builder](evidence/phase-5-3c2-batch02-audit/admin-form-builder-1440.png).
- Sample data on a phone: [website](evidence/phase-5-3c2-batch02-audit/website-news-320.png), [calendar](evidence/phase-5-3c2-batch02-audit/events-calendar-320.png), [forms](evidence/phase-5-3c2-batch02-audit/forms-builder-320.png).
- "Skip to main content" appears mid-page only in full-page captures. In use it stays hidden until focused.

**Not tested** `[UNVERIFIED-ENV]`: a real screen reader, Safari on Apple devices, high-contrast mode and the hosted project.

## Part 5 — Public data delivery

**Yes, when switched on.** With `VITE_PUBLIC_CONTENT_ENABLED=true`, a signed-out visitor saw each record only after publication, and it disappeared after archiving. This was checked for every collection and events: [published news](evidence/phase-5-3c2-batch02-audit/public-news-1440.png), [published event](evidence/phase-5-3c2-batch02-audit/public-event-1440.png).

- **The switch is off by default,** so the current website still shows its built-in pages. The administration says this on screen.
- When on, built-in historical text and leadership placeholders remain beside published records.
- Sample specimen data is not in the production build.

## Part 6 — Outstanding issues

### Blocks live use, but not local acceptance

| Issue | Needed |
|---|---|
| Migration 0017 is not on the hosted project | Your approval to apply it, then a hosted check |
| Hosted project has no backups (B01-F8) | A backup plan before real records are stored |
| Public content switch is off | Your decision after the migration |

### Not blocking: approved plan items not built

| Issue | Smallest fix |
|---|---|
| Staff cannot view or compare revisions | One read-only database function and a history panel |
| No direct address for a single event or form | Two routes that open the selected record |
| No campus or date filter for events | Two more filter controls |
| No reason when content is returned to draft | A reason field stored in the audit log |

### Not blocking: smaller points

- "Feature this event" is stored but does not change the homepage.
- Site search does not find published records.
- One number box overflows at doubled text size.
- `phase-5-3b-check` needs an updated baseline.
- Codex noted long scrolling on phones before the working area.

### Deferred by your instructions

Public form submission and ADMIN-006, media selection, private links for unlisted forms, scheduled publishing, content blocks and event cancellation.

### Changes made just before the audit

Your Stage B message authorized fixes, and these were in place when the audit instruction arrived. No application code changed afterwards.

- Search and state filter for forms (Codex's finding).
- Focus is kept after "Reset filters" on all three screens.
- Template buttons now have matching spoken names, and the form preview has correct heading levels.
- The calendar and builder no longer overflow at doubled text size, apart from the box above.

During the audit only test scripts, evidence and documents were added.

## Part 7 — Final assurance

1. **Are all Batch 02 deliverables implemented?** Not all. The core workflows are. Revision viewing, direct record addresses, campus and date filters, and rejection reasons are not.
2. **Are all three modules genuinely database-connected?** Yes, proved on the local database. Not yet on the hosted project.
3. **Can users save, retrieve and update records successfully?** Yes, in every collection, events and forms.
4. **Are published content and events correctly served?** Yes, when the public switch is on. It is off by default.
5. **Are permissions and security restrictions enforced?** Yes, in the database, for the roles, MFA levels and assignments tested.
6. **Does it meet the approved visual and functional expectations?** Visually, it follows the approved specimens with plainer wording. Functionally, yes apart from the gaps in Part 6. Final visual acceptance is yours.
7. **Any reason not to proceed to Batch 03?** No technical fault found here prevents it. Three things should come first: your decision on the four plan gaps, Copilot's independent QA, and a commit, because all Batch 02 work exists only on this computer.

## Part 8 — Completion of the four plan gaps

**CONDITIONAL GO.** Every item in the approved Batch 02 plan that was not deferred now works on the local database. The remaining condition is live use: migrations 0017 and 0018 are not on the hosted project.

### What was added

| Gap | Now | Status |
|---|---|---|
| View and compare revisions | **History** button on every content record and event. Officers pick a stored version and compare it with the current record or another version | PASS |
| Direct addresses | `/admin/events/:eventId` and `/admin/forms/:formId/edit`. They survive a reload, follow Back and Forward, and warn before unsaved work is lost. An unknown address says so | PASS |
| Campus and date filters | Campus, "From date" and "To date" on the events list, combined with the existing filters | PASS |
| Reason for returning to draft | Admins and Approvers must give 5 to 500 characters. The author sees the reason on the draft, and it stays in History | PASS |

### Migration 0018

`20261227001800_content_history.sql` adds one index and three functions. It changes no accepted table, policy, grant or function, and 0017 is unchanged. Checksum: `supabase/content-history-0018.sha256`.

| Function | Rule |
|---|---|
| `list_content_history` | Works only for records the officer can already open. Returns only columns staff can already read, and no officer names |
| `return_content_to_draft` | Uses the same save rules as every other change, so role, MFA, assignment and stale-copy checks still apply |
| `op_note_content_return` | Internal. Refuses unless the record became a draft in the same transaction, so a reason cannot be forged |

Visitors and the service role can call none of them.

### Results `[EXECUTED-CHECK]`

| Check | Result |
|---|---|
| `npm run verify` | Pass |
| `ACCEPTANCE=1 npm run db:verify:institutional` | 11 of 11 groups, 18 migrations. Reasons, history and direct addresses were also proved through the application: [proof.json](evidence/phase-5-3c2-batch02-completion/proof.json) |
| `batch-02-browser` | 14 of 14 groups, eight widths |
| `batch-02-check`, `batch-01-check`, `batch-01-browser` | Pass |
| ADMIN-001 check, browser and focus suites | Pass |
| Phase 2, 3 and 4 browser suites and checks; design-system check | Pass |
| `db:verify:local` / `supabase` / `auth` / `staff` | 110 / 92 / 11 / 10 groups, all pass |
| Firefox 132, WebKit 18.2 | Pass at eight widths, plus history, return, address and filter tasks at 390 and 1440 px |
| Accessibility scan (axe-core), including the new dialogs | No violations |

`phase-5-3b-check` was not rerun: its baseline is still out of date (Part 4).

Screenshots: [event history, real database](evidence/phase-5-3c2-batch02-completion/admin-event-history-1440.png) · [version comparison](evidence/phase-5-3c2-batch02-completion/website-history-1440.png) · [comparison on a phone](evidence/phase-5-3c2-batch02-completion/website-history-320.png) · [event filters](evidence/phase-5-3c2-batch02-completion/events-events-1440.png).

### Faults found and fixed during this work

- After saving a new event or form, the officer was wrongly asked to discard unsaved changes.
- Pressing Back very quickly after opening another event could leave the wrong event on screen.
- The builder's number box no longer overflows at doubled text size (Part 6).
- The capacity field showed a character count although it is a number.
- The two event date filters now stay side by side.

One regression run failed because the two heaviest browser suites ran together and pages loaded too slowly. Both passed in full when run alone.

The staff suite could not start twice because a just-closed browser connection still held its port (57422). It passed once the port was free. The local test ports sit in the range Linux uses for temporary connections, so this can happen again.

The last two fixes, to the capacity field and the date filters, came after the acceptance run. The checks, both batch browser suites, the accessibility scan, Firefox and WebKit were rerun after them.

### Still open

- **Before live use:** apply 0017 and 0018 to the hosted project, arrange backups (B01-F8), and decide on the public content switch.
- **Reason rule:** the screens always require a reason from Admins and Approvers. An authorized officer calling the save function directly could still return a record without one; the audit log records the change.
- An editor who takes back their own submission is not asked for a reason.
- Opportunities, resources and leadership keep no versions, by existing database design. Their return reasons are kept.
- Earlier **form** versions are stored but cannot be opened. Restoring an old version stays deferred.
- Website records have no direct address; the plan asks for them only for events and forms.
- Small additions were made to three Batch 01 files so the new addresses work: `access.ts`, `AdminShell.tsx` and `AdminApp.tsx`. The Batch 01 suites pass.
- Copilot's independent QA has not started.

## Part 9 — Owner acceptance and closure

**BATCH 02: CLOSED — OWNER-ACCEPTED (LOCAL ACCEPTANCE).** Gilbert Tuyambaze, 28 December 2026.

### The four plan items

Gilbert's closure message first deferred these items as not implemented. They had already been built, so Gilbert then instructed that they be kept and marked as developed. They are not on the deferred list.

| ID | Item | Status | Evidence |
|---|---|---|---|
| B02-I1 | View and compare earlier versions of content | DEVELOPED | Part 8 |
| B02-I2 | Direct addresses for one event or form | DEVELOPED | Part 8 |
| B02-I3 | Campus and date filters for events | DEVELOPED | Part 8 |
| B02-I4 | Recorded reason when content returns to draft | DEVELOPED | Part 8 |

### Codex's independent verification

Codex wrote no report file, because its instructions were strictly read-only. This summary comes from Gilbert's closure message; the implementer has not seen Codex's own output.

- All three modules were verified against the local environment.
- Local database workflows, persistence, retrieval, publication and authorization passed.
- Batch 01 and ADMIN-001 regression checks passed.
- Browser checks passed at the eight tested widths.
- **Verdict: CONDITIONAL PASS**, naming the four items above as missing.
- No hosted Supabase project was contacted.

Codex reported the four items as missing, so its verification does **not** cover them. They have been tested only by the implementer (Part 8) and still need independent QA.

### Release limits that remain

- Migrations 0017 and 0018 are not on the hosted project.
- `VITE_PUBLIC_CONTENT_ENABLED` is off by default.
- Hosted database behaviour and deployment are unverified.
- Closure does not authorize hosted changes, commits, pushes or deployment.

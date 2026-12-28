# Phase 5.3C.1 — Batch 02 post-design technical review

27 December 2026 · Claude Opus 5.6 · For Carbon (corrections), Gilbert and Copilot

## Decision

**NOT FROZEN. Corrections are required before independent QA.**

| Screen | Result | Must fix |
|---|---|---|
| ADMIN-002 Website Content | **FAIL** | M1–M5, M9, M10, M11 |
| ADMIN-003 Events | **FAIL** | M1, M2, M4–M6, M11 |
| ADMIN-005 Forms | **FAIL** | M7, M8 |
| Gallery (`index.html`) | **PASS with one correction** | None; see S1 |

The design structure and most labels are accurate. The failures are mainly controls that a role should not have, information the database requires but the screens never ask for, and form rules the database would refuse. None needs a redesign.

**How this was checked** `[EXECUTED-CHECK]`: all files were read; 36 interactions were run in Chrome on the original files; 20 database checks were run on a disposable local stack with all sixteen migrations. Carbon's suite was rerun from a copy and passes 56 of 56; it does not test the points below. No specimen, application or migration file was changed. Evidence, scripts and file hashes: `docs/evidence/phase-5-3c1-batch02-technical/`. (Q…) refers to the database results there.

## The seven requested points

| # | Point | 002 | 003 | 005 |
|---|---|---|---|---|
| 1 | Unsupported page, SEO, revision and scheduling features | PASS (S2) | Not applicable | Not applicable |
| 2 | Database publication versus the public website | PASS | **FAIL** M6 | Not applicable |
| 3 | Cancellation; online link exposure | Not applicable | PASS (S4) | Not applicable |
| 4 | Draft access versus unavailable saving and publishing | Not applicable | Not applicable | PASS |
| 5 | Form creation versus submission management | Not applicable | PASS | PASS |
| 6 | Role and MFA boundaries | **FAIL** M1, M2 | **FAIL** M1, M2 | PASS |
| 7 | Unavailable features labelled and disabled | **FAIL** M5 | **FAIL** M5 | PASS |

**BLOCKED** items are correctly shown as unavailable and wait for backend work: pages and blocks, custom SEO, scheduling, revision history, homepage editing, media listing, cancelled events, and every form save, publish, close or archive.

## Must fix before the freeze

### M1 — Archive and New draft ignore the role (002, 003)

- **Where:** row menu `[data-dialog-open="c-archive-dialog"]` (`admin-002-content.html` lines 305, 375); `[data-dialog-open="e-archive-dialog"]` (`admin-003-events.html` line 324); `#c-new-draft-btn`; `#e-new-btn`.
- **Now:** a Viewer, an Editor, or an Admin without MFA can open the archive dialog from a content row, and "Confirm archive" is enabled. A Viewer can do the same for an event, and can start a new content draft. Only the editor's own Archive button is disabled.
- **Expected:** the same rule everywhere. Archive needs ADMIN or APPROVER with MFA. Viewers get no create action.

### M2 — "Save draft" on published records (002, 003)

- **Where:** `syncPermissions()` lines 943–957; `syncEventPermissions()` lines 935–949. ADMIN-003 opens in this state.
- **Now, with MFA:** a published record offers "Save draft" and "Publish…" again. The database has no separate draft of a published item: saving changes the published record at once (Q2).
- **Now, without MFA:** the fields and "Save draft" are enabled, and the notice says draft edits are permitted. The database changes nothing and gives no error (Q1).
- **Expected:** with MFA, label it "Save changes to published record" with a confirmation, and remove Publish. Without MFA, make approved, published and archived records read-only.

### M3 — Required content fields are missing (002)

- **Where:** `#c-editor-form`, which shows the same fields for every type.
- **Now:** a record built from this form would be refused (Q3–Q7).
- **Expected:** show the fields for the selected type:

| Type | Also required |
|---|---|
| News | Category |
| Projects | Technical domain; stage (concept, prototype, completed, deployed) |
| Research | Entry type (reading guide, standards brief, verified student publication) |
| Opportunities | Category; https link |
| Resources | Category; page anchor name |
| Communities | Tier; badge label |
| Leadership | Term; role title; responsibility summary (5–300 characters) |

- Two related corrections: the 120-character minimum applies only when the item has its own detail page (Q14), so add that choice. The consent box belongs only to projects and officer portraits, not to news.

### M4 — Required event fields are missing (003)

- **Where:** the event form and `#e-reg`.
- **Now:** there is no web address name, which is required (Q8). Choosing an internal form or an external link reveals no field for it, and the database refuses both choices without one (Q9, Q10).
- **Expected:** add the web address name; show an https link field for external registration and a form selector for internal. The selector can show its "not available yet" state.

### M5 — Media attribution looks saveable (002, 003)

- **Where:** `#c-med-alt`, `#c-med-credit`, `#c-med-licence`, "Keep attribution fields" (line 791); `#e-med-alt`, "Keep attribution" (line 816).
- **Now:** the fields and buttons are enabled for everyone, including Viewers.
- **Expected:** read-only sample text and Close only. These details belong to the media library, which staff cannot read or change (Q15).

### M6 — Event publishing omits the public website notice (003)

- **Where:** `#e-publish-dialog`.
- **Now:** it says only "Marks record Published in the database".
- **Expected:** the same notice as ADMIN-002: the public website still shows built-in content and will not change yet. Keep the online link warning, because the link becomes readable through the public data service either way.

### M7 — The form builder allows conditions the database refuses (005)

- **Where:** `#f-cond-op`, `#f-cond-val` and the input handler, lines 866–891.
- **Now:** "includes" can be used with a radio field, and the matching option is free text, so "Not an option" is accepted. Renaming an option leaves the old value in place.
- **Database:** both are invalid (Q16, Q17). For a checkbox group, "equals" is accepted but **never matches**, so the question would never appear (Q19). The preview wrongly shows it.
- **Expected:** choose the matching option from a list. Use "equals" for dropdown and radio, and "includes" for checkbox groups. Clear or flag the condition when its option changes.
- **Correction to my earlier review:** it said checkbox groups could use either operator. Use "includes" only.

### M8 — Starter templates do not load (005)

- **Where:** `[data-load-template]` handler, lines 946–954.
- **Now:** "Use template" changes only the titles. Choosing Newsletter still shows the project form, including bench instruments and voltage rating.
- **Expected:** each template loads the fields its card describes, starting with the two locked fields.

### M9 — Other content tabs open the wrong record (002)

- **Where:** `[data-activate-tab="c-tab-news"]` buttons inside `#c-panel-projects`, `#c-panel-communities` and `#c-panel-resources`.
- **Now:** "Open in editor" on the irrigation project shows the news article already in the editor.
- **Expected:** open the chosen record with its own fields (see M3).

### M10 — A community tier that does not exist (002)

- **Where:** `#c-panel-communities`, line 617: "Tier: Interest group".
- **Expected:** one of the four stored tiers: confirmed chapter, confirmed affinity group, global IEEE society, regional collaboration (Q11).

### M11 — Review steps and results are missing (002, 003)

- **Now:** an item in review offers only Publish, Save draft, Preview and Archive. No control approves it or sends it back, although "Approved" is a listed state. Confirming a publication, submitting for review and returning to draft leave the state badge unchanged and show no message.
- **Expected:** for ADMIN and APPROVER with MFA, add "Approve" and "Return to draft" to items in review. After each action, change the synthetic state and show a short result message. Include one "nothing was changed" example, because the database can refuse without an error.

## Should fix in the same pass

| ID | Screen | Location | Correction |
|---|---|---|---|
| S1 | Gallery, design report | "`is_public` read-back" | The unreadable form setting is `visibility_mode`. |
| S2 | 002 | `#c-homepage-dialog` | The setting is `homepage_hero_overrides`, not `homepage_hero`. |
| S3 | 002 | `#c-seo-url` | The address always starts with `/news/`, even for projects. |
| S4 | 003 | `#e-pub-link-warn` | Shown even when an in-person event has no link. Show it only when a link exists. |
| S5 | 003 | Error state, then Admin | The end time stays before the start time with no error shown. Restore it. |
| S6 | 002, 003 | Overview figures | They disagree with the sample rows. Events says 3 published and 2 drafts; its five dated rows are 2 published, 1 in review, 1 draft and 1 archived. |
| S7 | 002 | Leadership row | An Editor cannot see unpublished leadership records (Q13). Hide the row for that role. |
| S8 | 002 | Error state | Publish stays enabled while three errors block publication. |
| S9 | 002, 003 | Filters | No message appears when nothing matches. |
| S10 | 005 | Consent field | Always forced to Required. The database allows optional consent (Q20), and marketing consent should be optional. |
| S11 | 005 | "Verified email address"; "per verified email" | Submitting a form does not verify the email. Say "Email address". |
| S12 | 005 | Newsletter template | "Double-opt-in" does not exist yet. Remove it or mark it unavailable. |
| S13 | 005 | `#f-prop-max` | Accepts 9,000 without an error; the limit is 6,000 characters. |
| S14 | 005 | Templates as Viewer | A Viewer can load a template. Disable it. |

## What is already correct

- Scheduling, content blocks, homepage saving and event cancellation are disabled with reasons.
- Search and social previews are derived and read-only, and revision limits are explained.
- Upcoming, ongoing and completed are calculated labels, never saved states.
- All five form commit buttons are disabled with reasons, and no response counts or answers appear.
- Name and email are locked, chained conditions are refused, and the privacy notice is collected at publishing.
- Editors are read-only on published content. Coordinators have no website access, but can edit and submit their own events.
- Sample records are marked SYNTHETIC, and no attendance or roster data appears.

## To reach the freeze

1. Carbon corrects M1–M11, preferably with S1–S14, and adds checks for M1, M2, M7 and M8 to the verification script.
2. I rerun this review on the new files.
3. If it passes, I declare the specimens frozen, and Copilot begins. **Copilot should wait until then.**

Batch 03 and production implementation have not started.

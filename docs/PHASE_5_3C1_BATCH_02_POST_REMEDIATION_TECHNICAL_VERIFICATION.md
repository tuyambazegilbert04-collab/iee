# Phase 5.3C.1 — Batch 02 post-remediation technical verification

- **Date:** 27 December 2026
- **Reviewer:** Claude Opus 5.6 (engineering and database contract)
- **Reviewed:** Carbon's corrected ADMIN-002, ADMIN-003 and ADMIN-005 specimens, and [Carbon's remediation report](PHASE_5_3C1_BATCH_02_CARBON_REMEDIATION.md)
- **For:** Gilbert (decision) and Carbon (remaining corrections)
- **Conclusion:** **CONDITIONALLY READY — REMAINING ISSUES**

## Result

| Result | Count | Findings |
|---|---|---|
| PASS | 21 | M1, M4–M9, M11, S1–S6, S8–S14 |
| PARTIAL | 2 | M2, M3 |
| FAIL | 2 | M10, S7 |

The main workflows now match the database: review, publish, archive, MFA refusals, event registration, form conditions and all ten form templates. The problems left are in a few fields and sentences. None needs a redesign or a database change.

Two points about the evidence:

1. **Carbon's 68/68 is reproducible but does not prove M10.** I got the same 68 passes. One of those checks expects the wrong community value, so it passes because of the error.
2. **S7 was my mistake, not Carbon's.** My earlier review said Editors cannot see draft leadership records. That test ran on an empty table. With a real draft in place, every staff role can read it. Carbon implemented what I asked for, and it must now be undone.

## Corrections needed before a freeze

| # | Finding | Where | Correction |
|---|---|---|---|
| R1 | M10 | `admin-002-content.html:571`; `verify-batch02-pipe.mjs:526` | Change the option value `confirmed_chapter` to **`confirmed_sb_chapter`**, in the page and in the check. |
| R2 | S7 | `admin-002-content.html` lines 800, 854 and 1263 onwards | Show the draft leadership row to Editors as read-only. Remove "hidden from Editors" and "invisible to Editors". |
| R3 | M3 | `#c-type`, `#c-save-draft-btn` | An Admin without MFA can start a new leadership record and is told "Draft saved". The database refuses it. Disable the leadership option without MFA, and recheck permissions when the type changes. |
| R4 | M3 | Community editor | A chapter or affinity group can be published with no charter information. The database refuses it. Add "Charter verified" and "Charter reference", required to publish those two tiers. |
| R5 | M3 | Leadership editor | Officer records have no slug, summary, body or detail page, yet the slug and summary are mandatory here. Hide those fields for leadership. Limit the role title to 2–100 characters and the name to 2–140. |
| R6 | M3 | Community editor | Communities have no detail-page setting. Remove the checkbox for that type. |
| R7 | M3 | `#c-res-url` | Reading guides and standards briefs accept an `http://` link. The database requires `https://` whenever a link is given. |
| R8 | M2 | `#c-save-published-dialog`, publish and archive dialogs, success message | They promise a revision snapshot for every type. None is written for opportunities, resources or leadership. Say so for those types. |
| R9 | New | `#f-prop-options`, `#f-prop-label`, `#f-prop-min` | The form builder shows no error for duplicate options, an option or label over 120 characters, no options, an empty label or a negative minimum length. The database refuses all of them. A 51st option is dropped silently. Show an error for each. |
| R10 | New | `admin-005-forms.html` lines 705, 737 and 800 | The copy promises confirmation receipts, event reminders and "you may unsubscribe at any time". No email sender or unsubscribe action exists yet. Remove these or mark them not available yet. |

**One decision for Gilbert:** "Return to draft" on a published record takes effect immediately, with no confirmation. In the database this removes the item from public view, just as archiving does, and archiving asks first. I recommend the same confirmation here.

## All 25 findings

Test names in the evidence column are the line labels in [`post-remediation-results.txt`](evidence/phase-5-3c1-batch02-technical/post-remediation-results.txt). "Matrix" means its comparison of 150 role, MFA and state combinations.

### M1–M11

| ID | Expected | Verified behaviour | Database contract | Evidence | Result | Remaining |
|---|---|---|---|---|---|---|
| M1 | Only Admin or Approver with MFA can archive, from any entry point. Viewers cannot create. | The row menu, the editor button and a forced confirmation were all refused for Viewer, Editor, and Admin or Approver without MFA. Create is hidden and inert for Viewers. | `content.publish` needs Admin or Approver with `aal2` | `M1 …`, matrix | **PASS** | If the archive dialog is forced open by script, an Approver could confirm it on a leadership record. No visible control reaches this. |
| M2 | Published records are read-only without MFA. With MFA, saving is confirmed as a direct change. Refusals are shown. | All correct in both screens. The revision wording is wrong for three types. | Changes to published rows need `content.publish`; `audit_editorial_change` snapshots | `M2 …`, `revision wording …`, `revision snapshots written …` | **PARTIAL** | R8 |
| M3 | Each type has its required fields. The 120-character rule applies only with a detail page. Consent applies only to projects and officers. | Required fields are present and validated, and all 12 sample records are accepted by the database. The gaps are R3–R7. | Table constraints; `leadership.manage` with `aal2` | `M3 …`, `A new leadership item without MFA`, `sample rec-…` | **PARTIAL** | R3–R7 |
| M4 | A slug is required. External mode needs an `https://` link; internal mode needs a form. | Missing slug, empty or `http://` link, internal mode, missing venue or category, and wrong end time are all blocked. | `events` constraints | `M4 …`, `event external …`, `event internal …` | **PASS** | `HTTPS://` in capitals is accepted here and refused by the database, also for opportunities. Convert it to lowercase in production. |
| M5 | Media details are read-only. | No editable field; only Close remains. | Staff have no access to `media_assets` | `M5 …` | **PASS** | None |
| M6 | Event publishing states that the public site does not change yet. | The notice is in the dialog. | Public pages read static content | `M11 event …` (dialog text) | **PASS** | None |
| M7 | Conditions use only operators and values that the database accepts. The preview matches. | Dropdown and radio offer `equals`; checkbox offers `includes`. Values come from a list. The preview hides and shows correctly for all three. | `validate_form_schema_json` | `FORMEDIT condition …`, `SCHEMA …` | **PASS** | Typing one extra letter in the matching option deletes the condition at once, with a warning. Checking when the field loses focus would be kinder. |
| M8 | Every template loads its own fields. | All ten load, with no leftover fields. All ten were accepted by the real schema validator. | `validate_form_schema_json`; retention 30–3,650 days; notice 20–1,000 characters | `FORM templates`, `SCHEMA \| template …` | **PASS** | Copy only, see R10 |
| M9 | The chosen record opens. | All 12 records in all four tabs open with the right title, type and slug. | Not applicable | `M9 every tab …` | **PASS** | After a save, only the title, slug and summary are remembered in the specimen; a changed category or body reverts. |
| M10 | Only the four stored tiers. | "Interest group" is gone and the labels are right, but the chapter option stores a value that does not exist. | Enum `community_tier` | `tier option confirmed_chapter` → refused, `22P02`; control `confirmed_sb_chapter` → accepted | **FAIL** | R1 |
| M11 | Approve and Return to draft exist, states change and results are shown. | The full cycle works in both screens. The right record changes, the figures follow, and messages appear. | Permitted transitions for Admin and Approver with `aal2` | `M11 …`, matrix | **PASS** | See the decision above. |

### S1–S14

| ID | Expected | Verified behaviour | Contract or basis | Evidence | Result | Remaining |
|---|---|---|---|---|---|---|
| S1 | `visibility_mode` is named | No `is_public` left in any page | `forms.visibility_mode` | `TEXT …` | **PASS** | None |
| S2 | `homepage_hero_overrides` is named | The short name is gone | `validate_public_setting` | `TEXT …` | **PASS** | None |
| S3 | The address follows the type | Correct for all seven types | Site sections in `src/app/content.ts` | `M9 every tab …` | **PASS** | None |
| S4 | The link warning appears only with a link | Hidden without a link, shown with one | `online_url` is public once published | `M11 event …`, `S4 …` | **PASS** | None |
| S5 | The error state restores valid times | Start, end and other fields are restored | `ends_at > starts_at` | `S5 …` | **PASS** | An unsaved new item is restored with another record's slug, or venue and dates. Specimen only. |
| S6 | Figures match the rows | Content: 12 records, 3 in review or approved, 5 published, 1 archived. Events: 5. They follow changes. | Counted from the rows | `S6 …`, `M11 content …` | **PASS** | None |
| S7 | Original request: hide draft leadership from Editors | Hidden for Editors but shown to Viewers and Approvers. The database shows it to all of them. | Policy `staff_or_public_read` on `officer_profiles` and `leadership_terms` | `read unpublished leadership as …`, `S7 …` | **FAIL** | R2. The original finding was wrong. |
| S8 | Publish is disabled in the error state | Disabled | Not applicable | `S5 content …` | **PASS** | None |
| S9 | A message appears when nothing matches | The message and its reset work in both screens | Not applicable | `S9 …` | **PASS** | None |
| S10 | Consent may be optional | Both choices work and are valid | `validate_form_schema_json` | `FORMEDIT … consent` | **PASS** | None |
| S11 | "Email address", not "verified" | No such wording left in the pages | Submitting does not verify an email | `TEXT …` | **PASS** | Line 45 of the visual specimens document still says "Verified email address". |
| S12 | Double opt-in is not claimed | Only mentioned as not available yet | No opt-in service exists | `TEXT …` | **PASS** | See R10 for "unsubscribe" |
| S13 | More than 6,000 characters is refused | 9,000 is flagged and not stored; 6,000 is accepted | `maxLength ≤ 6000` | `FORMEDIT maximum …` | **PASS** | A negative minimum is not flagged, see R9 |
| S14 | Viewers cannot load templates | All 15 template buttons are disabled, and forcing one changes nothing | Viewers are read-only | `S14 viewer` | **PASS** | None |

## Do the screen restrictions match the server?

- **Roles and MFA:** no action reachable on screen is one the database refuses, for existing news, event and leadership records. The one exception is creating a new leadership record without MFA (R3).
- **Stricter than the database, which is safe:** Editors and Coordinators may withdraw their own submission from review, but no button offers it. A project draft can be saved without team consent; only publishing requires it. Officers need consent only when a portrait is attached. The specimen demands consent for both even in a draft, so the wording should not call this a database rule.
- **Visibility for production:** Editors and Coordinators see only drafts they created or were assigned. Viewers and Approvers see all drafts.
- The specimen's checks are guidance only. The database remains the control.

## Unavailable features

These are disabled or read-only, with an explanation where one is needed:

- **Content:** scheduled publishing, page blocks, homepage saving and media details
- **Events:** cancellation, the internal form picker and media details
- **Forms:** save draft, save settings, publish version, close responses and archive

Revision listing and restore are described as not available. The only misleading claims are those in R8 and R10.

**For production, not a specimen fault:** the builder uses its own field names and types. They must be mapped to the database's `full_name`, `email`, `SHORT_TEXT`, `SELECT` and so on. I applied that mapping in the test.

## How this was tested

- `[EXECUTED-CHECK]` 100 browser scenarios on the unmodified specimen files, all completed.
- `[EXECUTED-CHECK]` The specimen's own values, templates and role combinations were run against a temporary local PostgreSQL database built from all 16 repository migrations. Everything was rolled back and the database removed.
- `[EXECUTED-CHECK]` Carbon's suite was rerun with its output sent elsewhere: 68/68.
- Not tested: the hosted database, which was not contacted, and visual quality, which is Gilbert's approval.
- `src/`, `supabase/`, the Batch 01 specimens and Carbon's files were not changed. Nothing was committed, pushed or deployed.

The assignment places the four earlier evidence files in `evidence/phase-5-3c1-batch02/`. They are in [`evidence/phase-5-3c1-batch02-technical/`](evidence/phase-5-3c1-batch02-technical/), along with the new ones:

| File | Content |
|---|---|
| `post-remediation-check.mjs` | Repeatable browser and database check |
| `post-remediation-database-probe.sql` | The generated database statements |
| `post-remediation-results.txt` | Full results |
| `post-remediation-reviewed-hashes.txt` | Exact versions reviewed |

To repeat it, start a local Supabase stack from the repository migrations, then run:

`PLAYWRIGHT=<playwright/index.mjs> DB_CONTAINER=<local database container> node post-remediation-check.mjs`

## Conclusion

**CONDITIONALLY READY — REMAINING ISSUES**

The specimens are sound enough for Gilbert to review the design now. R1–R10 should be corrected and rechecked before any freeze. This report does not freeze Batch 02 or authorize production implementation. Batch 03 has not started.

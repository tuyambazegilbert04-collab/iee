# Phase 5.3C.2 — Batch 02 implementation (ADMIN-002, ADMIN-003, ADMIN-005)

27 December 2026 · Claude Opus · **CLOSED — OWNER-ACCEPTED (LOCAL ACCEPTANCE), 28 December 2026.** Current results, closure and remaining limits: [final completion audit, Parts 8 and 9](PHASE_5_3C2_BATCH_02_FINAL_COMPLETION_AUDIT.md#part-9--owner-acceptance-and-closure). The test results below are from Stage A.

Nothing is committed, pushed or deployed. Migrations 0017 and 0018 are **not** on the hosted database, so these screens cannot work against the live project yet.

## What works

| Screen | Address | Working functions |
|---|---|---|
| ADMIN-002 Public Website | `/admin/website` | News, projects, research, communities, leadership terms and profiles, opportunities and resources: list, filter, create, edit, preview, submit, approve, publish, return to draft, archive |
| ADMIN-003 Events | `/admin/events` | Events list, month calendar, undated history, the same publication steps, venue and joining-link rules, link to a published registration form |
| ADMIN-005 Forms | `/admin/forms` | Ten templates, question builder with conditions, participant preview, settings, fixed published versions with a privacy notice, close, reopen, archive |
| Public website | `/news`, `/events` and the other content pages | Published records and detail pages, only when `VITE_PUBLIC_CONTENT_ENABLED=true`. If the database does not answer, the built-in content stays |

## How to test

**Requirements:** Node 22.23.2 (`nvm use`). The second option also needs Docker running.

### Quick: sample data, no sign-in

1. Run `npm run dev`.
2. Open `/__dev/admin/website`, `/__dev/admin/events` or `/__dev/admin/forms` at the address it prints.
3. Open **Development controls** at the top to change role, MFA level and the loading, empty and error states.

Changes stay in memory and disappear on reload.

### Full: real sign-in, MFA and database on this computer

1. Run `HOLD_FOR_REVIEW=1 npm run db:verify:institutional`. It tests the backend first, then builds the site; allow about a minute.
2. Open `http://127.0.0.1:5188/admin` and sign in with one of the synthetic accounts printed in the terminal. Press Enter there for current MFA codes.
3. Published records appear on the public pages at `http://127.0.0.1:5188`.
4. Press Ctrl+C to stop. This erases the local database.

### Suggested focus for the audit

- Widths 320, 390, 640, 768, 1023, 1024, 1440 and 1920.
- Form builder on a phone: reordering, conditions and the action menus.
- Page length on phones: actions and counts come before the working area.
- Keyboard use, dialog focus, error messages, and the unsaved-changes warning.
- Editor, coordinator and viewer roles, with and without MFA.

## Backend

Migration `20261227001700_institutional_management.sql` adds functions and one trigger. It changes no accepted table, policy, grant or function. Checksum: `supabase/institutional-management-0017.sha256`.

| Function | Purpose |
|---|---|
| `list_content_editor_state` | Which records the officer can edit, and their revision |
| `save_content_record` | Saves any content or event record as the signed-in officer, so existing row policies decide |
| `op_open_content_write` | Locks the record and refuses stale or unauthorized saves |
| `enforce_event_rules` (trigger) | A public event may link only to a published registration form |
| `list_staff_forms`, `save_form_draft` | Lists forms and saves drafts |
| `publish_form_version`, `set_form_status` | Publishes fixed versions; closes, reopens or archives |
| `op_open_form_write` | Internal form lock; no client can call it |

Migration `20261227001800_content_history.sql` adds stored-version reading and return reasons: `list_content_history`, `return_content_to_draft`, `op_note_content_return` and one index. Rules and results: [completion audit, Part 8](PHASE_5_3C2_BATCH_02_FINAL_COMPLETION_AUDIT.md#part-8--completion-of-the-four-plan-gaps).

- Role, MFA, assignment and recovery isolation are checked in the database. Visitors and the service role cannot call any of these functions.
- Publishing needs an Admin or Approver with MFA. Only an Admin with MFA changes leadership.
- **Rollback:** for 0018, drop its three functions and index; recorded reasons stay in the audit log. For 0017, drop the trigger, then the functions. No stored data is altered.

## Test results `[EXECUTED-CHECK]`

All on 27 December 2026, on this computer.

| Check | Result |
|---|---|
| Typecheck, lint, build (`npm run verify`) | Pass |
| Batch 02 logic and bundle check | Pass |
| Batch 02 browser suite, eight widths | 10 of 10 groups, no console errors |
| Batch 02 database and live browser journey | 8 of 8 groups |
| Batch 01 check and browser suite | Pass |
| ADMIN-001 check, browser and focus suites | Pass |
| Public site: Phase 2, 3 and 4 browser suites; Phase 2, 3, 4 and design-system checks | Pass |
| Database regression with 0017 applied | Native 110, Supabase 92, Auth 11, staff operations 10 groups: all pass |
| `phase-5-3b-check` | **Fails.** It requires `supabase/` to match a commit from before Batch 01, and migration 0016 was committed after that. Batch 02 changes no tracked file there |

- `admin-001-check` passes only with `VITE_ADMIN_ENABLED=false`, because it checks the public build and the local `.env` turns administration on.
- That check also found a real fault, now fixed: an admin screen read a build setting directly. The setting is now passed in from the entry file.
- First runs of several suites failed because the browser and Docker suites ran together, and because the pinned recovery test tool was missing from `/tmp`. They passed when run separately with the tool reinstalled.

## Limits

**Not available yet**

- Participants cannot answer forms online: there is no public form page or submission service.
- Choosing photographs, restoring old versions, opening earlier form versions and creating private links for unlisted forms.
- Deferred by the brief: scheduled publishing, structured content blocks, event cancellation, media administration and submissions (ADMIN-006).

**Behaviour to know**

- "Feature this event" is stored but does not change the homepage.
- With public content on, built-in historical text and leadership placeholders stay beside published records.
- Site search does not find published records.

**Not tested** `[UNVERIFIED-ENV]`: the hosted project, screen readers, Safari and Firefox.

## Before going live

1. Codex's audit and the resulting fixes (Stage B).
2. Gilbert's approval to apply migrations 0017 and 0018 to the hosted database.
3. A backup plan for the hosted project (B01-F8) before real records are stored.
4. Gilbert's decision to turn on `VITE_PUBLIC_CONTENT_ENABLED`.
5. Separate approval to commit, push and deploy.

## Codex findings and remediation

[Codex's audit](PHASE_5_3C2_BATCH_02_CODEX_RESPONSIVE_USABILITY_AUDIT.md): conditional pass, 8/10, one finding.

| Finding | Decision | Fix | Retest |
|---|---|---|---|
| B02-UX-001: forms cannot be searched or filtered (low) | Accepted | Title and web-address search, state filter, result count, reset and empty state. One shared component now serves all three lists | New browser group passes at desktop and 320 px |
| Observation: long scrolling on phones | Not a finding; recorded | None | — |

Codex could not run the real database or other browsers. Both were covered in the final completion audit.

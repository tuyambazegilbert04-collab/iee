# Phase 5.3C.1 — Batch 02 technical review for the design specimens

27 December 2026 · Claude Opus 5.6, technical collaborator · For Carbon (design lead), Gilbert and Copilot

Scope: ADMIN-002 Website Content, ADMIN-003 Events, ADMIN-005 Forms. This is advice only. No specimen, application, migration or Batch 01 file was changed.

**Main finding:** content and events can largely be saved with the current database. **Forms cannot be created, edited or published by any role**, and several items in the brief have no storage: pages, content blocks, SEO fields, scheduled publishing and cancelled events.

Evidence `[EXECUTED-CHECK]`: 34 permission checks and 9 form-schema checks on a disposable local database with all sixteen migrations. Script and results: `docs/evidence/phase-5-3c1-batch02-technical/`. Numbers such as (P18) refer to those results. Other statements are `[SOURCE-OBSERVED]` in the migrations.

## 1. How to show unsupported features

The brief asks for them, so design them, but do not present them as working.

- Give each feature one of two marks in the **review notes around the specimen**, not inside the interface: **Supported** or **Needs backend**.
- Inside the interface, use the Batch 01 pattern: a disabled control with a short reason.
- Mark every sample record SYNTHETIC. Do not use real names, events or figures.

## 2. Rules shared by all three screens

| Topic | What the database does | Design consequence |
|---|---|---|
| States | Content and events: draft, in review, approved, published, archived. Forms: draft, published, closed, archived. | Include **in review** and **approved** for content and events. The brief omits both. |
| Publishing | Only ADMIN and APPROVER with MFA (P2, P3, P6). | Editors get "Submit for review". Without MFA, show "Verify now", as in Batch 01. |
| Live content | Editors cannot change approved, published or archived items. The database changes nothing and returns no error (P7). | Show these read-only to editors, with the reason. |
| Self-approval | One person may write and publish the same item (P8). | Do not promise a second reviewer. |
| Scheduling | A future publication time is refused (P4). Nothing publishes automatically. | "Scheduled" **needs backend**. "Approved" is the nearest supported state. |
| Deleting | No role can delete (P11). | Offer Archive, never Delete. An archived item can return to draft (P30). |
| Who and when | Editors' names, last-edited times and revision numbers are not readable for content or events (P13–P15). | "Last edited by" and conflict warnings **need backend**. Today a second save silently replaces the first. |
| Images | Staff cannot list the media library (P17); uploading belongs to ADMIN-009. | The image picker **needs backend**. Show alternative text, credit, source and licence note, plus an empty library state. |
| Public website | The public pages use content built into the code and do not read the database. | Never say "Live on the website now". Use "Published in the database" until the site is connected. |

**Roles**

| Role | Content | Events | Forms |
|---|---|---|---|
| ADMIN, APPROVER | Edit all; publish with MFA | Edit all; publish with MFA | Permission exists; saving **needs backend** |
| EDITOR | Own items | Own and assigned | Own and assigned; same limit |
| COORDINATOR | None (P10); hub hidden | Own and assigned (P9, P32) | Own and assigned; same limit |
| VIEWER | Read only | Read only (P31, P33) | Read only |

Leadership and officer portraits are ADMIN only, with MFA.

## 3. ADMIN-002 — Website Content

**There is no "page" record.** The database stores content types: news, projects, research, opportunities, resources, technical communities and leadership, plus four public settings (identity, contact, homepage hero, campus locations). Organize the workspace by content type, with "Homepage" as a separate entry. Gallery albums use event permissions and stay in the Events hub, outside this batch.

| Requested | Status | Guidance |
|---|---|---|
| Overview, create, edit, archive | Supported | Use tabs or a list per content type. |
| Page creation; structured blocks | Needs backend | No table or block format exists. Show an example only if marked. |
| Rich text | Partly | Body text is stored as Markdown. Limit the toolbar to headings, bold, italic, links, lists and quotes. No colours, fonts or embeds. A safe public renderer does not exist yet. |
| Homepage hero | Needs backend | The format is defined (title, subtitle, description, eyebrow, button label and link, image), but no staff function saves it (P24). |
| Preview | Supported | Draw it from the unsaved form, labelled "Preview — not published". |
| Revision history | Needs backend | Copies are kept only when an item is approved, published or archived, and staff cannot read them (P16). Draft saves are not kept. Opportunities, resources and leadership have none. There is no restore. |
| SEO and social preview | Needs backend | No fields exist. Show a read-only preview derived from the title, summary and cover image. |

**Validation to show**

- News: title 5–180 characters; excerpt 15–450.
- Technical communities: summary 15–500 characters.
- A detail page needs at least 120 characters of body text (news, events, projects, research).
- Web address name: lowercase letters, numbers and single hyphens; must be unique within its type.
- A project cannot be published without confirmed team consent.
- A chapter or affinity group cannot be published without a verified charter and its reference.
- A leadership portrait cannot be published without recorded consent.
- Student publications must link to IEEE Xplore or doi.org.
- Staff cannot read back saved consent states (P25, P26), so a "Consent" column **needs backend**.

## 4. ADMIN-003 — Events

| Requested | Status | Guidance |
|---|---|---|
| List, calendar, create, edit | Supported | Undated archive events cannot appear on a calendar. Give them a separate list. |
| Upcoming, ongoing, completed | Supported as labels | Work them out from the start and end times. They are **not** saved states and must not be selectable. Show them beside the publication state. |
| Cancelled | Needs backend | There is no such state (P12). Archiving is not cancelling. |
| Visibility | Not stored | Visibility follows the publication state. Do not add a separate switch. |
| Categories | Supported | Free text with no managed list; suggest values without claiming they are official. |
| Featured | Supported | A yes/no choice. No limit is enforced, so do not state one. |
| Event image | Needs backend | See the image picker above. |

**Validation and wording**

- Title 4–180 characters; summary 15–500; venue required, even for online events; end after start. Times are Africa/Kigali.
- Format is in person, online or hybrid. **An online joining link becomes public as soon as the event is published (P28).** Warn beside the field and in the publishing confirmation.
- Registration choices are none, internal form or external link. Show them as settings only. Internal forms depend on ADMIN-005, and undated events must use none.
- Registrations cannot be read by staff (P34). Show no totals, attendance or rosters. Sessions and check-in belong to ADMIN-004.

## 5. ADMIN-005 — Forms

Staff can read form drafts (P20). They cannot create, save, publish, close or archive one (P18, P19), read published versions (P21) or see the visibility setting (P22). **Every saving action on this screen needs backend.** The format below is fixed, so the builder can still be designed accurately.

- **Field types:** short text, long text, email, phone, number, dropdown, radio, checkbox group, date, consent. A single "I agree" box is **consent**; checkbox always has options. There is no file upload.
- **Fixed fields:** full name and email are always present, visible and required, with no conditions. Show them locked. Phone is optional by default.
- **Limits:** 2–40 fields, 12 sections, 50 options per field. Labels are 1–120 characters; long answers up to 6,000.
- **Checks per field:** minimum and maximum length or value only. No custom patterns.
- **Conditions:** one per field, "equals" or "includes", depending on a dropdown, radio or checkbox group. The controlling field cannot have a condition itself, so chains are refused. Hide invalid choices.
- **Help text:** accepted but not checked by the database. Treat it as a proposal.
- **Ordering:** provide Move up and Move down as well as dragging.
- **Settings:** opening and closing times, maximum submissions, one response per email or several, retention of 30–3,650 days (default 730), public or unlisted link.
- **Privacy notice:** 20–1,000 characters, required, and saved only with a published version. A draft has nowhere to keep it, so ask for it in the publishing step.
- **Versions:** publishing creates a fixed version. Editing afterwards changes only the draft, so show "Published v2 · draft has changes".
- **Templates:** no storage exists. Starter templates can be built into the app for the ten form purposes: contact, event registration, session attendance, membership interest, volunteering, project submission, research contribution, event feedback, newsletter and general.
- **Submissions:** link to ADMIN-006 as "not available yet". Show no response counts or answers.

## 6. Advice for building the specimens

- Link the Batch 01 stylesheet and the shared Concept B and motion files; do not copy or edit them. Put additions in `batch02.css` and `batch02.js`.
- Reuse existing patterns: tabs, data table with mobile records, detail drawer, dialogs, action menu, form rows, error summary and access states.
- Genuinely new patterns are the calendar, text editor toolbar, field builder and preview frame. Keep them within the existing colours, type, spacing and corner sizes.
- On mobile the calendar should become a dated list, and the form builder should show one task at a time.
- Known Batch 01 traps: hidden text in table headers widened the page at 1024px, and unwrapped status labels overflowed at 320px.
- Provide direct links for each state, such as `?role=editor&state=empty`, so Copilot can reproduce it.

## 7. Backend work this design will need

For planning only; nothing is authorized. All of it can be additive, from migration 0017.

| Priority | Work |
|---|---|
| Required for forms | Create, save draft with a revision check, publish version, close, archive; read published versions |
| Required for images | Read-only media list for staff |
| Required for safe editing | Last-edited details and a revision check for content and events |
| Required for the promised result | Connect the public website to published content, with a safe Markdown renderer |
| If Gilbert approves the feature | Scheduled publishing, cancelled events, SEO fields, revision history and restore, homepage editing, pages and blocks |

## 8. Decisions for Gilbert

Carbon can start without these, using the recommendations.

1. **Pages and blocks:** manage the existing content types now, or build a page builder? *Recommended: existing content types.*
2. **Scheduled publishing:** add it, or use "Approved" and publish by hand? *Recommended: publish by hand first.*
3. **Cancelled events:** add a cancelled state with a public reason? *Recommended: yes; attendees need to see it.*
4. **SEO:** custom fields, or derived from title, summary and image? *Recommended: derived.*

## 9. Status

Technical review complete. Carbon has not started: `specimen/admin-c1-batch02/` did not exist on 27 December 2026. The specimens are **not frozen**, so Copilot's review should wait. I will check the finished specimens against this document before the freeze.

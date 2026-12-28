# Phase 5.3C — Master Administration Screen Plan

Date: December 10, 2026. **PLAN ONLY — owner review required. No ADMIN-002–013 screen implementation is authorized by this document.** Copilot is strictly read-only independent QA.

## Authority, inventory and sequencing

Gilbert accepted/closed B1–B6 and ADM-B01–B10 for local development, including eight responsive viewports and the Concept B/GSAP foundation. This is not final production-screen visual acceptance. Reuse [the accepted component plan](PHASE_5_3B_ADMIN_COMPONENT_IMPLEMENTATION_PLAN.md), [independent QA](PHASE_5_3B_INDEPENDENT_VERIFICATION.md), [approved motion system](PHASE_5_3_MASTER_ADMINISTRATION_MOTION_SYSTEM_V1.md), [master engineering specification](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md), [database/security architecture](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md), [acceptance plan](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md) and [database handover](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md).

Screen identifiers/names below follow the established register in [the original visual-specimen record §3](PHASE_5_ADMIN_VISUAL_SPECIMEN.md). That earlier thirteen-screen composition was not approved as production design; it supplies identifiers and requirements only. Concept B is the binding visual direction. ADMIN-001 Overview already supplies the approved direction; it is not one of these twelve implementation assignments. Proposed nested routes below preserve the existing seven hubs, not new hubs or an already implemented route map.

| Proposed stage | Scope | Gate and relationship to approved master phases |
|---|---|---|
| **5.3C.1 — Screen specifications and visual design** | Per-screen information/permission contracts, responsive annotated compositions and every state/overlay; synthetic, explicitly labelled content only. | Fits the existing 5.3 visual gate. Independent technical/read-only visual review, then Gilbert approves each screen/group before code. No new palette, typography family or alternate design exploration. |
| **5.3C.2 — Screen implementation** | Controlled frontend increments using accepted components and screen designs; verified data adapters only when their backend gate is satisfied. | Requires explicit owner authorization after C.1. It does not silently move live Auth/forms/attendance out of 5.4, media/provider lifecycle out of 5.5, or CCC/automation/full seven-hub integration out of 5.6. Unconfigured/synthetic adapters are honest intermediate development states, not completed functional acceptance. |
| **5.3C.3 — Independent acceptance** | Per-screen functional/security/accessibility/visual evidence and complete integration regression matrix. | Read-only QA plus Gilbert's final screen visual acceptance. Local frontend acceptance is distinct from 5.7 adversarial/privacy/provider and production release authorization. No automatic push, migration or deployment permission. |

These subdivisions are proposed planning granularity inside the approved architecture; they do not replace 5.4–5.7 or authorize service activation. Preserve all 45 tables, fifteen migrations, six manifests and Q1–Q9. Missing read/projection/Edge contracts become explicit integration dependencies; do not broaden accepted RLS/permissions or invent tables to bypass them.

## Common composition and visual refinements

Use the light 16rem index rail, institutional masthead, split editorial header/task list, gray operational ledger, cyan path connector and navy attention panel where relevant. Use panels selectively; not every screen needs an attention dashboard or repeated decorative cards. Preserve Open Sans, IEEE blue/navy/cyan roles, approved gray/white surfaces, 4px corners, established focus treatment and 44px targets.

- **Typography:** one clear H1 using the approved responsive light display scale; section H2/H3 use established scales. Task labels/form labels are 600, current navigation/critical emphasis 700, body 400. Do not flatten body, filters and headings into identical weights, or use cyan as low-contrast light-background text.
- **Forms/filters:** visible, linked labels and consistent control heights/borders/focus; group related fields with legends/help. Label/sort/control spacing uses the existing scale. Keep query/filter state separate from unapplied drafts, expose active filters and a clear reset. Dense filter rows collapse into a labelled mobile disclosure, not a long stack of equally prominent buttons.
- **Mobile records:** concise title, essential status and two or three priority metadata fields, one primary record action plus an accessible action disclosure. Preserve table header/label semantics and 44px hit areas without repeating a full-width pill for every secondary action. Sensitive fields are never revealed merely by expanding a card.
- **Widths:** use approved bounded editorial/content widths and local scrolling for genuine comparison tables; constrain readable forms/preview panes rather than stretching every field across the full main track. Exact screen widths/densities are to be annotated and approved in C.1, using current token values rather than new global tokens.
- **Action hierarchy:** one primary action per editing context; secondary navigation/filter actions remain visually subordinate; destructive actions are separated and explicitly confirmed. Dirty drafts, pending operations, duplicate clicks, server rejection and retry outcomes must be visible and recoverable.
- **Overlays/feedback:** one native-dialog/drawer focus lifecycle, consistent headings/padding/close control, focus containment/Escape/return, restrained notifications and inline errors. Obtain open-state screenshots—an explicit gap in B's evidence. Do not infer production-screen acceptance from the lab workbench or its cream developer toolbar.

Desktop keeps the rail at 1024px; below it use the existing modal navigation drawer. Test 320, 390, 640, 768, 1023, 1024, 1440 and 1920px. Each screen's desktop/tablet/mobile composition is specified below. No new visual identity is proposed.

## Shared behavior and acceptance contract

Every screen supports canonical **unconfigured, loading, empty, populated and error** resource states; restricted/signed-out/inactive/MFA-required are separate access boundaries, not extra AsyncResourceStatus members. Counts/usage/backup age are unknown when unconfigured, not fabricated zeroes. Configured empty/error never resurrects specimen fixtures. Each screen below specifies its important state distinctions.

Reuse AdminShell, access/resource boundaries, data tables, filters, FormField/error summaries, ActionMenu, AdminDialog, Notification, status/meter and motion utilities. Introduce specialized compositions only after C.1 approval; no competing UI library. Sensitive operations require the exact approved permission plus aal2; creation/assignment ownership is not trusted from client inputs. Navigation visibility does not grant access. Reload/deep links must pass the same server checks, and revoked identity/scope clears views and aborts pending requests.

Motion stays at micro 180ms, navigation/Flip 260ms, content 320ms/exit 200ms, entrance 600ms with approved small shifts/stagger. Use opacity/transforms; do not animate row/table dimensions, long editor text, QR credentials or every data refresh. Reduced motion removes movement/count-up/Flip and retains immediate final values, short permitted opacity and all interactions. Unmount, rapid navigation and interrupted transitions must dispose contexts, observers, timers and listeners. Initialization failure differs from complete JavaScript failure.

**Acceptance applying to every screen:** one H1/main/skip link; real route/history behavior; authorised positive and negative operation/scope/MFA tests; exclusive states; no stale/forged data success; keyboard and focus tests; meaningful announcements; no overflow at all eight widths; mobile touch targets; empty/error/restricted and open-overlay screenshots; no secret/participant payload in URLs, browser persistence, logs or toasts. Native zoom, high contrast and real screen readers require actual execution, not emulation claims. Functional acceptance must prove persisted server outcomes when integration is authorized; visual acceptance belongs to Gilbert.

## Screen specifications

### ADMIN-002 — Public Website Content Management

- **Hub/route:** Public Website; `/admin/website`, with type/record selection under the same screen family.
- **Roles/permissions:** scoped `content.edit` for ADMIN/APPROVER/EDITOR; `content.publish` + aal2 for approval/publication; leadership/portrait management requires ADMIN `leadership.manage` + aal2. Other staff see only explicitly permitted read projections, otherwise restricted panes.
- **Information architecture/components:** tabs for news/photo reports, leadership/consent, four-tier communities, projects/research/opportunities/resources; filterable revision/status list, bounded editor, consent/source evidence, version comparison and publication confirmation. Reuse table, tabs, status, fields, dialogs and notifications.
- **Layout/composition:** desktop editorial list + selected detail/editor; tablet switches list/detail with persistent context; mobile concise records then a single-column editor. Concept B split header offers one contextual task; navy panel is reserved for pending approval guidance.
- **Motion/states/accessibility:** tab crossfade, small row reveal and dialog transitions; never animate editable text. Distinguish no content, no filter matches, draft, in-review, published, archived, rejected save, missing consent and denied publication. Label all editor fields and comparisons; keyboard-accessible revision navigation; focus validation failures.
- **Database/Edge boundary:** institutional tables/content_revisions and permitted column writes; bounded setting/public projections; trusted content adapters for missing detail/list contracts. Valid nonfuture publication timestamps/eligible parent and consent are mandatory. No client-assigned approver, invented officers/achievements or confirmed local chapter without evidence.
- **Acceptance:** positive draft/revision/approval flow and rejected future/null timestamp, wrong role/scope, missing consent/charter tests; protected old media references survive. Visual review covers editor, long title, consent gate and all responsive states.
- **Dependencies/priority:** P1 after C.1; accepted content contracts and private evidence handling. Reuse developer recognition unchanged; never turn historical CST attribution into a university-wide event claim.

### ADMIN-003 — Events Management

- **Hub/route:** Events, Attendance & Gallery; `/admin/events`, record detail `/admin/events/:eventId`.
- **Roles/permissions:** `events.manage` for ADMIN/APPROVER/EDITOR and assigned COORDINATOR; publication still needs `content.publish` + aal2. Read-only staff get only authorized columns/scopes; participant rosters are a distinct private surface.
- **Information architecture/components:** scheduled/live/archive views, college/campus/status/date filters, event metadata/editor, immutable/publication status, registration summary and links to sessions/media. Use table/filter bar, fields/date controls, status, confirmation and feedback.
- **Layout/composition:** desktop ledger and event list with bounded selected-detail pane; tablet list/detail transitions; mobile compact event title/date/status with one contextual action. Keep registration totals separate from actual attendance.
- **Motion/states/accessibility:** content transitions and restrained status changes; no constant live-list reordering. Distinguish no events, undated historical archive, registration unavailable, capacity/waitlist and forbidden changes. Date/time labels state Africa/Kigali and validation is announced.
- **Database/Edge boundary:** events, event_sessions, forms, registrations and gallery relationships; scoped adapters/accepted publication policy. Undated archive stays honestly undated with registration disabled; never invent dates/venues.
- **Acceptance:** valid create/update/version/publication and invalid date/parent/form/capacity cases, direct-link scope denial and reload/history; visual criteria include long event titles, schedule/archive contrast and compact mobile records.
- **Dependencies/priority:** P1; form configuration depends on ADMIN-005 and operational enrollment/Edge gates in 5.4; no live registration activation in a visual milestone.

### ADMIN-004 — Native Attendance Management

> **Status, 28 December 2026:** built and tested locally, waiting for independent QA. Parts that depend on Phases 5.4 and 5.6 are not built. See the [implementation report](PHASE_5_3C2_BATCH_03_IMPLEMENTATION.md).

- **Hub/route:** Events, Attendance & Gallery; `/admin/events/:eventId/attendance` with a selected authoritative session.
- **Roles/permissions:** `attendance.checkin` plus session/resource access for authorized officers; `attendance.override` + aal2 for corrections. ADMIN branch authority remains; APPROVER overrides require the accepted authoritative session/event scope/assignment, not a broad role bypass. VIEWER never gains a private roster by navigation alone.
- **Information architecture/components:** session policy/window, QR issue/revoke/rotation, print flyer, registration-vs-attendance summary, proof-assurance badges, roster filters, manual check-in/correction dialogs and reconciliation feedback. Owner-approved extension, 28 December 2026: CSV export of one session's attendance (`exports.csv` + aal2, audited).
- **Layout/composition:** desktop QR/control panel beside roster; tablet controls above roster; mobile condensed session summary and a single-column check-in task with QR/manual alternatives. Use the Concept B action rail without a wall of meters.
- **Motion/states/accessibility:** status crossfade only; keep QR/pass/OTP output stationary and legible, honor reduced motion. Separate closed/not-yet-open/expired/revoked windows, duplicate/invalid proof, rate limit, unconfigured mail and permission denial. Announce outcomes once; provide labelled non-camera/manual workflows and accessible print output.
- **Database/Edge boundary:** session/form/version integrity, session_qr_tokens, registrations/challenges/records/corrections; accepted QR/correction RPCs and trusted admission/OTP server routes. No browser HMAC/provider key, raw proof logs or client-declared presence. Native NiCE domain reuse needs provenance; public `/attend/:token` is a separate 5.4 dependency.
- **Acceptance:** tests for expiry/revocation, replay/duplicate/capacity, wrong event/form, concurrent activation and scope/MFA rejection; physical presence is not inferred from email verification. Review QR contrast, manual dialog, error/rate-limit and mobile roster screenshots.
- **Dependencies/priority:** P2 after ADMIN-003/005 and 5.4 proof/quota/Auth gates; no live OTP before Brevo coverage is verified.

### ADMIN-005 — Unified Form Creation Center

- **Hub/route:** Forms & Submissions; `/admin/forms`, selected builder `/admin/forms/:formId/edit`.
- **Roles/permissions:** `forms.manage` and authoritative ownership/assignment; only separately authorized publication/version transitions. Restricted staff cannot inspect private responses through the builder.
- **Information architecture/components:** governed institutional template chooser, field palette, draft canvas, field properties, conditional rules, response windows/capacity, privacy/retention, draft-vs-published version and preview. Reuse field groups, tabs, dialogs, version status and dirty-draft feedback.
- **Layout/composition:** desktop three functional regions with bounded canvas; tablet palette/properties become explicit drawers/tabs; mobile one edit task at a time and a compact field list. Keep primary Save/Publish actions separated by capability.
- **Motion/states/accessibility:** restrained field reorder/selection and drawer transitions; provide keyboard move-up/down instead of drag-only controls. Distinguish no forms, invalid schema, draft revision conflict, published version immutable, response window closed and forbidden publication. Focus error summary then the actual field.
- **Database/Edge boundary:** forms/form_versions/schema validator and future trusted publication adapter. Visible required full_name/email cannot be removed or made anonymous; phone is optional by default. Do not persist PII draft answers in local/session storage; any future shared-device draft feature needs an explicit scoped expiry/clear policy.
- **Acceptance:** mandatory-identity/conditional-field/schema/window tests, safe draft-vs-live revision behavior and no overwrite of pinned historical versions; visual review covers complex properties, errors and mobile editing without excessive scrolling.
- **Dependencies/priority:** P1; builder composition may precede live 5.4 submission integration, but cannot declare the latter complete.

### ADMIN-006 — Form Submissions Management

> **Status, 28 December 2026:** built and tested locally, waiting for independent QA. Parts that depend on Phases 5.4 and 5.6 are not built. See the [implementation report](PHASE_5_3C2_BATCH_03_IMPLEMENTATION.md).

- **Hub/route:** Forms & Submissions; `/admin/forms/submissions`, optionally selected by authorized form/record.
- **Roles/permissions:** permitted form scope for safe queue metadata; raw submission PII through accepted `get_staff_submission` requires `contact.view_pii` + aal2 (ADMIN/APPROVER). Do not grant a COORDINATOR access through the broader specification prose when the current RPC denies it; a future scoped projection is a reviewed integration prerequisite. CSV requires `exports.csv` + aal2.
- **Information architecture/components:** queue/status/form filters, restrained record list, protected response detail, assignment/review timeline, response/reply handoff, retention indicator and export confirmation.
- **Layout/composition:** desktop list + detail; tablet switches with a clear back path; mobile short records and explicit authorised detail, not every answer rendered in a long card. Use the editorial hierarchy instead of repeated full-width actions.
- **Motion/states/accessibility:** small detail transition; announce reply/review outcomes without PII. Distinguish no results, quarantined/spam/resolved/redacted records, expired access, export denial and failed reply. Preserve focus/selection without revealing hidden answers.
- **Database/Edge boundary:** submissions/versions, trusted triage/export/reply adapters, corrections/audit and retention. Contact data remains confidential; conversion of an eligible proposal creates a governed draft, not automatic publication. No client-side bulk PII fetch or query-string answer payload.
- **Acceptance:** cross-form scope and PII-negative tests; redacted history preserved, CSV formula-injection protection, no duplicate review/reply and no false delivered status. Visual criteria include masked/redacted details and mobile filtering.
- **Dependencies/priority:** P2 after ADMIN-005; reply/export and missing scoped reads require 5.4/5.6 trusted contracts, not relaxed database grants.

### ADMIN-007 — Communication Creation Center (CCC)

- **Hub/route:** Communications; `/admin/communications` with campaign/workflow selection.
- **Roles/permissions:** `communications.draft` for ADMIN/APPROVER/EDITOR; `communications.approve_send` + aal2 for approve/send. Scope/recipient access is separately checked; no hidden-button-only protection.
- **Information architecture/components:** authoritative UTC ledger/reservation strip, campaign lists, recipients/segments, approved template version selection, schedule/spillover, declarative workflows, delivery/reconciliation and suppression/preferences summaries.
- **Layout/composition:** desktop bounded composer beside capacity/context; tablet context collapses below composer; mobile progressive task sections with one primary draft/approve/send action. Preserve the Concept B editorial workflow without making all statuses cards.
- **Motion/states/accessibility:** context/panel and confirmation transitions, stable queue order. Distinguish no campaigns, quota exhausted, deferred/sending/accepted/unknown/reconcile, unsubscribed marketing vs hard block and restricted send. Announce changes without reading recipient addresses or asserting inbox delivery.
- **Database/Edge boundary:** approved template versions, contacts/campaigns/workflows/executions/suppressions and atomic recipient outbox reservation. All Auth/app/campaign/test channels share Brevo-only units; snapshots never authorize sends. Secure email change may consume two units; unknown acceptance is not blindly refunded/retried.
- **Acceptance:** concurrent quota/idempotency, emergency reserve/spillover, approved-version and webhook/reconciliation tests; visual review covers lengthy segment criteria, no-capacity and unknown outcomes.
- **Dependencies/priority:** P3 after ADMIN-008 and verified 5.4 mail foundation; full automations/campaign integration remains 5.6.

### ADMIN-008 — Email Template Editor & Preview

- **Hub/route:** Communications; `/admin/communications/templates/:templateId` with a new/draft variant under the same family.
- **Roles/permissions:** drafting via `communications.draft`; approval/test dispatch through their accepted privileged server contracts, with aal2 for approval/send. No unsigned preview origin or generic HTML evaluation.
- **Information architecture/components:** template identity/class/version, block/HTML editing modes, typed-variable/help panel, asset chooser, subject/preheader, immutable version history, desktop/mobile preview and explicit test confirmation.
- **Layout/composition:** desktop bounded editor + preview/properties; tablet mode switch; mobile single editor section and separately opened labelled preview. Keep action hierarchy Save draft → request approval → privileged test/publish.
- **Motion/states/accessibility:** switch panels with short opacity, never animate editor content. Distinguish missing template, dirty/conflicting draft, sanitization/variable error, approved immutable version, rejected test/quota and restricted access. Keyboard controls and labelled sandbox preview; no canvas-only editing.
- **Database/Edge boundary:** templates/versions and pinned media references. Trusted compilation escapes text/context-validates HTTPS URLs, sanitizes after interpolation and uses scriptless sandbox/CSP. No provider key, Auth secret or live PII in browser previews/logs. [TEST] consumes real quota when later authorized; it is not a bypass.
- **Acceptance:** XSS/header/URL injection, forbidden beacon, version pinning and quota-negative tests; approved 600px/375px preview targets plus eight shell widths and open-picker/dialog evidence.
- **Dependencies/priority:** P3 before full ADMIN-007; approved media selector/5.5 asset access and 5.6 editor/server compilation. Institution-owned Auth templates in 5.4 need content approval even if the studio is not yet complete.

### ADMIN-009 — Media Library

- **Hub/route:** Events, Attendance & Gallery; `/admin/events/media`.
- **Roles/permissions:** media operations via `media.upload` and authorized owner scope; private assets need trusted delivery authorization. Purge uses the distinct ADMIN `media.purge` + aal2, not ordinary upload privilege.
- **Information architecture/components:** provider/category/visibility filters, responsive catalog/list toggle, detail/version/ref-owner drawer, accessible upload form, governed Flickr URL import and assignment picker.
- **Layout/composition:** desktop catalog + details; tablet details drawer; mobile compact thumbnail/title/status records and one contextual action. Prefer existing image ratios and controlled detail width, no decorative unapproved photo treatment.
- **Motion/states/accessibility:** restrained reveal/drawer, no large image zoom choreography. Distinguish no assets, uploading/pending/failed/protected/private/deleting/purged, unavailable signed URL and withdrawn upstream image. File chooser alternative to drag/drop; labelled images/alt editing and progress announcements.
- **Database/Edge boundary:** assets/immutable versions/references and trusted ImageKit/Flickr adapters. Verify file type/actual bytes/hash and in-flight quota; private bytes require protected/signed delivery. Flickr owner/oEmbed validation is keyless initially, with source attribution and non-destructive local detach, never remote Flickr deletion.
- **Acceptance:** cross-owner/role denial, private URL access, pinned historical versions, duplicate upload and provider-withdrawal fallback; visual evidence includes long names, protected/version/private badges and error/picker states.
- **Dependencies/priority:** P2, prerequisite for full template/image workflows; live behavior remains 5.5 and provider verification gated.

### ADMIN-010 — Media Storage, Recycle Bin & Cleanup

- **Hub/route:** Events, Attendance & Gallery; `/admin/events/media/storage`.
- **Roles/permissions:** policy via ADMIN `system.manage` + aal2; purge via `media.purge` + aal2. Diagnostic snapshot reads require their accepted system permission; no arbitrary provider credential/config JSON editor.
- **Information architecture/components:** dated/labelled observations, authoritative in-flight bytes, cleanup eligibility/ref reasons, current+previous target, abandoned window, recycle list and explicit destructive confirmation.
- **Layout/composition:** desktop compact capacity ledger with policy form/eligible list; tablet vertically grouped; mobile summary + collapsible policy/details and concise recycle records. Unknown provider values remain unknown.
- **Motion/states/accessibility:** approved scaleX meters only for known observations, confirmation transitions. Distinguish unconfigured/degraded/stale observations, no eligible candidates, referenced/protected trash, queued/unknown remote outcome and denied purge; never imply instant freed capacity.
- **Database/Edge boundary:** observations are diagnostic; actual storage and deletion queue/fence/ref contracts remain authoritative. Manual-only recycle purge, 168h abandoned default, automatic eligible orphan cleanup and current+one target never override pinned/protected versions. No automatic trash purge, Flickr/static remote deletion or early quota refund.
- **Acceptance:** both owner-admission/deletion races, old-version-only prune and failed/retried remote lease cases; accessible non-color capacity text and open destructive-dialog desktop/mobile captures.
- **Dependencies/priority:** P2 after ADMIN-009; requires verified 5.5 remote lifecycle before any actual cleanup.

### ADMIN-011 — People, Teams & Access Management

- **Hub/route:** People & Access; `/admin/people` with separate team/invitation/participant sections.
- **Roles/permissions:** team mutation through ADMIN `team.manage` + aal2; participant PII/export obey their separate permission/scope contracts. An officer account and an account-free participant are not the same identity type.
- **Information architecture/components:** five-role officer team, active/MFA status, scoped assignments, email-bound invitations, authority/revocation feedback; separate deduplicated participant/subscriber directory and consent/preferences view.
- **Layout/composition:** desktop split sections with bounded detail; tablet tabs; mobile compact role/state rows and one detail task. Avoid exposing long email/PII lists by default.
- **Motion/states/accessibility:** restrained details and confirmations; no animated role change before committed result. Distinguish no staff, expired/revoked/already-accepted invite, inactive user, last-admin conflict, insufficient MFA and unavailable participant adapter. Label role/scope changes and explain disabled destructive controls.
- **Database/Edge boundary:** profiles/roles/assignments/invitations and approved management RPCs; trusted verified-email/idempotent invitation finalization and Brevo-only institutional delivery. Initial bootstrap is not a browser API. Preserve concurrent last-admin, anti-self-promotion and audit actor integrity. No participant Supabase account requirement; opt-out semantics stay channel-specific.
- **Acceptance:** stale JWT/scope, wrong-email/replayed invite, last-admin concurrent removal and PII-negative tests; visuals include scope assignment, disabled/revoked actions and invitation errors, with synthetic identities in design artifacts only.
- **Dependencies/priority:** P1 access design first; real team/invite integration requires 5.4. Full directory/search/export projections require separate accepted server coverage.

### ADMIN-012 — Analytics & Audit Activity

- **Hub/route:** Analytics, Audit & Settings; `/admin/system/analytics`.
- **Roles/permissions:** current audit policy is ADMIN `system.manage` + aal2. Do not promise VIEWER raw-audit access from generic read-only wording. Other aggregate views are enabled only by an explicitly authorized, verified bounded projection; otherwise restricted/unconfigured.
- **Information architecture/components:** time/campus/form filters, small aggregated distributions with data-table alternatives, concise recent activity, cursor-paginated immutable audit detail and permitted export.
- **Layout/composition:** desktop bounded charts/list; tablet reflow with filter disclosure; mobile summary figures and compact audit records with details on demand, not horizontally squeezed charts.
- **Motion/states/accessibility:** subtle reveal/static chart final values; no count-up for unknown/empty reports. Distinguish no activity, no matching window, redacted actor metadata, stale/error aggregates and restricted audit/export. Announce result totals once; charts need labels/table equivalents and non-color encodings.
- **Database/Edge boundary:** append-only audit and future security-invoker/bounded server aggregates; no browser-wide participant scans or ability to edit/delete audit. No tokens/PII in audit display/toasts, and no claim that a UI aggregate proves institutional achievement.
- **Acceptance:** permission/field/scope restrictions, cursor/filter consistency and scrubbed payload tests; visual criteria include long activity descriptions, chart alternatives and accessible mobile drill-down.
- **Dependencies/priority:** P3; current audit read contract can be composed first, full analytics/export remains accepted 5.6 integration.

### ADMIN-013 — System Settings

- **Hub/route:** Analytics, Audit & Settings; `/admin/system/settings`.
- **Roles/permissions:** ADMIN `system.manage` + aal2; privacy/recovery/migration SQL capabilities are not administration API grants.
- **Information architecture/components:** governed identity/contact blocks, operational policy forms, privacy/retention summaries, verified sender status, provider configuration-presence indicators and recovery/monitor custody status. No secret-value editor.
- **Layout/composition:** desktop bounded form sections with contextual explanations; tablet one main form plus summaries; mobile grouped disclosures and a single save action per context. Institutional proposed-name/authorization notices remain clear.
- **Motion/states/accessibility:** light section/notification transitions. Distinguish unconfigured verification, dirty/conflicting settings, invalid schema, pending save, stale/unavailable recovery evidence and insufficient MFA. Explain policy constraints before confirmation; focus server validation errors without discarding values.
- **Database/Edge boundary:** allowlisted site_settings/schema RPC, provider diagnostic snapshots and read-only recovery metadata adapter. No journal/signing/HMAC/private age keys or raw provider responses in UI. R5 release, erasure, restore and monitor provisioning remain external trusted/custodian workflows; no fabricated healthy status or Head Seq #42 sample in production.
- **Acceptance:** public/private setting projection and schema/MFA tests, retention-policy constraints and unavailable monitor/custody states; visuals include long policy help, branding caveat and error/confirmation/notification states.
- **Dependencies/priority:** P3 after access and policy specifications; integrates 5.4–5.7 services only after their gates. Preserve Q8 and all offsite/hosted verification conditions.

## Delivery priorities and independent handoff

C.1 first locks screen contracts and the common typography/form/filter/mobile/overlay refinement sheet. Review access/navigation boundaries with ADMIN-011/013 before composing the content/event/form families. Then design 002/003/005, 004/006, 009/010, 008/007 and 012, with backend dependency sequencing retained. This order is not authorization to implement.

For each C.2 increment provide screen ID/route, approved C.1 reference, component reuse/deltas, typed adapter contract and whether synthetic/unconfigured/real local service is used. Require saved dirty-draft handling, pending/idempotent action feedback, revoked-scope behavior and service failure recovery before calling a workflow complete. Never add service/provider credentials to browser code or relax published timestamps, immutable versions, participant identity, media fences, quota reservation or erasure controls.

C.3 receives per-screen/eight-width screenshots, **open** dialog/drawer/menu/notification/confirmation captures, complete resource/access/error states, automated SSR/Chromium results and genuine Auth/Edge evidence clearly separated from fixtures. Re-execute public regressions, six manifests and changed-boundary database security tests; retain the accepted full 110/92/11 baseline as governing until a newly authorized database change requires broader execution. Real screen-reader/native zoom and final production-screen visual sign-off must be recorded explicitly. Copilot reports defects read-only; only an authorized implementation engineer repairs them.

**Current gate:** review this plan and independently verify PRESERVATION-01/DEPENDENCY-01 remediation. Phase 5.3B is closed locally; production-screen visual acceptance is pending. No C.1 design artifact generation, C.2 implementation, C.3 acceptance, commit, push, hosted operation or deployment is performed by this planning assignment.

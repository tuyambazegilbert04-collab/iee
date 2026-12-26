# Phase 5.3B — Administration Component Implementation Plan

Date: December 9, 2026. Status: **PREPARATION ONLY — awaiting Gilbert's plan and implementation authorization.** Copilot remains an independent QA reviewer with no implementation or design authority.

> Current owner disposition: Gilbert approved this plan, exact dependency/lock changes and B1–B6 execution. The preparation-only wording below records the original planning gate. See [the implementation record](PHASE_5_3B_IMPLEMENTATION.md); all work now stops at independent QA, with no further commits/push/deployment authorized.

## Binding scope and references

Gilbert closed all of Phase 5.2 for local development after [final independent acceptance](PHASE_5_2F_FINAL_INDEPENDENT_ACCEPTANCE.md): 45/45 active tables, 15 migrations, six manifests, 110 native / 92 Supabase SQL / 11 genuine Auth groups. Preserve that baseline and all release conditions. Consume the [database handover](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md); do not redesign accepted database contracts.

[APPROVED-SPECIMEN] Use Concept B — Find-Your-Path Index in [the motion specimen](../specimen/admin-concepts/concept-b-motion.html), its CSS/JS, [motion tokens](../specimen/admin-concepts/motion/motion-tokens.css), [master motion record](PHASE_5_3_MASTER_ADMINISTRATION_MOTION_SYSTEM_V1.md) and [5.3A technical review](PHASE_5_3A_TECHNICAL_REVIEW.md). Public visual specimen v1.0 remains frozen. Concept A/C and new design directions are outside scope. Do not redesign ADMIN-002–013 or infer their full-screen acceptance from this component plan.

Reconcile with master specification §8/Q3–Q4 and implementation/acceptance plan §3: 5.3B delivers reusable frontend foundations. Complete module workflows, live Auth/Edge, public forms/attendance, media providers and CCC remain at their authorized 5.4–5.6 gates. This preparation authorizes no code, dependency, migration or hosted change.

## Shell, responsive structure and seven hubs

Implement an administration layout separate from public `AppLayout`, with one main landmark, skip link, institutional masthead, breadcrumb, page heading, quick-task links, search trigger, content outlet and authenticated staff context. Keep public header/footer/design and global developer attribution intact. Use existing centralized institutional identity (proposed branding); whole-university campuses/colleges and historical CST attribution remain distinct. Do not promote specimen officers, greetings, dates, counts or events into institutional records.

[APPROVED-SPECIMEN] Preserve the light editorial index rail, split header/task list, gray operational ledger, cyan connector and navy attention panel. Desktop rail is 16rem, sticky with independent overflow; main track is `minmax(0,1fr)`. At 1024px the rail remains desktop; below 1024px use the approved topbar/modal drawer. Retain the narrow-screen body minimum-width correction without global CSS overrides. Match the specimen's existing 480px/768px content behavior; verify exact 1023/1024 boundaries and all seven widths.

Navigation uses router links, `aria-current`, real destinations and one shared hub definition; do not copy specimen `href="#"` demonstrations. Preserve route announcements, title updates, main-heading focus and expected scroll restoration without duplicating public-router effects. Close drawer on selection, breakpoint change, Escape and unmount; restore focus appropriately. Main becomes inert while the modal drawer is open, with focus containment, labelled close control and accurate `aria-expanded`/`aria-controls`.

| Hub | Route | Foundation composition / later data boundary |
|---|---|---|
| Overview | `/admin` | Header/tasks, ledger, attention tabs, resource-state panel; no invented operational metrics |
| Public Website | `/admin/website` | Editorial list/filter/approval affordances; scoped content.edit and MFA publication rules |
| Events, Attendance & Gallery | `/admin/events` | Shared listings, session/status controls and media slots; scope/session authority enforced server-side |
| Forms & Submissions | `/admin/forms` | Schema-driven field components, version/read-only indicators, review lists; participant PII stays restricted |
| Communications | `/admin/communications` | Shared lists, template-version/status and quota presentation; compose/approve/send are distinct capabilities |
| People & Access | `/admin/people` | Staff/invitation lists and confirmation patterns; team.manage + aal2, last-admin protection |
| Analytics, Audit & Settings | `/admin/system` | Read-only audit/settings patterns and provider observations; system.manage + aal2 where required, not universal Viewer access |

The hub map defines architecture and component consumers, not seven new functioning CRUD screens in 5.3B. Do not ship placeholder routing demonstrations as completed modules. Develop reusable compositions in a clearly synthetic, development-only harness; expose production routes only when their defined behavior is authorized and complete.

## Component inventory and frontend architecture

[PROPOSED-TOKEN] File names below are engineering organization, not new visual tokens. Reuse React, TypeScript, current React Router, Lucide and existing UI primitives. Avoid a monolithic dashboard or an unapproved UI/state/table/form library.

| Proposed area | Reusable units / responsibilities |
|---|---|
| `src/admin/shell/` | `AdminLayout`, `AdminMasthead`, `HubNavigation`, `NavigationDrawer`, `AdminPageHeader`, `QuickTaskList`, breadcrumb/route focus integration |
| `src/admin/components/` | Operational ledger, attention panel/tabs, section headings, status badges, quota meter, action menu, resource-state boundary, inline notice, notification region |
| `src/admin/components/data/` | Semantic table, sortable header, row/bulk actions, pagination, filter bar, active-filter chips, search field and explicit no-results state |
| `src/admin/components/forms/` | Field/label/help/error group, validated input/select/checkbox/radio/textarea, form error summary, pending submit and destructive confirmation |
| `src/admin/components/overlays/` | Native dialog wrapper, search dialog, confirmation dialog and responsive drawer; shared bounded focus/close lifecycle |
| `src/admin/motion/` | Scoped entrance/reveal/crossfade/indicator utilities and reduced-motion hook; React mount/unmount cleanup |
| `src/admin/auth/` | Injected session/access boundary, permission predicates, step-up-required and restricted presentation; no independent client RBAC authority |
| `src/admin/data/` | Typed contracts/adapters, cancellation/error mapping, synthetic fixture adapter for development and explicit unconfigured adapter; no service secrets |
| `src/admin/styles/` | Scoped layout/component/motion token aliases consuming `src/styles/tokens.css`; no copied specimen global resets |

Reuse Button, TextLink, SmartLink, IconButton, Breadcrumb, SectionHeading, LoadingState, EmptyState and ErrorState where semantics match. Extend through composition; do not change public primitive defaults to make admin styling work. Admin-specific CSS must stay under its root. Mount an admin route subtree/lazy boundary without wrapping it in the public shell. Keep admin/GSAP code outside the public route's eager dependency path.

Tables retain captions/header associations and keyboard-operable sort controls with `aria-sort`. At mobile widths use the specimen's stacked row presentation with real labels and preserved reading order, or a clearly labelled local table scroll region where comparison demands it; never overflow the whole page. Provide row identity, result count, pending and disabled actions, selection semantics and pagination. Server pagination/filter/sort requests must use allowlisted fields and authorized scopes; a generic client SQL gateway is prohibited. Clear hidden selection on dataset/scope changes and confirm bulk effects against authoritative server results.

Forms have visible labels, required/optional guidance, linked errors and an error summary. Preserve values after rejection, expose pending state and prevent duplicate sends using the server idempotency contract. Do not announce success on click. Schema versions remain immutable; a generic field component cannot relax mandatory identity, validation or publication constraints. PII is not placed in route query strings, localStorage, command search, global caches or notification bodies.

## Exact visual/token contract

[APPROVED-SPECIMEN] Consume existing production tokens and verify against `concepts-shared.css`, `concept-b.css` and motion overrides; avoid a second global token system.

| Category | Approved values / application |
|---|---|
| Typography | Open Sans; light 300 display headings, 400 body, 600 action/label, 700 active/emphasis. Body 1rem; action .9375rem; small .875rem; caption .8125rem. H1 `clamp(1.75rem,2.6vw,2.5rem)`, H2 `clamp(1.375rem,1.9vw,1.75rem)`, H3 `clamp(1.125rem,1.4vw,1.25rem)` |
| Institutional colors | IEEE blue `#00629b`, navy `#131157`, action blue `#22509e`, white `#fff`, primary text `#222`, secondary `#4b5058`, muted surface `#f4f4f5`, cream `#feeecc` |
| Accents/status | Cyan `#2ab5e8` for approved decorative hairlines; `#63d2fa` on dark; gold `#fae043` in approved locations. Success `#065f46`, warning `#92400e`, error `#991b1b`, always with text/icon meaning |
| Spacing | Existing 4px-based scale: .25/.5/.75/1/1.25/1.5/2/2.5/3/3.5rem; specimen responsive gutters. Do not invent alternate density/geometry |
| Shape/focus | 4px card radius, approved chamfers and hairlines, 44px touch targets, 2px visible focus with 3px offset and correct light/dark colors. Preserve approved drawer shadow only where used |

No artificial brand lockup or unconfirmed local chapter claims. Reuse authentic assets and centralized developer information when a component actually requires them; preserve existing Gilbert Tuyambaze / Lead Developer & Web Architect / portfolio attribution.

## GSAP motion and accessibility contract

Vendor provenance is recorded in [vendor README](../specimen/admin-concepts/vendor/README.md). The approved specimen uses GSAP Core/Flip **3.15.1**. Proposed production dependency is exact `gsap@3.15.1`, pinned in package/lockfile **only after Gilbert authorizes implementation and the dependency change**. Do not import static vendored specimen scripts into React or add another animation library. Retain license notices; prior review does not replace future dependency/license/security checks.

| Motion | Approved timing |
|---|---|
| Micro / navigation | 180ms / 260ms |
| Content enter / exit | 320ms / 200ms |
| Coordinated entrance | 600ms; 50ms stagger, 40ms row stagger |
| Distances | 12px shift, 8px small shift, 4px nudge |
| Reduced motion | Micro/navigation 0ms; content opacity 120ms / exit 80ms; no shifts/Flip/count-up/entrance choreography |

Preserve the approved easing, opacity/transform choreography, SVG stroke and scaleX meter behavior. Do not tween layout dimensions. Use Flip only for approved moving indicators, with stable React-owned nodes/keys; avoid unmanaged DOM reparenting across React owners. Render real final metric values accessibly; animated digits must not create live-region announcements each frame or make unknown usage appear zero.

The static specimen's lifetime listeners are **not** a React cleanup contract. Scope tweens/timelines to root refs with GSAP context/revert and effect cleanup; disconnect observers, remove matchMedia/document listeners, clear timers, cancel delayed callbacks and dispose controllers. Test StrictMode double mounts, route changes and rapid interrupted transitions. Runtime reduced-motion changes must settle current motion and restore final visible content immediately. No mandatory animation completion before focus or operation correctness.

Dialogs/drawers need initial focus, Escape and labelled close, focus containment/restoration, inert background and bounded close fallback. Guard against overlapping close/reopen and detached triggers; cleanup must never leave inert flags, scroll locks or hidden entrance content behind. If GSAP or JavaScript initialization fails, content stays visible and native behavior works. Tabs implement roving tabindex, Arrow/Home/End, one selected panel and no focusable hidden content. Loading skeletons are decorative; announce meaningful completion/error once.

## Authentication, permissions and state contracts

Use an injected session adapter for component work; real Auth/Edge activation remains separately authorized. Auth states include resolving, signed out, unprovisioned/inactive, aal1 step-up required and authorized. Never treat a present JWT, client role label or writable user metadata as staff authority. Resolve active identity/role and permissions through accepted contracts, clear scoped data when identity/access changes, and handle stale/deactivated sessions. Frontend navigation/action checks are usability only; server RLS/RPCs remain authoritative.

Operation permissions are separate from hub visibility. Publishing, team/system management, PII/export and attendance overrides require the accepted sensitive permission plus aal2; scoped events/forms and D1 correction rules still apply. A hidden button is not authorization. A valid user reaching a forbidden deep link receives a restricted state without data-fetch fallback or service-role escalation. Return paths must be validated same-origin routes.

Preserve canonical `AsyncResourceStatus = unconfigured | loading | empty | populated | error`. Authentication/restricted states sit outside that resource union; mutation pending/success/failure are separate action state, not sixth/seventh resource values. Unconfigured mode is honest; configured empty/error must never resurrect specimen/static fixtures. Use abortable requests, ignore obsolete results and show useful retry guidance. Explain step-up/restriction without disclosing private data. Persist success notifications only as long as useful, retain critical errors until acknowledged, and use role/status live-region semantics without unnecessary focus changes.

## Database and trusted Edge boundaries

R1–R5/Q1–Q9 are binding as consolidated in the accepted handover:

- Browser uses publishable/anon credentials plus genuine user JWT; no service-role/provider/journal/HMAC secrets or direct private table access. Public projections remain bounded; admin scope is not inferred from public content.
- Staff actions call explicitly authorized RPCs/column operations; audit actor is derived server-side. Handle publication timestamps, MFA, optimistic concurrency and stale/denied transitions as actual server outcomes.
- Invitations, account-free form/attendance proofs, media/provider operations and communications use future authenticated trusted Edge adapters. Keep these interfaces typed, unconfigured or synthetic in 5.3B; do not turn service-only SQL into browser requests.
- Provider observations are diagnostic. Only ADMIN + aal2 can read snapshot RPC; cache store/get/prune are server-only. Never convert observation values into mail budget authority. Brevo recipient reservation ledger remains authoritative for Auth/application/campaign/test traffic.
- Media purge/fence, form version, attendance identity/scope, idempotency and erasure contracts remain server-side. No client temporary ID or fake success substitutes for committed records. Privacy/recovery/migration capabilities are never wired to generic administration controls.
- G-R1/G-R3/G-R4/G-R5 and all hosted/provider/branding/privacy/accessibility/hosting conditions remain open. No live requests, uploads, emails or recovery controls are enabled by reusable UI foundations.

## Controlled implementation sequence after approval

| Milestone | Deliverable and completion evidence |
|---|---|
| B1 Foundation/dependency | Typed admin root/access/resource contracts, scoped token mappings and approved exact GSAP dependency/lockfile; public SSR/build unchanged |
| B2 Shell/navigation | Institutional masthead, seven-hub navigation, router/focus integration and responsive drawer; 7-width + keyboard/deep-link tests |
| B3 Editorial compositions | Header/tasks, ledger, attention tabs, section/status/quota components; approved Concept B visual comparison using synthetic labelled fixtures |
| B4 Data/forms/overlays | Tables/filter/pagination/selection, fields/errors, native dialogs/search and notifications; empty/loading/error/restricted/action-success tests |
| B5 Motion/adapters | Scoped GSAP utilities and cleanup, reduced-motion/failure fallback, injected access/data adapters; race/stale-result/unmount tests |
| B6 Integration/QA handoff | Local-only component harness, developer documentation, regression evidence and targeted independent review; Gilbert accepts reusable foundation before further module rollout |

Deliver stable local milestones for independent QA; no automatic commit/push authorization is implied. Do not begin complete hub workflows or redesign remaining screens. Update implementation tracking with actual completed components, not this planned inventory.

## Acceptance matrix and independent QA

Tests below are required for implementation, **not executed during this preparation**. Follow existing Node SSR/Chromium runner patterns; propose focused `phase-5-3b-check.mjs` and `phase-5-3b-browser.mjs` rather than adding an unapproved test framework.

| ID | Executable acceptance |
|---|---|
| ADM-B01 | Shell/landmark/heading/skip link; seven real router destinations; public route header/footer/focus behavior unchanged |
| ADM-B02 | 320, 390, 640, 768, 1024, 1440, 1920px and 1023/1024 boundary; no page overflow; readable tables/filters/forms, correct desktop rail/mobile drawer |
| ADM-B03 | Keyboard-only navigation, tab semantics, focus visibility, native dialog/drawer Escape/containment/restore, deep links/back navigation and no inert/scroll-lock residue |
| ADM-B04 | All five staff roles, signed-out/unprovisioned/inactive users, aal1/aal2, forged metadata, revoked scopes and protected deep links via explicit adapter fixtures; keep genuine Auth tests distinct |
| ADM-B05 | Five resource states, restricted and step-up states, validation errors, pending/retry/success, no stale fixture resurrection or fake counts; latest request wins and values survive failed submit |
| ADM-B06 | Sort/filter/reset/pagination and row-selection semantics; labels/error summary/required fields; no duplicate mutation and no secrets/PII in navigation, logs or persistent browser storage |
| ADM-B07 | StrictMode/repeated mount/unmount, rapid tabs/dialogs/route changes, reduced-motion toggle mid-animation, GSAP unavailable and initialization failure; settled tweens, observers/listeners/timers cleaned up |
| ADM-B08 | Exact Concept B comparison screenshots at desktop/mobile; typography/colors/4px geometry and motion tokens preserved. Copilot reports differences, does not repair/redesign |
| ADM-B09 | `npm run verify`, existing Phase 1–4 SSR/Chromium/public navigation suites; public bundle composition check for eager GSAP/admin imports; no arbitrary bundle-size target |
| ADM-B10 | Accepted six-manifest verification and 110/92/11 database baseline remain intact; rerun complete database suites for auth/database integration changes, not every CSS-only component edit |

Copilot independently reviews stable components and browser evidence. Live screen-reader use, native 200% zoom, actual Auth/Edge/provider integration and production hosting remain explicitly unverified until executed; do not certify them from emulation or this document. Gilbert retains final visual/phase approval. Stop now at **checkpoint and implementation-plan approval**; no Phase 5.3B code is authorized by this plan.

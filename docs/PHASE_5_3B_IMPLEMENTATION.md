# Phase 5.3B — Reusable Administration Foundation

Implementation: Codex. Owner authorization: Gilbert Tuyambaze, December 9, 2026. Evidence finalized December 10, 2026. **Implementer's delivery record; independent QA and Gilbert's acceptance remain required.** Copilot is independent QA only and performed no implementation or repair in this work.

> Current owner disposition: Phase 5.3B was independently accepted and closed by Gilbert for local development on December 10. B1–B6, ADM-B01–B10 and eight responsive widths are accepted; final production-screen visual approval remains pending. Original findings/evidence below are historical and preserved. See [targeted closure/remediation](PHASE_5_3B_CLOSURE_AND_REMEDIATION.md) and [5.3C plan](PHASE_5_3C_ADMIN_SCREEN_IMPLEMENTATION_PLAN.md); independent remediation verification and owner plan review are the current gates.

## Authorized checkpoint completed

The approved 54-path inventory, branch `feat/ieee-redesign`, baseline c813688 and empty index were verified before staging. All six migration manifests passed. Group A's exact 44 paths were selectively staged, staged blobs inspected for credential patterns/working-copy equality and whitespace, then committed. The remaining inventory was exactly Group B's ten paths, which received the same checks before commit.

| Commit | Content |
|---|---|
| `ae14ed13f4c00654288e16818d8194bd108feb19` | `feat(database): complete accepted operational integrity and recovery foundation` — 44 files |
| `c734dbf040a0db2191792653278e199fe5a7da14` | `docs(governance): close Phase 5.2 and prepare administration component implementation` — 10 files |

Immediately after checkpoint creation the working tree and index were clean, and the branch was ahead of its local origin tracking ref by two commits. No push occurred. No further commit is authorized or created: all Phase 5.3B changes remain uncommitted. No production credentials or ignored `.env` contents were added to Git.

## B1–B6 implementation inventory

This implements the [approved plan](PHASE_5_3B_ADMIN_COMPONENT_IMPLEMENTATION_PLAN.md) using Concept B and [approved motion reference](PHASE_5_3_MASTER_ADMINISTRATION_MOTION_SYSTEM_V1.md). Approved specimens are unchanged relative to c734dbf. The library and development compositions are reusable foundations, **not seven completed administration screens**.

| Milestone | Actual files / behavior |
|---|---|
| B1 | Exact `gsap: 3.15.1` and matching integrity-pinned lock entry; `src/admin/styles/admin.css` scopes Concept B palette, Open Sans, 4px geometry, spacing, responsive layout and motion/heading aliases. No other dependency version changed. |
| B2 | `shell/AdminShell.tsx`: institutional masthead, 16rem desktop rail, responsive native-dialog drawer below 1024px, seven router-aware hubs, breadcrumb, quick-task links, skip link, page-title/main focus, filtered management search and injected sign-out contract (disabled when unconfigured). |
| B3 | `components/Editorial.tsx`, `MetricValue.tsx`: operational ledger, roving attention tabs/crossfade, navy panel/cyan connector, status badges, diagnostic quota meter, accessible final count values with optional visual animation. Unknown values stay unknown; no fake operational counts. |
| B4 | `DataTable.tsx`, `Forms.tsx`, `AdminDialog.tsx`, `ActionMenu.tsx`, `States.tsx`: semantic tables, allowlisted local sort/filter/pagination/selection, bulk-review confirmation, mobile row labels, fields/error summaries, async pending/rejection/success, native overlays, disclosure actions and dismissible notifications. |
| B5 | `auth/access.ts`, `data/resource.ts`, `motion/context.ts`, `MotionProvider.tsx`, `useAdminMotion.ts`: injected access/capabilities/resource grants, MFA-sensitive presentation, branch versus assigned-resource checks, abortable latest-request data adapter, scoped GSAP context/Flip/reveal, reduced motion, interruption and unmount cleanup. |
| B6 | `src/dev/AdminHarness.tsx`, `admin-lab.css`, DEV-only lazy route in `src/main.tsx`, two reproducible acceptance scripts, this record and screenshot evidence. No production admin or provider integration route is enabled. |

All source paths in the table are relative to `src/admin/` unless explicitly qualified. Existing Button/Loading/Empty/Error primitives and centralized identity are reused; public primitive defaults remain unchanged. Existing public footer/Gilbert recognition remains intact.

The seven hub destinations exist **only under the component laboratory** `/__dev/admin` and its website/events/forms/communications/people/system suffixes. Every hub deliberately shows the same clearly labelled workbench. There are no dead `href="#"` actions or simulated real CRUD successes. Preview actions and synthetic adapter success explicitly say no institutional record changed. All fixture data is in `src/dev/`; there is no actual staff identity or institutional event in these examples.

## Four clarifications and integration boundaries

1. **Dependency:** npm package GSAP Core/Flip 3.15.1 is used, not imports of specimen vendor JavaScript. Exact version/lock integrity and existing GSAP license/provenance remain recorded. No additional application UI/test/state/animation dependency was added. A temporary Playwright driver under `/tmp` is test tooling only.
2. **Failure distinction:** utility initialization failure/unavailable mode leaves rendered React content visible and native dialog behavior usable. This does not claim the SPA works with all JavaScript disabled: the explicit disabled-JavaScript browser check confirms it does not mount. Lazy route loading has a status fallback; no pre-hidden stylesheet makes content depend on a completed animation.
3. **Production isolation:** the entire lab route, synthetic fixtures, diagnostic global, admin CSS and GSAP imports are behind `import.meta.env.DEV`. Static artifact scans and production browser checks verify their absence. A serve-only Vite HTML transform removes inherited Google Font links only for the lab and uses the already licensed local specimen font assets; public HTML and production font behavior are unchanged. No specimen file was edited.
4. **QA role:** all fixes were made by the implementing engineer. Copilot receives this work for independent review, with no delegated repair authority.

Access snapshots are injected presentation contracts, never an alternative to JWT verification, active staff relationships, database RBAC/RLS or trusted Edge authorization. Hubs and actions are independently restricted. Sensitive actions require aal2 plus the accepted permission. Resource actions fail closed without an explicit matching operation grant or a trusted branch-wide grant; merely changing a role label cannot grant access. Lost identity/scope suppresses data immediately and aborts prior requests. Configured empty/error never resurrects fixtures. Sign-in/step-up/real sign-out, protected server queries, invitations, uploads, email, live attendance and database mutations remain future authorized integrations.

Canonical resource status remains `unconfigured | loading | empty | populated | error`; access restrictions and mutation outcomes are separate states. Forms preserve text after rejection and prevent duplicate submission while pending. PII is not put in query strings, persistent browser storage or notification bodies. Provider metrics are diagnostic only and never authorize sends; the accepted reservation ledger remains authoritative. No new migration, hosted connection, provider request, media upload, Brevo delivery or recovery operation was introduced.

## Executed acceptance evidence

Runtime: Node 22.23.2. Chromium uses installed Chrome with sandbox enabled. Local development/production endpoints were `127.0.0.1:5175` and `:5176`. Tests below are implementation evidence, not independent certification.

| Check | Actual result |
|---|---|
| `npm run verify` | PASS — typecheck, lint (no warnings in final run), production build |
| `node scripts/phase-5-3b-check.mjs` | PASS — SSR, pure access/MFA/scope/return-path checks, exclusive states, package pin, production artifact isolation and preserved database/specimen working bytes |
| New Chromium runner | PASS — complete final run, exit 0; all eight captures, strict console/resource assertions, interactions, teardown and production absence verified. See persistent browser log. |
| `node scripts/design-system-check.mjs` | PASS |
| `node scripts/phase-2-check.mjs` | PASS |
| `node scripts/phase-3-check.mjs` | FAIL — pre-existing frozen-tag discrepancy described below; all preceding homepage assertions pass |
| `node scripts/phase-4-check.mjs` | PASS |
| Existing Phase 2/3/4 Chromium runners | All PASS — existing public routing, focus, links, tabs, images, filters, history, reloads and responsive checks |
| Migration/checksum preservation | All 15 migrations/six manifests unchanged from c734dbf; checks pass. Database scripts/config/tests unchanged. Accepted 110/92/11 baseline is preserved, **not newly rerun** for this frontend-only, injected-adapter milestone. |
| Production comparison | Disposable c734dbf archive built using the same installed toolchain/Vite env directory: JS 404,121 → 404,126 bytes (+5); CSS 45,941 → 45,941 bytes. No eager admin/GSAP/fixture content. No arbitrary bundle target imposed. |
| Final Git/whitespace | PASS — whitespace clean, index empty, HEAD remains c734dbf; exactly two approved checkpoint commits and no additional commits. Phase 5.3B changes remain uncommitted. |

### ADM-B01–ADM-B10 disposition

| ID | Coverage / limit |
|---|---|
| B01 | SSR one-main/one-H1, seven real lab route destinations, correct titles and main focus; existing public shell regressions pass. |
| B02 | 320, 390, 640, 768, 1024, 1440, 1920px plus 1023px; no page overflow, stacked table/visible mobile sort, desktop/drawer boundary verified. |
| B03 | Keyboard tabs Arrow/Home/End, one accessible panel, search/dialog initial focus, Escape/trigger restoration, drawer inert cleanup and repeated close/reopen; action disclosure Escape closes. |
| B04 | All five roles, missing/inactive access, aal1/aal2, direct restricted hub, forged/missing/revoked/branch resource grant cases; actual server authorization remains in separately accepted database tests, not confused with injected fixtures. |
| B05 | Five resource states, access/loading/step-up, abort/retry, stale-response suppression, no forbidden fetch and no fake zero metrics. |
| B06 | Sort/filter/reset/pagination/selection, validation, rejection with preserved values, pending duplicate guard, confirmation and dismissible notification. |
| B07 | StrictMode repeated mount/unmount, normal/unavailable/initialization-failure modes, runtime reduced motion, count/meter final semantics and settled/removed animation controllers. Observer/listener/timer cleanup is also source-inspected; this is not a heap-profiler proof. |
| B08 | Computed Open Sans, IEEE navy/primary colors, light headings and 4px panel geometry; eight captures generated. Implementer inspected desktop/mobile captures. Final visual comparison/acceptance belongs to independent QA and Gilbert. |
| B09 | New SSR/build-exclusion checks and all public browsers pass; public Phase 3 SSR remains blocked by historical specimen/tag discrepancy. |
| B10 | Fifteen migrations and six manifests checked; exact accepted DB/config/tests untouched. No real Auth/DB integration changed, so the accepted 110/92/11 suites were not unnecessarily repeated. |

## Defects investigated and disposition

- **Fixed:** native search inputs could consume Escape before dialog cancel. Explicit prevented Escape handling now closes the modal even with a nonempty search field.
- **Fixed:** a desktop navigation flag survived until a later dialog close and diverted focus to main. Only modal navigation now requests post-close route focus; ordinary closure restores its trigger.
- **Fixed:** initial focus selector used document order and chose the close button ahead of the intended search input. Explicit initial-focus priority is now used.
- **Fixed:** inherited global heading styling made the navy-panel heading black; the approved white heading is explicit and computed-color tested. Breadcrumb separator CSS was narrowed to its ordered list to avoid accidental task-list chevrons.
- **Fixed:** inherited public font links defeated a lab offline/no-provider assertion. Serve-only lab font isolation preserves production/public behavior and uses authentic licensed local Open Sans. The lab also points to the existing local SVG favicon to avoid an implicit missing favicon.ico request.
- **Fixed:** empty animation target lists and queued observer entries could warn or run after cleanup. Nonempty target guards and a disposed/connected check prevent this; the final browser run checks console warnings as failures. The lazy route now supplies a loading fallback.
- **Test setup corrected:** development selects needed explicit accessible names; a visually hidden loading label is checked as an attached announcement together with a visible busy skeleton, not as visible body text. No existing regression assertion was removed or weakened.
- **Environment:** the component SSR runner now uses an isolated Vite optimizer cache; shared-cache 504 Outdated Optimize Dep failures were reproduced before rendering and resolved by cache isolation/restarting only the owned test server. An interrupted session removed temporary driver/logs. Cached test tooling was restored; no project dependency beyond authorized GSAP was installed. One final test permission request timed out before execution and succeeded on its permitted retry.

### Open conditions requiring independent/owner follow-up

**PRESERVATION-01:** Phase 3's existing frozen-tag assertion fails at c734dbf itself: `specimen/index.html` and `specimen/specimen.css` have 21 insertions/21 deletions relative to `visual-specimen-v1.0` (institutional wording and stylesheet heading). This task has zero diff to those files. No tag/history, specimen or assertion was changed to hide it. Owner-authorized reconciliation of historical identity edits versus the freeze rule is required; this milestone cannot claim every inherited static gate passes.

**DEPENDENCY-01:** the authorized npm install/audit reported two high-severity findings in unchanged pre-existing `vite@8.3.0` and `source-map-js@1.2.1`; no GSAP finding was reported. Their versions equal c734dbf. No automatic/unrelated upgrade was made. Remediation needs separate dependency authorization and verification; no vulnerability waiver is implied.

Native 200% zoom, live screen-reader use, independent final visual review, real Auth/Edge/permission revocation integration and all hosted/provider/privacy/branding/recovery/hosting conditions remain unverified release gates. No WCAG compliance or complete administration workflow is certified by the component harness.

## Reproduction and QA handover

```sh
# Node 22.23.2; separately installed Playwright and existing Chrome
npm run verify
npm run dev -- --host 127.0.0.1 --port 5175 --strictPort
# In another terminal; use an available port and do not stop other servers:
npm run preview -- --host 127.0.0.1 --port 5176 --strictPort
node scripts/phase-5-3b-check.mjs
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs ADMIN_PRODUCTION_URL=http://127.0.0.1:5176 node scripts/phase-5-3b-browser.mjs
```

Run public SSR checks before browser work, or use an isolated browser-server cache as in the final verification. The component SSR runner has its own cache under `/tmp` to avoid optimizer interference. The SSR runner may need native process permission for its read-only Git/checksum children. Existing public runners use `BRANCH_TEST_URL` and the same Playwright module override. The browser script writes `/tmp/ieee-admin-screenshots` by default; copy verified captures into the evidence directory only after a completed run. See [evidence index](evidence/phase-5-3b/README.md), [desktop](evidence/phase-5-3b/1440.png) and [mobile](evidence/phase-5-3b/390.png). The cream laboratory controls are development tooling, not a new approved administration surface.

**Stop at Phase 5.3B independent QA.** Only the two checkpoint commits were created. B1–B6 code/evidence remain uncommitted. No push, deployment, hosted/live provider operation or remaining full administration screen implementation occurred.

## Final evidence collection and gate

[EXECUTED-CHECK] Persistent final results are in `docs/evidence/phase-5-3b/results.json`: twelve commands returned 0; the unchanged Phase 3 specimen-lock check returned 1. All final component SSR/browser checks, npm verify, other public SSR checks, all three public browser suites, checksums and whitespace returned 0. Eight current full-page PNGs, dimensions/hashes and raw command logs are preserved in the repository evidence directory so a later `/tmp` reset cannot erase them. Only the two owned test-server process groups were stopped by final cleanup; no other development/browser process was stopped.

Phase 5.3B is delivered for **independent QA with PRESERVATION-01 and DEPENDENCY-01 openly recorded**. It is not self-approved and no blanket all-regressions-pass claim is made. Gilbert's final visual acceptance, independent review and remaining production conditions are still required.

## Official owner closure — Phase 5.3B, December 10, 2026 (recorded December 11)

Gilbert Tuyambaze, Lead Developer & Web Architect, accepts and closes Phase 5.3B for local development with all recorded conditions preserved. **B1–B6 completed; ADM-B01–ADM-B10 independently accepted; eight responsive viewport tests passed; Concept B and exact GSAP component foundation accepted.** The [independent QA report](PHASE_5_3B_INDEPENDENT_VERIFICATION.md) remains unchanged. All fifteen database migrations and six checksum manifests, security guarantees and prior 110/92/11 database acceptance remain intact. **Final production-screen visual acceptance remains pending.**

Owner-authorized targeted remediation restores the exact historical public specimen from its original annotated tag without rewriting tags/history, while keeping current proposed university-wide application identity and accurate CST attribution separate. Targeted Vite/source-map security maintenance preserves GSAP 3.15.1 and localhost-only servers. [Closure/remediation evidence](PHASE_5_3B_CLOSURE_AND_REMEDIATION.md) records exact outcomes; remediation still requires independent re-verification, not implementer self-approval.

[Phase 5.3C master plan](PHASE_5_3C_ADMIN_SCREEN_IMPLEMENTATION_PLAN.md) is prepared for owner review only. Proposed C.1 specifications/design → C.2 implementation → C.3 independent acceptance does not bypass approved 5.4–5.7 backend/provider/release gates. No twelve-screen implementation, database change, tag rewrite, commit, push, hosted/provider operation or deployment is authorized here. Copilot remains strictly read-only QA.

# ADMIN-001 Overview — Implementation Report

**Date:** 2026-12-26. **Implementer:** Claude Opus, completing GPT Sol's interrupted work. **Status:** implementation complete for local development; **awaiting independent QA and Gilbert's approval.** This is implementer evidence, not acceptance.

## Outcome

GPT Sol's Overview, the Concept B shell and all B1–B6 components are preserved. The 110 files in the pre-interruption hash snapshot were unchanged when this work began, and the three existing administration suites passed on that code. A further probe found five defects those suites did not cover. All are fixed and now have regression tests.

| # | Defect found | Fix |
|---|---|---|
| 1 | With motion unavailable or failed, closing the drawer focused `main` instead of the menu button | Route focus no longer runs on drawer state (`AdminShell.tsx`) |
| 2 | Crossing 1024px with the drawer open dropped focus to `body` | Dialogs fall back to `main` when the opener is hidden or removed (`AdminDialog.tsx`); also covers access revoked while a dialog is open |
| 3 | No sign-out or account identity below 1024px (the rail is hidden) | The same account block now renders in the drawer (`AdminShell.tsx`) |
| 4 | "Try again" lost keyboard focus when it unmounted | Focus moves to the containing section (`States.tsx`) |
| 5 | Mobile brand link was 22px tall | 44px minimum (`admin.css`) |

Architecture corrections:

- `Overview` no longer hard-codes the development route. `basePath` and `onSignOut` are supplied by the caller; the harness passes `/__dev/admin`.
- `MotionProvider` now also supplies the dialog-motion setting, so a screen cannot wire one and forget the other.
- `vite.config.ts` has a build guard. Vite's `DEV` flag follows `NODE_ENV`, so a build host exporting `NODE_ENV=development` would have shipped the laboratory and its fixtures. That build now fails.

**Visible change for Gilbert to review:** the mobile drawer now shows name, role, assurance level and Sign out beneath the hubs. It reuses the approved rail block. See [mobile-drawer.png](evidence/admin-001/final-2026-12-26/screenshots/mobile-drawer.png).

## Requirement status

| Requirement | Evidence |
|---|---|
| Drawer focus and trapping | Three motion modes × Escape, close button, backdrop; wrap both ways; navigation; breakpoint change |
| Responsive | 320, 390, 640, 768, 1023, 1024, 1440, 1920px without page overflow |
| Permission-aware presentation | Role, MFA, lost-access and restricted tests; 15 permissions and 9 aal2 operations compared with the SQL contract |
| Loading, empty, error, unconfigured, restricted | Each state exclusive, with captures; no fixture data shown outside `populated` |
| GSAP lifecycle | Normal, unavailable, failed and reduced motion; repeated unmount leaves zero controllers and animations |
| Production isolation | Production module graph contains no `src/admin`, `src/dev` or GSAP module; development route absent from the preview build |

## Test results

[EXECUTED-CHECK] Node 22.23.2, installed Chrome with sandbox. Logs are in [final-2026-12-26](evidence/admin-001/final-2026-12-26/); earlier evidence was not overwritten.

| Check | Result |
|---|---|
| `npm run verify` (types, lint, build) | PASS |
| `admin-001-check.mjs` (new): contracts, boundaries, module graph | PASS |
| `admin-001-focus-browser.mjs` (new): seven focus and keyboard scenarios | PASS |
| `admin-001-browser.mjs`, `phase-5-3b-browser.mjs`, `phase-5-3b-check.mjs` (unchanged) | PASS |
| `design-system-check`, `phase-2/3/4-check`, `phase-2/3/4-browser` (unchanged) | PASS |
| `temporary-photography-browser.mjs` (unchanged) | **FAIL on full run**; see below |
| Six checksum manifests; `supabase/` against `c734dbf`; both checkpoint commits | Unchanged |

**Photography suite.** All 21 route and width checks passed, in the full run and again when split. The image-failure section timed out waiting for `networkidle` (10 s) in the full run and in all five split runs; run by itself afterwards, the same unmodified section passed 7 of 7. A separate timing probe measured one Google Fonts stylesheet at 6.9 s, while blocking the font hosts let every route settle in 1.2–2.3 s. The probe confirmed the correct fallback on all seven routes both ways. The cause is external font latency on public pages, which this work did not change.

The earlier `browser.log` in the parent evidence folder ends in a retry assertion failure. It predates the final code. Retry reloaded in 25 of 25 attempts before these fixes, and in all 10 keyboard attempts after them.

## Screenshots

In [screenshots](evidence/admin-001/final-2026-12-26/screenshots/): eight Overview widths, mobile drawer, task and search dialogs, four resource states, three access states and reduced motion. `components/` holds the eight component-workbench widths.

## Known limitations

- Data, identity and permissions are synthetic. Overview's wording is written for a preview and must be replaced when a live adapter arrives. Sign-out is disabled because no authentication adapter exists.
- Frontend permission checks control presentation only. The SQL comparison is static; the database suites were not rerun.
- "Pending tasks" and "Recent activity" count the same fixture records.
- The shell matches hub routes exactly, so a nested route would currently be titled Overview. See the integration direction, step 1.
- Focus moves to `main` on first load, which draws the focus outline seen in captures. This is accepted Phase 5.3B behaviour, left unchanged.
- [UNVERIFIED-ENV] Native 200% zoom, high contrast, real screen readers and browsers other than Chrome were not tested.

## Recommended next steps

1. Independent QA of this increment, then Gilbert's decision, including the drawer change.
2. Carbon completes Batch 01. Carbon was updating Batch 01 during this session. The two overflows recorded by QA (ADMIN-011 at 1024px, ADMIN-013 at 320px) were present at first and gone after Carbon's change. [EXECUTED-CHECK] All three pages now have no document overflow at the eight widths. Only overflow was checked; full review waits until Carbon declares the batch ready.
3. Decide whether to self-host Open Sans on the public site. It would remove the font delay and make the photography suite reliable.
4. Agree the [integration direction](ADMIN_ENGINEERING_INTEGRATION_DIRECTION.md) before any ADMIN-002–013 code.

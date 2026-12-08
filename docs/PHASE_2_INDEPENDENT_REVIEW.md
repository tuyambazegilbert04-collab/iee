# IEEE Univ-Rwanda — Independent Phase 2 Engineering and Browser Review

**Review date:** 2026-12-06
**Implementation commit:** `0b1fc03`
**Active branch:** `feat/ieee-redesign`
**Baseline:** `visual-specimen-v1.0`
**Decision:** **CHANGES REQUIRED**

## Executive result

The Phase 2 routing, public page catalog, search implementation and static regression structure are substantially functional. All six legacy hashes redirect canonically, direct routes render one `<h1>` and the shared footer, the 404 is in-app, and search returns and dismisses through its close control.

Two shell-level browser defects require remediation before Phase 3:

1. Escape did not close or restore focus for the search or navigation dialogs in Chromium; the dialog remained open and `document.body.style.overflow` remained `hidden`.
2. Browser Back/Forward navigation changed the route but did not leave focus on `#main-content`, so keyboard/screen-reader users do not reliably enter the new route.

Because these defects affect shared routing and modal accessibility in the Phase 2 shell, Phase 3 should not begin until they are corrected and rechecked.

## Repository and implementation context

[EXECUTED-CHECK]

- Active branch is exactly `feat/ieee-redesign`; `feat/iee-redesign` is not present as a branch discrepancy. The implementation report's branch spelling is consistent.
- Commit `0b1fc03` implements the institutional shell, routing, public pages, search, footer and `_redirects`.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run verify`, `node scripts/design-system-check.mjs`, `node scripts/phase-2-check.mjs` and `git diff --check` pass.
- The approved specimen files have no diff against the tag target. `visual-specimen-v1.0` resolves to `6d9b89a3b2850fe3c3176608c8396b6da760c7c1`.
- The post-commit worktree contains unrelated/parallel attribution and documentation edits; production source is not modified by this review.
- The worktree preserves `.env.example` changes. No Supabase source or database migration diff was found in the Phase 2 implementation review.
- The production build excludes `src/dev/` and the design-system reference. The 0b1fc03 build emitted a 109.72 kB gzip JS bundle and 6.93 kB gzip CSS bundle.

The post-commit worktree is not fully identical to commit `0b1fc03`: attribution files and several implementation-report documents are dirty. This review did not overwrite or stage those changes.

## Browser routing evidence

[EXECUTED-CHECK]

Direct Chromium navigation verified:

- `/`, `/about`, `/leadership`, `/communities`, `/events`, `/news`, `/gallery`, `/projects`, `/research`, `/opportunities`, `/membership`, `/resources`, `/contact`, `/search`, `/unknown-phase-two`
- Each route produced one `<h1>`, `main#main-content` and a footer.
- Unknown routes rendered `Page not found`.
- `/events` displayed `Upcoming events`, `No upcoming events are listed.` and documented past activities.
- `/news` retained separate news/photo-report content rather than hiding its own page.
- `/contact` provided campus and official IEEE support content with no live direct-write form.

All six legacy hashes remapped and remained canonical after reload:

| Hash | Result |
|---|---|
| `#home` | `/` |
| `#about` | `/about` |
| `#team` | `/leadership` |
| `#events` | `/events` |
| `#updates` | `/news` |
| `#contact` | `/contact` |

Browser sticky-header state changed to solid after scrolling beyond 20px. The transparent/solid shell styling matches the approved shell direction.

## Search evidence

[EXECUTED-CHECK]

The search dialog:

- Opens with focus on `#drawer-query`.
- Returns three relevant results for `zipline`.
- Displays `No results found.` for `nothingmatchesxyz`.
- Displays the empty-query prompt after clearing.
- Dismisses correctly with the close button and restores focus to `Search the site`.
- Preserves body scrolling after close-button dismissal.
- Uses only checked-in public/catalog content and no unpublished or development-only records.

Actual Escape-key dismissal failed in Chromium. The search and navigation dialogs remained open and body overflow remained `hidden`.

## Navigation and dialog defects

| ID | Severity | Evidence | Required resolution |
|---|---|---|---|
| P2-01 | High | At Chromium desktop and 320px, pressing Escape left both menu/search dialogs open, with `body.style.overflow === "hidden"` and focus trapped on a dialog control. Close buttons work and restore the trigger. | Add a verified native/dialog cancellation state transition that calls the same close cleanup path, restores trigger focus, and releases body scroll. |
| P2-02 | Medium | Browser Back/Forward changed `/` <-> `/events` but `document.activeElement.id` was empty and the active element was outside `#main-content`. | On every pathname change, including history traversal, move focus to `#main-content` without breaking scroll restoration or valid fragment targets. |

P2-01 is the higher-severity finding because it prevents normal dismissal and keeps background scrolling locked.

## Responsive and visual evidence

[EXECUTED-CHECK]

- Chromium direct route DOM/snapshot checks passed for Home, Events, Gallery, Search, Contact and 404.
- Desktop and mobile views exposed the utility bar, working text identity, search/menu tools and four-column footer sitemap.
- The committed shell uses the approved IEEE blue/navy/white/muted colors, 45-degree utility and architectural motifs, and fluid containers.
- Full-width 320/390/768/1024/1440/1920 measurement was limited by the browser session retaining a non-100% device scale state. It would be invalid to claim clean six-width numbers from those contaminated measurements.
- The separate Phase 2 Playwright runner could not be executed because no Playwright module is installed in this workspace and the requested runner defaults to `playwright`; no dependency was installed.

[NOT EXECUTED]

- Six-width Chromium screenshot matrix and exact document-width assertions
- Native 200% browser zoom
- Real screen-reader announcements
- External destination reachability
- Deployed host rewrite behavior

## Regression evidence

[EXECUTED-CHECK]

- Phase 1 Phase 2 static verification passed.
- Tracked Phase 1 and Phase 2 SSR/route/search/history groups passed.
- Phase 2 direct router, 404, search catalog and in-memory history passed.
- Phase 1 specimen/focus/spacing source protections remain intact.
- No development reference route or tool output is present in the production build.

## Phase 3 readiness

**CHANGES REQUIRED**

Phase 3 must not begin until P2-01 and P2-02 are remediated and independently rechecked. Native zoom and screen-reader verification are release requirements but not blockers for a design-shell correction cycle. The remaining public-page implementation in Phase 4 remains separate.

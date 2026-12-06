# Phase 2 targeted shell remediation

**Status:** Corrections verified by the implementer. Independent recheck pending. Phase 3 remains unauthorized.

| Finding | Investigation | Correction |
| --- | --- | --- |
| P2-01 · Escape and scroll lock | Copilot reported both dialogs remaining open after Escape. The original handler prevented native cancellation and called a separate manual close path. An isolated clean Chrome run of `0b1fc03` closed both dialogs and restored focus and scroll, so the specific historical failure and browser conditions could not be reproduced. The implementation weakness was that native closure itself had no React reconciliation. | Let the browser perform its default Escape action and reconcile state from `onClose`. Close controls and route changes use native `close()`. The open-state effect holds and restores the previous body overflow and also cleans up on unmount. Capture the actual trigger, restore it on dismissal where visible, and skip explicit trigger restoration during navigation. |
| P2-02 · Back/Forward focus | The old layout effect focused main synchronously alongside modal cleanup and routing. That made focus timing dependent on when the navigation was observed. Full-document navigation is a separate case and is not used to test SPA history focus. | Focus main on the next frame after a committed pathname change, after dialog cleanup and scroll restoration. Use `preventScroll` and cancel superseded focus work. Query-only, hash-only, and initial direct loads do not move focus to main. Existing route titles, announcements, and history scroll restoration are retained. |
| Homepage CTA interception | Reproduced cleanly after start-aligned `scrollIntoView()`: at 320, 390, 768 and 1024px the CTA was placed around y=0 under the sticky utility row. Hit testing returned header elements. This reproduced without zoom contamination. | Apply the measured sticky-header scroll clearance to hero action links. Preserve hit testing, z-index, transparent header and sticky solid state. |

## What was verified

[EXECUTED-CHECK] Playwright 1.61.1 with system Google Chrome, a fresh context, and Chromium sandbox enabled. The committed runner passed the six legacy redirects and refreshes, repeated Escape dismissal across both drawers, explicit and native programmatic closure, scroll unlock, trigger focus, resize while open, route navigation with a drawer open, client-side Back/Forward main focus, and query-only search input focus. It verified sticky-header transition, CTA hit testing after start-aligned scroll, unforced CTA clicks, Enter activation, and restored history scroll at 320, 390, 768, 1024, 1440 and 1920 CSS pixels with visual scale 1. Home, Events, Gallery and Search passed document-width checks across those six widths.

[EXECUTED-CHECK] Node 22.23.2 `npm run verify` ran typecheck, lint and build. Design system and Phase 2 regression scripts passed (six and four groups respectively). The working-tree direct-route checks included the existing clickable developer footer. Git whitespace and specimen checks passed. Existing developer files, README and Copilot's original review were preserved. No database or environment template changes were made.

## Independent recheck

Main files: `src/app/AppLayout.tsx`, `src/app/shell.css`, and `scripts/phase-2-browser.mjs`. Use the authorized branch and a fresh Chrome context. With no local Playwright installation, install it outside the repo and point the runner at it:

```bash
nvm use
qa_dir=$(mktemp -d)
npm install --prefix "$qa_dir" --no-save playwright@1.61.1
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

In another terminal, with the same `qa_dir` path and Node version:

```bash
PLAYWRIGHT_MODULE=/absolute/path/to/qa_dir/node_modules/playwright/index.mjs node scripts/phase-2-browser.mjs
```

Native 200% browser zoom, screen-reader behavior, deployed host rewriting and independent approval remain open. The full developer profile stays in the About phase. Review the working tree or apply the existing attribution changes separately if checking the focused remediation commit in isolation.

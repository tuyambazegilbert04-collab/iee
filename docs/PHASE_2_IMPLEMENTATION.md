# Phase 2 implementation — institutional shell, routing and search

**Branch:** `feat/ieee-redesign` · **Baseline:** `visual-specimen-v1.0`

**Status:** Implementation submitted for independent browser QA. Gilbert authorized Phase 2 after approving Phase 1. Phase 3 is outside this change.

## What is implemented

- `src/main.tsx`, `src/App.tsx`, and `src/app/routes.tsx` initialize a React Router browser router with direct URLs, an in-shell 404 and an error boundary. The six root legacy hashes replace the current history entry with the canonical route. Same-page fragments remain available for activity links and skip navigation. The router restores scroll by history entry. AppLayout focuses main on path changes; route metadata sets the title and description and a live region announces the title.
- `src/app/AppLayout.tsx` and `src/app/shell.css` use the approved tokens and shared primitives for the utility strip, working text identity, four navigation groups, translucent hero header, sticky solid state, menu and search dialogs, breadcrumbs, and white institutional footer. Native modal dialogs provide browser focus containment and Escape handling, with explicit scroll lock and trigger focus restoration. The homepage is a modest shell demonstration with a photo and split hero panel. The full editorial homepage remains Phase 3.
- `src/app/content.ts` is the common catalog for links, navigation, editorial activity references and search. Search returns published page, past activity, photo recap and resource results from checked-in sources. Resource and activity hits point to their relevant on-page anchors. The static index can be replaced with a published-content provider later; it performs no remote queries today.
- `src/app/PublicPages.tsx` migrates the mission and vision, the six leadership roles with neutral placeholders, and 12 photographs. Events and News show documented activities in distinct views. Existing unconfirmed scheduled entries, outdated calls to action and unverified portraits stay unpublished. Projects offers an IEEE resource guide while individual entries await verification.
- Contact is reachable and offers campus information and official IEEE account support. The legacy direct-write form stays unpublished under Content Governance §4.2, and the unconfirmed inbox is not presented as monitored. No fabricated social accounts, branch legal policy or logo are published. The footer links to IEEE's own policy pages. The local seal image remains on disk and is no longer the favicon.
- `public/_redirects` supports direct-link fallback on compatible static hosts, including Netlify and Cloudflare Pages. Vite also handles development and preview fallback. Configure an equivalent rewrite if another host is selected. The in-app 404 is a client view served through the SPA's HTTP 200 rewrite.

## Verification and Copilot handoff

Run on the pinned Node version:

```bash
nvm use
npm run typecheck
npm run lint
npm run build
npm run verify
node scripts/design-system-check.mjs
node scripts/phase-2-check.mjs
git diff --check
```

The route regression script uses the real router in memory for the legacy mapping, direct rendered pages, search and history. It is not a browser test. The optional host Playwright script checks direct access, refresh, history, keyboard and dismissal, scroll lock, search, navigation and overflow at 320, 390, 768, 1024, 1440 and 1920px.

1. Run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` in a host terminal.
2. Using an existing Playwright installation, run `node scripts/phase-2-browser.mjs`. If the package is outside this workspace, set `PLAYWRIGHT_MODULE` to its absolute module entry. Set `BRANCH_TEST_URL` if the server address differs, or `CHROME_PATH` if Chrome is outside the default location. The runner retains the Chromium sandbox.
3. Check the Phase 1 reference at `/?dev=design-system` using the existing browser helper after real Tab navigation. Inspect menu focus order and visually compare the homepage header and footer to `/specimen/index.html`. Test native browser zoom at 200% and real screen-reader behavior for dialog interactions, route focus, announcements and dynamic search. Check external redirects, authorization of public photos, inbox ownership and the production host rewrite before release.
4. Record the browser/version, tested URL, viewport, method and result. Request approval only after Copilot or another independent reviewer has evaluated the evidence.

The implementation commit is discoverable with `git log -1 --format=%h -- docs/PHASE_2_IMPLEMENTATION.md`. The previous browser and final review records were committed separately as `94a570d`.

### Executed results

[EXECUTED-CHECK] The static commands above passed, including six Phase 1 regression groups and four Phase 2 groups. [EXECUTED-CHECK] A host Chrome smoke test through CDP verified all six legacy mappings and refreshes, back/forward, sticky header transition, Escape, search result routing and focus, the 320px expandable menu/scroll lock and the 404. Home, Events, Gallery and Search each met document scroll width ≤ client width at all six required widths.

[UNVERIFIED-ENV] The committed Playwright runner is submitted for Copilot's independent environment. No Playwright run, independent visual comparison, native browser 200% zoom, screen-reader or deployed rewrite claim is made here.

### Developer acknowledgment

Gilbert Tuyambaze is the project’s Lead Developer & Web Architect. The shared footer links to his portfolio using the centralized developer record. The full About page profile remains scheduled for Phase 4. See [project contributors](../CONTRIBUTORS.md) for responsibilities and Git attribution policy.

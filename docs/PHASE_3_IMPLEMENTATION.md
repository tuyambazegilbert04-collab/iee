# Phase 3 Implementation — Production Homepage (`/`)

**Date:** 2026-12-07
**Branch:** `feat/ieee-redesign`
**Visual Baseline:** `Master Visual Specimen v1.0` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`, tag `visual-specimen-v1.0`; [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md))
**Implementer:** Gemini Carbon (Primary Implementation Engineer)
**Status:** **IMPLEMENTED — SUBMITTED FOR INDEPENDENT GPT REVIEW & COPILOT BROWSER VERIFICATION**

---

## 1. Scope & Architectural Summary

Phase 3 replaces the temporary two-section Phase 2 shell placeholder on `/` with the complete 10-section production homepage aligned with **`Master Visual Specimen v1.0`**, official IEEE digital design patterns (`https://www.ieee.org/`), [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), and [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md).

### Production Files Created & Updated
- [`src/app/HomePage.tsx`](../src/app/HomePage.tsx) — Modular production homepage implementing Sections 1–9 above the shared [`AppLayout.tsx`](../src/app/AppLayout.tsx) global footer (Section 10).
- [`src/app/homepageData.ts`](../src/app/homepageData.ts) — Single-source-of-truth static homepage content catalog typed against [`src/types/design-system.ts`](../src/types/design-system.ts) and [`src/types/governance.ts`](../src/types/governance.ts).
- [`src/app/homepage.css`](../src/app/homepage.css) — Centralized token-driven homepage layout rules with single consolidated `@media (max-width: 1024px)` and `@media (max-width: 768px)` reflow blocks.
- [`src/components/ui/SmartLink.tsx`](../src/components/ui/SmartLink.tsx) + internal link integration in [`Button.tsx`](../src/components/ui/Button.tsx), [`TextLink.tsx`](../src/components/ui/TextLink.tsx), [`FeatureCard.tsx`](../src/components/ui/FeatureCard.tsx), and [`EditorialCard.tsx`](../src/components/ui/EditorialCard.tsx) — Uses `useInRouterContext()` + React Router `<Link>` for internal `/...` paths inside `<RouterProvider>` (preserving SPA route focus, `ScrollRestoration`, and history traversal) while falling back to native `<a>` outside router context (`/?dev=design-system` and `scripts/design-system-check.mjs`) and for external URLs. `src/components/ui/index.ts` retains its exact 19 public exports.
- [`index.html`](../index.html) & [`src/app/shell.css`](../src/app/shell.css) — Migrated `Open Sans` (`300`, `400`, `600`, `700`, `italic`) from render-blocking CSS `@import` to an earlier-discovered head `<link rel="stylesheet">` with preconnect hints (the stylesheet remains render-blocking) per [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) §2.2, and extended `scroll-margin-top` coverage to all anchored homepage sections and interactive primitives.
- [`src/app/PublicPages.tsx`](../src/app/PublicPages.tsx), [`src/app/content.ts`](../src/app/content.ts), & [`src/App.tsx`](../src/App.tsx) — Re-exported the production `HomePage`, imported `homepage.css`, and indexed global IEEE societies and student opportunities into site search.
- [`scripts/phase-3-check.mjs`](../scripts/phase-3-check.mjs) & [`scripts/phase-3-browser.mjs`](../scripts/phase-3-browser.mjs) — Automated SSR/governance regression suite and multi-viewport Chromium Playwright verification + full-page screenshot runner (plus [`scripts/phase-2-browser.mjs`](../scripts/phase-2-browser.mjs) updated to match the approved specimen `<h1>`).

---

## 2. Implemented Homepage Sections & Governance Mapping (`[APPROVED-SPECIMEN]` + `[SOURCE-OBSERVED]`)

| # | Section (`id`) | Surface & Geometry | Primitives & Visual Treatment | Content Governance Rule Applied |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Immersive Institutional Hero** | `#101929` fallback + full-bleed photo (`16:10` stacked `<=768px`), `45°` bottom-right chamfer | `Section`, `Container`, `ContentPanel variant="hero-split"` (`#131157` + `#FFFFFF`), `TextLink`, static-first manual `Photo 1 / 2 · Switch` | `IR-06`: Zero `setInterval` autoplay; `fetchPriority="high"` on first authentic photo (`INDUSTRIAL VISIT1.jpg`, `2048×1366`) toggling manually to `TECHX1.jpg` (`800×500`). |
| **2** | **Happening Across Our Student Branch** (`#happening`) | `#F4F4F5` (`muted`), top `overlap` cyan line, `45°` bottom-right chamfer | `SectionHeading`, `.ds-grid-3`, 3 `FeatureCard`s (`rgba(29,77,143,0.92)` overlay + `#FAE043` gold kickers), `Button`s | `IR-02`: Stale April/May 2026 `"Registration open"` fixtures omitted; displays 3 documented branch/regional activities (`TechX Rwanda`, `Zipline Muhanga`, `Campus Forums`) linking to `/events#<id>`. |
| **3** | **Find Your Path at IEEE** (`#about-pathways`) | `#FFFFFF` (`white`), top `overlap` cyan line | `SectionHeading`, `AudienceTabs` (`5fr : 7fr` vertical `tablist`, inline SVG `45°` cyan connector, `#131157` navy `tabpanel`) | 4 verified engagement pathways (*Students*, *Researchers*, *Technical Communities*, *Faculty & Industry*) with roving `tabIndex` and `ArrowUp`/`Down`/`Home`/`End` keyboard support. |
| **4** | **Latest Innovations** (`#innovations`) | `#FFFFFF` (`white`), top `inset` cyan line | Split `SectionHeading` + `Button`, `.ds-grid-innovations` (`1.5fr : 1fr : 1fr` desktop, `2`-col lead-spanning tablet, `1fr` mobile), 3 `#FEEECC` cream `EditorialCard`s | Zero fabricated student projects; showcases verified Univ-Rwanda technical focus domains (*Computing & AI*, *Communications & IoT*, *Embedded & Aerial Systems*) backed by `TECHX4.jpg`, `START1.jpg`, `INDUSTRIALVISIT3.jpg`. |
| **5** | **Technical Communities** (`#communities`) | `#F4F4F5` (`muted`), top `inset` cyan line, `45°` bottom-right chamfer | Split `SectionHeading` + `Button`, `.ds-grid-4` bordered `ContentPanel`s + `.ds-grid-2` Regional & Navy Governance panels | `CONTENT_GOVERNANCE.md` §2.2: Explicitly distinguishes **Global IEEE Communities** (`Computer Society`, `ComSoc`, `PES`, `SIGHT`) and **Regional Ecosystem Collaborations** from local chapters (`0` unconfirmed local chapters claimed). |
| **6** | **Membership & Professional Opportunities** (`#membership`) | `#FFFFFF` (`white`), top `overlap` cyan line | Centered `SectionHeading`, `.ds-grid-2` Campus vs. Global IEEE Navy panel (`IEEEXtreme`, `Student Programs`, `WIE`), 3 outlined pill `Button`s | `IR-12`: Clear distinction between campus branch participation and official IEEE Student Membership via canonical `https://www.ieee.org/membership/join` (`rel="noopener noreferrer"`). |
| **7** | **Leadership** (`#leadership`) | `#F4F4F5` (`muted`), top `inset` cyan line, `45°` bottom-right chamfer | Split `SectionHeading` + `Button`, `3×2` / `2×3` / `1×6` `.home-leadership-grid` of 6 `ProfilePlaceholder` cards | `IR-03`: All 6 Executive Committee roles (*Chairman*, *Vice Chairman*, *Secretary*, *Treasurer*, *Webmaster*, *Media Lead*) render dignified neutral placeholders; zero quarantined robot/watermarked/unconsented files imported; zero invented names. |
| **8** | **Community Gallery** (`#gallery`) | `#FFFFFF` (`white`), top `overlap` cyan line | Split `SectionHeading` + `Button`, `.ds-grid-2` photo cards with `16:10` `ImageFrame` (`TECHX2.jpg`, `TECHX3.jpg`, `START 2.jpg`, `START5.jpg`) & `CategoryLabel` | Uses authentic checked-in `src/GALLERY/` images with exact intrinsic `width`/`height` dimensions, lazy loading, and verified scene captions. |
| **9** | **Institutional Call to Action** (`#cta`) | `#FFFFFF` (`white`), top `inset` cyan line + `#131157` navy banner + bottom vertical cyan bridge | `ContentPanel variant="navy"` (`.home-cta-banner`), inverse outlined pill `Button`s (`/contact`, `/about`), `ArchitecturalDivider variant="vertical"` | Connects campus collaboration inquiries safely to `/contact` and `/about` without exposing unvalidated direct-write forms (`IR-04`). |
| **10** | **Shared Institutional Footer** | `#FFFFFF` (`white`) beneath full-width `1px` `#2AB5E8` horizontal cyan rule | Shared `Footer` in `src/app/AppLayout.tsx` (4-category sitemap, working text identity, IEEE policy links) | Preserves global developer attribution (`Designed & developed by Gilbert Tuyambaze` → `https://tuyambaze-gilbert.vercel.app/`, [`src/app/developer.ts`](../src/app/developer.ts), [`CONTRIBUTORS.md`](../CONTRIBUTORS.md), [`README.md`](../README.md)). |

---

## 3. Executed Verification Results (`[EXECUTED-CHECK]`)

All verification commands were executed on **Node.js `v22.23.2`** (`npm@10.9.8`):

1. **Static Toolchain & Production Bundle Gates (`[EXECUTED-CHECK]`):**
   - `npm run typecheck` (`tsc -b --pretty false`): **PASS** (`0` errors).
   - `npm run lint` (`oxlint -c .oxlintrc.json src vite.config.ts`): **PASS** (`0` warnings, `0` errors across `39` files).
   - `npm run build` (`tsc -b && vite build`): **PASS** (`dist/assets/index-DxMoJtd8.css` `40.93 kB` / `7.64 kB` gzip; `dist/assets/index-DNTCUGoH.js` `377.52 kB` / `116.50 kB` gzip; `0` quarantined portraits/logos or `src/dev/` modules emitted).
   - `npm run verify`: **PASS**.
   - `git diff --check`: **PASS** (`0` whitespace issues).
   - `git diff visual-specimen-v1.0 -- specimen/index.html specimen/specimen.css`: **PASS** (`0` modifications to locked `v1.0` specimen baseline).
2. **SSR & Governance Regression Suites (`[EXECUTED-CHECK]`):**
   - `node scripts/design-system-check.mjs` (Phase 1 — 6 groups, 19 UI exports): **PASS**.
   - `node scripts/phase-2-check.mjs` (Phase 2 — legacy hash redirects, all routes single `<h1>`, search catalog, footer developer attribution, router history): **PASS**.
   - `node scripts/phase-3-check.mjs` (Phase 3 — 10 homepage sections in natural DOM sequence, portrait/logo quarantine, stale-event & legacy-join exclusion, 4-tier community classification, ARIA tab/panel reciprocity, explicit `width`/`height`/`alt` on all 11 homepage images, internal route resolution, specimen baseline lock): **PASS**.
3. **Live Chromium Playwright Browser Runners & Multi-Viewport Reflow Matrix (`[EXECUTED-CHECK]`):**
   - Browser: Host Google Chrome via Playwright `1.61.1` with `chromiumSandbox: true` at visual scale `1`.
   - `node scripts/phase-2-browser.mjs`: **PASS** (all 6 legacy hashes + reloads, sticky header transition, Escape/close-button dialog lifecycle, scroll-lock cleanup, trigger focus restoration, SPA Back/Forward `#main-content` focus & scroll restoration, unforced + keyboard Hero CTA hit-testing across `320`–`1920px`, 320px navigation drawer, 404).
   - `node scripts/phase-3-browser.mjs`: **PASS** (computed desktop tokens `Open Sans` weight `300`, `#131157` navy, `#FEEECC` cream, `#F4F4F5` muted, `#2AB5E8` cyan hairline, `9999px` pill radius; static-first hero & manual `Photo 1 / 2 · Switch` toggle; `AudienceTabs` `ArrowDown`/`Home` roving focus; SPA card/CTA navigation & `#main-content` focus; zero broken images; unobstructed CTA hit-testing).
   - **Measured Document Width Matrix (`visualViewport.scale === 1`):**

| Viewport Width | `innerWidth` | `clientWidth` | `scrollWidth` | Broken Images | Result |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **320px** (narrow mobile) | `320` | `320` | `320` | `0` | **PASS** |
| **390px** (mobile) | `390` | `390` | `390` | `0` | **PASS** |
| **640px** (`1280px` @ `200%` reflow eq.) | `640` | `640` | `640` | `0` | **PASS** |
| **768px** (tablet) | `768` | `768` | `768` | `0` | **PASS** |
| **1024px** (laptop / tablet landscape) | `1024` | `1024` | `1024` | `0` | **PASS** |
| **1440px** (standard desktop) | `1440` | `1440` | `1440` | `0` | **PASS** |
| **1920px** (wide desktop) | `1920` | `1920` | `1920` | `0` | **PASS** |

4. **Visual Comparison Against `Master Visual Specimen v1.0` (`[EXECUTED-CHECK]`):**
   - Full-page Chromium screenshots of production `/` (`320px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`) were visually compared side-by-side against fresh `1440px` and `390px` captures of `/specimen/index.html`.
   - Verified alignment across translucent-over-hero utility & main header, Zipline hero composition with unobstructed student faces, lower-left `#131157` + `#FFFFFF` split card, bottom-right `Photo 1 / 2 · Switch` control, `45°` bottom-right section chamfers, centered/overlap `1px` `#2AB5E8` cyan connectors, 3-column blue overlay cards with `#FAE043` kickers, `5fr : 7fr` `AudienceTabs` with `45°` cyan SVG connector, `1.5fr : 1fr : 1fr` `#FEEECC` cream innovation grid, uniform neutral officer placeholders, deep-navy collaboration banner, vertical-to-horizontal cyan footer bridge, and 4-column white institutional footer.

---

## 4. Technical Handoff for GPT & Browser Verification Handoff for Copilot

### 4.1 Independent Review Handoff for GPT
1. Verify [`src/app/HomePage.tsx`](../src/app/HomePage.tsx), [`src/app/homepageData.ts`](../src/app/homepageData.ts), [`src/app/homepage.css`](../src/app/homepage.css), and [`src/components/ui/SmartLink.tsx`](../src/components/ui/SmartLink.tsx) against [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md), [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), and [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md).
2. Confirm `specimen/index.html` and `specimen/specimen.css` remain untouched (`git diff visual-specimen-v1.0 -- specimen/`) and `src/components/ui/index.ts` preserves its 19 Phase 1 public exports.
3. Confirm developer attribution files ([`src/app/developer.ts`](../src/app/developer.ts), [`CONTRIBUTORS.md`](../CONTRIBUTORS.md), [`README.md`](../README.md), and footer credit in [`src/app/AppLayout.tsx`](../src/app/AppLayout.tsx)) remain intact while the full clickable **Website Design & Development** profile card remains scoped to `/about` in Phase 4.

### 4.2 Reproducible Browser QA Commands for Copilot
```bash
export PATH="/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH"
npm run verify
node scripts/design-system-check.mjs
node scripts/phase-2-check.mjs
node scripts/phase-3-check.mjs
git diff --check

# Start local dev server in Terminal 1:
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort

# Execute Chromium Playwright runners in Terminal 2:
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_PATH=/usr/bin/google-chrome node scripts/phase-2-browser.mjs
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROME_PATH=/usr/bin/google-chrome node scripts/phase-3-browser.mjs
```

### 4.3 Tracked `[UNVERIFIED-ENV]` Release Gates
- Native browser menu `200%` zoom verification (`Ctrl/Cmd + +` in interactive desktop Chrome/Firefox, distinct from `640px` viewport reflow).
- Real assistive-technology screen-reader session (NVDA / VoiceOver / Orca) across `AudienceTabs`, `Photo 1 / 2 · Switch`, modal dialogs, and route transitions.
- Live external destination reachability (`ieee.org/membership/join`, society URLs, developer portfolio) and production static-host SPA rewrite verification.
- Pending institutional confirmations from Gilbert (`IR-02`, `IR-03`): official IEEE Student Branch graphic lockup, UR seal co-branding permission, current officer full names & portrait consents, and `ieeeursb@ur.ac.rw` active monitoring.

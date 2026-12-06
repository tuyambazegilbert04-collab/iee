# IEEE UR-CST Student Branch — Quality Assurance & Audit Report

**Stage:** Phase 0 Baseline Verification (Actual Measured Results)  
**Date:** 2026-12-06  
**Policy:** Zero fabricated Lighthouse or benchmark numbers; all metrics below were executed directly against `/home/gilbert/Documents/Project/iee`.

---

## 1. Baseline Build, Typecheck & Lint Results (`Phase 0`)

| Check | Command Executed | Result | Actual Recorded Output & Notes |
| :--- | :--- | :--- | :--- |
| **TypeScript (`tsc`)** | `npx tsc -b --pretty` | **PASS (`0` errors)** | Clean exit code `0` across `tsconfig.app.json` and `tsconfig.node.json` (`typescript@~6.0.2`). |
| **Scoped Source Lint** | `npx oxlint src` | **PASS (`0` errors, `0` warnings)** | `Finished in 27ms on 3 files with 96 rules using 4 threads.` |
| **Default `npm run lint`** | `npm run lint` (`oxlint`) | **DEFECTIVE CONFIG** | Exits `0` after **`38.3s`**, scanning `3,031` files inside `node_modules/` and emitting **`20,252` warnings** because `.gitignore` and `.oxlintrc.json` are missing. |
| **Vite Build (System Node)** | `npx vite build` (`Node v18.19.1`) | **FAIL (Env Mismatch)** | `SyntaxError: The requested module 'node:util' does not provide an export named 'styleText'` inside `rolldown` (`vite@8.3.0` requires Node `>=20.19` / `22.12+`). |
| **Vite Build (NVM Node 22)** | `/home/gilbert/.nvm/versions/node/v22.23.2/bin/node ./node_modules/vite/bin/vite.js build` | **PASS (`1.11s`)** | `1,937` modules transformed cleanly. |
| **Local Preview Smoke Test** | `vite preview` on `http://127.0.0.1:4179/` | **PASS (`HTTP 200`)** | Served built `index.html` (`468` bytes) cleanly. |

---

## 2. Baseline Production Bundle & Asset Payload (`vite v8.3.0`)

| Output Artifact | Raw Size | Gzip Size | Assessment |
| :--- | :--- | :--- | :--- |
| `index.html` | `0.46 kB` | `0.30 kB` | Missing SEO description, Open Graph, canonical, and font preconnects. |
| `assets/index-CMg-mx5g.css` | `19.17 kB` | `4.84 kB` | Contains render-blocking Google Fonts `@import` and duplicate media queries. |
| `assets/index-EjesCrav.js` | `243.22 kB` | `75.91 kB` | Monolithic single chunk (React 19 + `@supabase/supabase-js` + `lucide-react`). Needs route-level code splitting in Phase 2. |
| `assets/logo-xNEBMzNj.PNG` | **`881.81 kB`** | — | **Critical payload bloat**: `1774×887` uncompressed PNG downloaded immediately as both `<link rel="icon">` favicon and `32px`-tall navbar image. |
| `assets/vice chairman-Ci39fVp1.png` | `538.75 kB` | — | Unverified `1254×1254` portrait lacking `loading="lazy"`. |
| Imported Gallery/Team Photos (11 files) | `1,401.29 kB` total | — | Range `12.36 kB`–`215.03 kB`; two files (`secretary`, `treasurer (2)`) are unauthorized stock robot graphics. |

*(Note: 5 additional gallery photos in `src/GALLERY/`, including `START3.jpg` at `971.2 KB` and `INDUSTRIAL VISIT1.jpg` at `968.6 KB`, are currently unimported and will require lazy loading and proper sizing when integrated in Phases 3–4.)*

---

## 3. Baseline Functional Navigation Audit (Current Prototype)

| Hash Route | Intended Section | Actual Behavior in `src/App.tsx` + `src/App.css` | Status |
| :--- | :--- | :--- | :--- |
| `#home` (default) | Full landing page | Displays all 6 sections reordered via CSS `order: 0..5`; Hero lacks CTAs and carousel pause button; DOM order starts at `#team` instead of `#home`. | **PARTIAL (A11y/UX defects)** |
| `#about` | About section | Displays `.intro-section` only. | **PASS** |
| `#team` | Executive Committee | Displays `.team-section` only; shows 2 stock robot images (1 Vecteezy-watermarked), 1 unverified flag portrait, and 0 officer names. | **CONTENT FAIL** |
| `#events` | Events section | **Hides `.events-section`** (`src/App.css:92`) and displays `.updates-section` + `.contact-section` instead. | **FAIL (`BUG-02`)** |
| `#updates` | Updates section | **Hides `.updates-section`** (`src/App.css:91`) and displays `.events-section` + `.contact-section` instead. | **FAIL (`BUG-02`)** |
| `#contact` | Contact form | **Hides every single section in `<main>`** (`src/App.css:91–94`), rendering an empty blank screen whenever any `#contact` link/CTA is clicked. | **CRITICAL FAIL (`BUG-01`)** |

---

## 4. Baseline WCAG 2.2 AA & SEO Compliance Matrix

| Criterion | Standard | Baseline Status | Planned Remediation Phase |
| :--- | :--- | :--- | :--- |
| **1.1.1 Non-text Content** | WCAG 2.2 A | **FAIL** (CSS `background-image` slides & update cards have no semantic `alt`; stock robot photos mislabeled as officers) | Phase 1–3 |
| **1.3.1 / 2.4.6 Headings & Labels** | WCAG 2.2 A/AA | **FAIL** (Two `<h1>` elements simultaneously in DOM) | Phase 2–3 |
| **1.3.2 / 2.4.3 Meaningful Sequence & Focus Order** | WCAG 2.2 A | **FAIL** (CSS Flexbox `order` diverges from DOM order) | Phase 2–3 |
| **1.4.3 Contrast (Minimum 4.5:1)** | WCAG 2.2 AA | **PARTIAL** (Placeholder `#8cbabd` on `#045777` is `~3.2:1`; `.visual-caption` over bright slides lacks scrim) | Phase 1 (`tokens.css`) |
| **2.2.2 Pause, Stop, Hide** | WCAG 2.2 A | **FAIL** (`5.5s` auto-advancing hero carousel has no pause control) | Phase 3 (`HeroBanner`) |
| **2.3.3 / Reduced Motion** | WCAG 2.2 AAA / Best Practice | **FAIL** (No `@media (prefers-reduced-motion: reduce)` handling) | Phase 1 (`tokens.css`) |
| **2.4.1 Bypass Blocks** | WCAG 2.2 A | **FAIL** (No `"Skip to main content"` link) | Phase 2 (`SkipLink`) |
| **2.4.7 / 2.4.11 Focus Visible** | WCAG 2.2 AA | **FAIL** (`outline: 0` on contact inputs; buttons lack dedicated high-contrast `:focus-visible` ring) | Phase 1 (`base.css`) |
| **SEO Metadata, Canonical, Sitemap, JSON-LD** | Technical SEO | **FAIL** (Only `<title>IEEE URSB</title>` exists) | Phase 2 & Phase 6 |

---

## 5. Target Verification Matrix for Phases 1–7

During Phases 3–7, every page and interactive state will be verified across:
- **Viewports:** `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`.
- **Automated Gates:** `tsc -b`, `oxlint src`, `vite build`, bundle budget check, HTML landmark/heading validator, contrast ratio check, and Lighthouse audit (if Chrome DevTools connection is enabled by user at `chrome://inspect/#remote-debugging`).
## Independent Phase 0 verification

**2026-12-06 · Changes required.** See the [independent findings and Phase 1 gate](INDEPENDENT_REVIEW.md). Results above this section are Carbon's historical baseline. The independent results below supersede conflicting conclusions.

| Check | Independent result |
| --- | --- |
| TypeScript | Passed with Node 22.23.2 using `node node_modules/typescript/bin/tsc -b --pretty false`. |
| Source lint | Scoped Oxlint completed with status 0 using `./node_modules/.bin/oxlint --no-ignore src vite.config.ts`. ESLint is not configured. Unscoped `npm run lint` scans dependencies and emits many warnings. |
| Production build | Default Node 18.19.1 failed because Rolldown imports `node:util.styleText`. Node 22.23.2 with Vite 8.3.0 built 1,937 modules in 1.85s with output in /tmp. |
| Dependencies and automated tests | Installed React/React DOM 19.3.0, TypeScript 6.0.3, Supabase JS 2.116.0, Oxlint 1.83.0. No test script. Offline npm audit reported zero findings, which does not establish current registry advisory coverage. |
| Build payload | 243.22 kB JS (75.91 kB gzip) and 19.17 kB CSS (4.84 kB gzip). Emitted assets directory totals 3,097,695 bytes including JS and CSS. Logo is 881.81 kB and also the favicon. These are build sizes, not measured transfers or runtime metrics. |
| Route and link checks by source | Home renders all sections. Team renders Team alone. About renders About and Team. Events hides Events and leaves Updates/Contact. Updates hides Updates and leaves Events/Contact. Contact hides all main sections. Footer remains present. Unknown hashes have no fallback. Card hrefs point to Contact, and the contact section disappears after hash routing. No live email or IEEE account submission was performed. |
| Accessibility by source | Carousel advances every 5.5 seconds with no pause or manual controls. Placeholder color `#8cbabd` against `#045777` computes to **3.75:1** (below 4.5:1 for normal text). Inputs change the border on focus. Verify other controls and obscuration in the browser. The earlier AA matrix combines observations and unverified criterion-level verdicts. |
| Supabase | Reviewed schema and client only. No deployed grant or policy verification and no database writes. |
| Git | Parent repository is detected at `/home/gilbert/Documents/Project`. The project appears untracked and no usable HEAD exists for a before/after diff. |
| Reference URLs | The web tool could not open either main reference directly. Local DNS failed for the membership URL. The IEEE identity guide was located through vTools, and all seven attached desktop screenshots were visually reviewed. External link redirects and destination availability remain unverified. |
| Live preview and browser interaction | Blocked. Vite preview could not bind loopback (`EPERM`) and Chrome startup failed on a restricted socket operation. Automatic permission review rejected the temporary loopback preview and Chrome retry because its deadline expired. The earlier HTTP 200 is a historical Carbon result. |
| Responsive layout and rendered accessibility | Unverified. CSS and markup findings are actionable, but browser interaction, overflow, zoom, focus order, assistive technology and rendered contrast still need execution. |
| Runtime performance and external broken-link scan | Unverified. No Lighthouse run, timing or Core Web Vitals result. Internal hash mismatches were checked from source. |

When browser access is available, rerun the staged preview against all six legacy hashes and an unknown hash. Exercise menu, Back/Forward, named links, keyboard order, carousel and contact failure with public configuration absent. Capture desktop and mobile viewports, then check 200% zoom and 320px CSS reflow. Use staging only for backend tests. Record build, browser version, viewport, URL, console result and cold-cache performance settings with each run.

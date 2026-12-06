# IEEE UR-CST Student Branch — Existing Project Audit (`Phase 0`)

**Audit Date:** 2026-12-06  
**Workspace:** `/home/gilbert/Documents/Project/iee`  
**Phase:** Phase 0 — Existing Project Audit & Official IEEE Design Analysis  
**Source Modifications Made:** None (read-only audit; `docs/` created)

---

## 1. Executive Assessment

The current workspace (`ieeeursb`) is a single-file React 19 + TypeScript 6 + Vite 8 prototype (`src/App.tsx`, 146 lines; `src/App.css`, 128 lines) backed by a minimal 3-table Supabase schema (`supabase/schema.sql`, 42 lines) and local photographic assets in `src/GALLERY/` and `src/team profile/`.

While the project contains **authentic, high-value institutional copy** (About story, Mission, Vision, Objectives) and **12 genuine photographs** of IEEE UR-CST Student Branch events (IEEE CS SYP TechX Rwanda 2026, Zipline Muhanga Industrial Visit, IEEE ComSoc Rwanda & CMU-Africa joint sessions, and UR-CST campus signage), the current frontend implementation suffers from:

1. **Complete visual divergence from IEEE's institutional design language** — It uses a startup/editorial agency aesthetic (`Space Grotesk` + `DM Sans` with `-0.075em` ultra-tight tracking, off-white `#f7f8f3` paper background, `#e7dd55` acid yellow accents, decorative 3D perspective grid lines, tilted orbital rings, and dark `#102b3f` teal-ink surfaces) rather than official IEEE Master Brand Blue (`#00629B`), deep indigo-navy (`#131157`), crisp white/cool-gray (`#FFFFFF` / `#F4F4F5`) surfaces, `1px` cyan (`#2AB5E8`) architectural connectors, angular `45°` section chamfers, and lightweight `Open Sans` (`300`/`400`/`600`/`700`) typography.
2. **Critical functional navigation bugs** — Hash-route CSS visibility selectors in `src/App.css` (lines 90–95) invert visibility for `#events` and `#updates` and hide **every section simultaneously** on `#contact`, rendering a completely blank page whenever any `#contact` CTA is clicked.
3. **Content & brand compliance hazards** — Two of the six Executive Committee photos in `src/team profile/` are unauthorized stock robot graphics (`secretary.jpeg` is a `165×123` 3D robot; `treasurer (2).jpeg` is a `330×220` **Vecteezy-watermarked** AI cyborg image), `vice chairman.png` appears to be an official Rwandan government portrait requiring verification, none of the six officers have verified names in code, and `src/GALLERY/logo.PNG` is an `861 KB` (`1774×887`) opaque white-background PNG rendered both as a tiny header rectangle and an `881.81 kB` browser favicon.
4. **Repository & toolchain gaps** — The workspace is not initialized as a Git repository, has no `.gitignore` or `.env.example`, lints all `3,031` files in `node_modules/` when `npm run lint` runs (`20,252` warnings), and fails under the default system Node `v18.19.1` because Vite `8.3.0` (`rolldown`) requires Node `>=20.19` / `22.12+` (`v22.23.2` is available via NVM on the host and builds cleanly in `1.11s`).

---

## 2. Technology Stack & Environment Verification

| Layer | Configured Version | Actual Behavior & Findings |
| :--- | :--- | :--- |
| **Framework** | `react@^19.2.8`, `react-dom@^19.2.8` | Single monolithic `App` component in `src/App.tsx`; `StrictMode` enabled in `src/main.tsx`. |
| **Language** | `typescript@~6.0.2` | Strict bundler config (`verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`). `npx tsc -b` passes with **0 errors**. |
| **Bundler** | `vite@^8.3.0`, `@vitejs/plugin-react@^6.1.1` | Uses `rolldown` internally. Fails under `/usr/bin/node` (`v18.19.1`) with `SyntaxError: The requested module 'node:util' does not provide an export named 'styleText'`. Builds cleanly in **`1.11s`** under `/home/gilbert/.nvm/versions/node/v22.23.2/bin/node`. |
| **Routing** | None (`window.location.hash` listener) | No `react-router-dom` installed. Uses `#home`, `#about`, `#team`, `#events`, `#updates`, `#contact` toggled via broken CSS `display: none` rules. |
| **Styling** | Plain CSS (`src/index.css` + `src/App.css`) | No Tailwind CSS or CSS-in-JS. Loads `DM Sans` and `Space Grotesk` via render-blocking `@import url(...)` in `src/App.css`. |
| **Icons** | `lucide-react@^1.47.0` | Tree-shaken cleanly by Vite; 12 icons imported in `src/App.tsx`. |
| **Backend SDK** | `@supabase/supabase-js@^2.116.0` | Initialized in `src/lib/supabase.ts`. Gracefully returns `null` when `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` are unset. |
| **Linter** | `oxlint@^1.81.0` | `npx oxlint src` passes in **`27ms`** (`0 warnings, 0 errors`). Bare `npm run lint` (`oxlint`) scans `node_modules/` (`3,031` files, `20,252` warnings, `38.3s`) due to missing `.gitignore` / `.oxlintrc.json`. |
| **Version Control** | **Not initialized** | `git status` exits with `128` (`fatal: not a git repository`). No `.gitignore`, `.nvmrc`, or `.env.example` exists. |

---

## 3. Existing Functionality Inventory

### 3.1 Implemented & Working Features
1. **Header & Mobile Menu Toggle (`src/App.tsx:104–119`)**:
   - Displays `logo.PNG`, mobile hamburger toggle (`Menu` / `X`), 5 hash-navigation buttons (`Home`, `About`, `Team`, `Events`, `Updates`), and an external `Join` link pointing to IEEE's account creation flow (`JOIN_LINK`).
2. **Hero Background Photo Carousel (`src/App.tsx:21–26, 65–71, 122`)**:
   - Cycles through `TECHX1.jpg`–`TECHX4.jpg` every `5500ms` using CSS opacity/scale transitions.
3. **About the Branch Section (`src/App.tsx:123`)**:
   - Renders substantive, well-written institutional copy: Branch introduction, *"Why the branch exists"*, *"Who we are and our status"* (explicitly noting operation under IEEE Constitution & Bylaws and University of Rwanda recognition), *"Our mission"*, *"Our vision"* (referencing IEEE Region 8), and three numbered commitments (*01 Join*, *02 Put knowledge to work*, *03 Lead with impact*).
4. **Executive Committee Grid (`src/App.tsx:34–41, 121`)**:
   - Renders a 6-card responsive grid (`Chairman`, `Vice Chairman`, `Secretary`, `Webmaster`, `Media Lead`, `Treasurer`).
5. **Event Tracker Cards (`src/App.tsx:28–32, 124`)**:
   - Renders 3 hardcoded 2026 events with local (`URSB`) vs global (`IEEE`) scope badges, dates, status, venue, and time, plus an internal developer-facing *"Planning template"* code snippet block (`scope: URSB | IEEE ...`) that should not appear on a public institutional website.
6. **Branch Updates Cards (`src/App.tsx:125`)**:
   - Renders 3 static update cards (`IEEE DAY 2025`, `MAKE SPACE LAB 01`, `PEOPLE POWER MEET 04`) backed by `START 2.jpg`, `INDUSTRIALVISIT2.jpg`, and `INDUSTRIALVISIT3.jpg`.
7. **Supabase Contact Form (`src/App.tsx:73–100, 126`)**:
   - Submits `{ name, email, message }` to `public.contact_messages` via `@supabase/supabase-js`. Includes `isSubmitting` loading state, `submitted` confirmation view with reset button, and fallback error messaging (`ieeeursb@ur.ac.rw`) when Supabase env vars are missing or an insert fails.
8. **Footer (`src/App.tsx:128–141`)**:
   - Displays `logo.PNG`, tagline (*"Advancing technology for humanity."*), anchor links, `mailto:ieeeursb@ur.ac.rw`, external IEEE Membership link, and `© 2025 IEEE URSB` notice.

### 3.2 Broken, Unfinished, or Defective Functionality

| ID | Severity | Location | Description of Defect |
| :--- | :--- | :--- | :--- |
| **BUG-01** | **Critical** | `src/App.css:91–93` | **Blank page on `#contact`**: Both line 91 and line 92 include `.page-contact .contact-section { display: none; }`, while line 93 hides `.hero`, `.intro-section`, `.events-section`, `.updates-section`, and line 94 hides `.team-section`. Navigating to `#contact` (via any CTA on Events, Updates, or Footer) hides **100% of `<main>`**, leaving an empty screen. |
| **BUG-02** | **Critical** | `src/App.css:91–92` | **Inverted `#events` and `#updates` views**: Line 92 sets `.page-events .events-section { display: none; }` (hiding Events when `Events` is clicked in the navbar and showing Updates + Contact instead!). Line 91 sets `.page-updates .updates-section { display: none; }` (hiding Updates when `Updates` is clicked and showing Events + Contact instead!). |
| **BUG-03** | **High** | `src/App.tsx:121–126`, `src/App.css:83–89` | **Broken DOM vs Visual Order & Duplicate `<h1>`**: `<section id="team">` is first in JSX with an `<h1>`, followed by `<section id="home">` with a second `<h1>`, then visually re-sequenced on `#home` via CSS Flexbox `order: 0..5`. Keyboard `Tab` navigation and screen readers traverse Team before Hero, violating WCAG 2.2 SC 1.3.2 & 2.4.3. |
| **BUG-04** | **High** | `src/team profile/` | **Unauthorized / Stock Leadership Images**: `secretary.jpeg` (`165×123`) is a generic 3D robot stock image; `treasurer (2).jpeg` (`330×220`) is a **Vecteezy-watermarked** cyborg stock image; `vice chairman.png` (`1254×1254`) appears to be an official Rwandan government portrait in front of the national flag requiring verification; zero officer names exist in `src/App.tsx`. |
| **BUG-05** | **Medium** | `supabase/schema.sql`, `src/App.tsx` | **Unconnected Supabase Tables**: `public.events` and `public.updates` exist in `supabase/schema.sql` with public RLS `SELECT` policies, but `src/App.tsx` never queries them—all events and updates are hardcoded in JSX/arrays, and all update card links point to `#contact` (triggering BUG-01). |
| **BUG-06** | **Medium** | `src/App.tsx:122`, `src/App.css:31,57–60` | **Missing Hero CTAs & Carousel Accessibility Controls**: `.hero-actions` and `.hero-controls` exist in `src/App.css` as orphaned rules, so the Hero has zero action buttons and no pause/stop or slide-selection controls for its `5.5s` auto-rotating carousel (violating WCAG 2.2 SC 2.2.2). |
| **BUG-07** | **Medium** | `index.html:5`, `src/GALLERY/logo.PNG` | **Unoptimized Opaque Brand Asset**: `logo.PNG` (`1774×887`, `861.1 KB`, opaque white RGB background with wide whitespace padding) is bundled as an `881.81 kB` production asset and used as both `<link rel="icon">` and a `32px`-tall header image on a dark translucent bar. |
| **BUG-08** | **Medium** | `src/App.tsx:124` | **Authoring Notes Exposed in UI**: `.event-template` renders internal content-entry instructions (`scope: URSB | IEEE / status: Planned / date: YYYY-MM-DD`) directly to public visitors. |
| **BUG-09** | **Low** | `src/GALLERY/` | **5 Unused Authentic Branch Photos**: `INDUSTRIAL VISIT1.jpg` (`2048×1366` Zipline Muhanga group photo), `START1.jpg` (IEEE ComSoc Rwanda speaker), `START3.jpg` (`1536×2048` UR-CST campus monument sign), `START4.jpg`, and `START5.jpg` are never imported or displayed. |
| **BUG-10** | **Low** | `src/App.css:67,125–127` | **Fragmented Media Queries & Dead CSS**: Four separate `@media (max-width: 780px)` blocks override each other (e.g., `.main-nav` background and `inset`), alongside unused selectors (`.announcement`, `.status-dot`, `.brand-copy`, `.brand-mark`, `.hero-sphere`, `.signal-card`, `.hero-meta`). |

---

## 4. Current vs. Target IEEE Design Comparison

| Dimension | Current Implementation (`src/App.tsx` / `src/App.css`) | Target Official IEEE Design (`ieee.org` + Brand Guidelines) |
| :--- | :--- | :--- |
| **Overall Character** | Indie tech-club / creative agency landing page | Authoritative international scientific & engineering institution |
| **Primary Typeface** | `Space Grotesk` (headings, `-0.075em` tight tracking) + `DM Sans` (body) | `Open Sans` (`300` Light editorial headings, `400` Regular body, `600`/`700` UI & kickers, `300i`/`400i` accents) |
| **Heading Weight & Style** | Heavy `600`–`700` weight, cramped line-height (`0.96`), colored italic `<em>` words | Airy `300` Light weight (`36px`–`52px`), generous line-height (`1.18`–`1.25`), solid `#000000` or `#FFFFFF` |
| **Primary Brand Colors** | Teal-ink `#102b3f`, Cerulean `#0878a8`, Deep teal `#045777` | IEEE Master Brand Blue `#00629B`, Deep Indigo-Navy `#131157`, Royal Action Blue `#22509E` |
| **Surface Palette** | Warm off-white `#f7f8f3` (`--paper`), Pale cyan `#dceff3` (`--sky`) | Crisp `#FFFFFF` alternating with cool neutral `#F4F4F5` and warm editorial cream `#FEEECC` / `#FDF0D5` |
| **Accent & Divider Motif** | Acid yellow `#e7dd55` blocks, tilted 3D perspective grid, circular `.orbit` rings | `1px` Cyan (`#2AB5E8`) vertical section-bridging lines, `45°` angled connector lines, `45°` chamfered section corners |
| **Utility Top Bar** | None (`.announcement` set to `display: none`) | Dedicated IEEE Global Utility Bar (`IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Students`, `IEEE Region 8`, `Join IEEE`) with `45°` angled cyan accent line |
| **Main Header** | Single `78px` dark blurred bar (`rgba(6,24,43,.72)`), no search, yellow `Join` rectangle | Two-state institutional header: dark translucent gradient over hero → solid `#FFFFFF` sticky header on scroll with `#00629B` brand lockup, Search trigger, desktop nav, and structured drawer |
| **Hero Composition** | Centered-left giant headline with 3D grid/orbit overlays, zero CTAs, no pause button | Full-bleed photography, bottom-left two-tier split card (`#131157` navy headline panel + `#FFFFFF` body/CTA/chevron strip), bottom-right `||` pause control, bottom-right `45°` chamfer |
| **Buttons & CTAs** | Sharp `0px`-radius solid blue/yellow rectangles with `translateY(-2px)` | Outlined pill buttons (`border-radius: 9999px`, `1px solid #22509E`, uppercase tracked `700` text) and bold `> Action` chevron links |
| **News / Event Cards** | Teal/yellow tinted square blocks with giant `Space Grotesk` watermarks | Clean `4px`-radius photographic cards: either royal-blue translucent bottom overlay (`Happening`) or `#FEEECC` cream metadata block (`1.5fr 1fr 1fr` asymmetrical `Latest Innovations` grid) |
| **Audience Navigation** | None | Interactive `"Find your path at IEEE"` vertical category selector paired with `#131157` deep-navy content panel & angled cyan line |
| **Footer** | Dark `#102b3f` minimal 2-column footer with `✦` symbol (`© 2025`) | Clean `#FFFFFF` institutional footer under a full-width `#2AB5E8` cyan rule: multi-column sitemap, `#1A52A5`/`#00629B` social icons, IEEE Student Branch lockup, legal links, & 2026 copyright |
| **Information Architecture** | Single page pretending to be 6 hash views (3 of which are broken) | Multi-page SPA (`react-router-dom`) with dedicated routes, breadcrumbs, detail slugs, search, and graceful Supabase + verified static data layer |

---

## 5. Security, Performance & Accessibility Baseline Summary

### 5.1 Security
- **Positive:** No hardcoded API keys or secrets exist in `src/` or `supabase/`. Row Level Security (RLS) is enabled on all 3 tables in `supabase/schema.sql`, restricting `public.contact_messages` to `INSERT` only (preventing public harvesting of submitted emails/messages) and `events`/`updates` to `SELECT` only.
- **Gaps to Address:**
  - `public.contact_messages` `INSERT` policy (`with check (true)`) lacks length constraints (`check (char_length(message) <= 5000)`), basic email format validation, or client-side honeypot/rate-limiting guidance.
  - External IEEE membership links correctly navigate to `ieee.org` (`rel="noopener noreferrer"`), which must be strictly preserved so local pages never mimic IEEE login/account forms.

### 5.2 Performance
- **JS Bundle:** `243.22 kB` (`75.91 kB` gzip) single chunk — will benefit from route-level `React.lazy()` code splitting once multi-page routes are introduced.
- **Image Payload:** Uncompressed `logo.PNG` (`881.81 kB`), `START3.jpg` (`971.2 KB`), `INDUSTRIAL VISIT1.jpg` (`968.6 KB`), and `vice chairman.png` (`526.1 KB`) lack `loading="lazy"`, `decoding="async"`, explicit `width`/`height`, and optimized SVG/WebP variants.
- **Fonts:** `@import url('https://fonts.googleapis.com/...')` inside `src/App.css` creates a sequential CSS → Font waterfall instead of `<link rel="preconnect">` + non-blocking `<link rel="stylesheet">` in `index.html`.

### 5.3 Accessibility & SEO
- **WCAG 2.2 AA Failures in Current App:**
  1. Broken reading & focus order from CSS `order` manipulation (`SC 1.3.2`, `SC 2.4.3`).
  2. Auto-rotating hero carousel with no pause/stop button and no `prefers-reduced-motion` support (`SC 2.2.2`).
  3. No "Skip to main content" link (`SC 2.4.1`).
  4. Background-image cards (`style={{ backgroundImage }}`) lack descriptive `alt` text (`SC 1.1.1`).
  5. Contact inputs remove browser outline (`outline: 0` on `src/App.css:65`) relying solely on bottom border color (`SC 2.4.7`).
- **SEO Gaps in `index.html`:**
  - Title is generic (`IEEE URSB`); no `<meta name="description">`, Open Graph (`og:*`), Twitter Card, canonical URL, JSON-LD `EducationalOrganization` / `Organization` schema, `public/robots.txt`, or `public/sitemap.xml`.

---

## 6. Identified Risks & Missing Information Requiring Stakeholder Input

1. **Executive Committee Names & Portrait Verification (`High Priority`)**:
   - `src/App.tsx` contains only roles (`Chairman`, `Vice Chairman`, `Secretary`, `Webmaster`, `Media Lead`, `Treasurer`) with **no person names**.
   - `secretary.jpeg` and `treasurer (2).jpeg` are stock robot images (one watermarked by Vecteezy) and **must not be published**.
   - `vice chairman.png` appears to be an official Rwandan government portrait with national flag lapel pin and backdrop — requires confirmation of whether this is an actual student officer or a placeholder photo.
   - *Mitigation:* Use clean institutional initials/silhouette placeholders for unverified photos and request verified officer names, academic departments, and authorized portraits from the branch leadership.
2. **Confirmed Chartered Technical Chapters vs. Regional Collaborators (`High Priority`)**:
   - Branch gallery photos visually confirm active participation/co-hosting with **IEEE Computer Society** (`TechX Rwanda 2026`), **IEEE Communications Society (ComSoc Rwanda)**, **IEEE Young Professionals**, **IEEE SIGHT**, **IEEE Women in Engineering (WIE)**, **IEEE Industrial Electronics Society (IES)**, and **CMU-Africa IEEE Student Branch** under the **IEEE Rwanda Subsection (Region 8)**.
   - However, per Section 6.07 (*"Only publish organizational units that are confirmed to exist within or are officially affiliated with our Student Branch"*), we must distinguish formally petitioned UR-CST Student Branch Chapters/Affinity Groups from broader IEEE Rwanda Subsection partner communities until leadership confirms which chapters hold active UR-CST charters.
3. **Verified Student Innovation Projects (`Medium Priority`)**:
   - No structured student research/project records currently exist in `src/App.tsx` or `supabase/schema.sql` (beyond a brief mention of IoT prototyping and *"Inside the student projects making waves on campus"*). We will prepare the `projects` architecture and showcase verified UR-CST technical initiatives (IoT/embedded prototyping, TechX engineering tracks, industrial field learning) without inventing fake project titles, authors, or metrics.
4. **Campus Location Precision (`Low Priority`)**:
   - `src/App.tsx` mentions both `Kigali · Rwanda` (UR-CST Nyarugenge headquarters, confirmed by `START3.jpg` UR-CST School of Mining & Geology sign) and `University of Rwanda · Huye campus` (on one event). Official primary campus address (`KN 7 Ave, Nyarugenge, Kigali, Rwanda`) and social media URLs (`LinkedIn`, `X/Twitter`, `Instagram`, `GitHub`) should be confirmed.
5. **Node.js Version Mismatch in Shell Environment (`Operational`)**:
   - Default `/usr/bin/node` is `v18.19.1`, incompatible with Vite `8.3.0`. Host has `/home/gilbert/.nvm/versions/node/v22.23.2`. Adding `.nvmrc` (`22`) and documenting Node `>=22.12.0` prevents local build failures.

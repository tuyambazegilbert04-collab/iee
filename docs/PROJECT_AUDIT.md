# IEEE Univ-Rwanda Student Branch — Existing Project Audit (`Phase 0 Remediated`)

**Audit Date:** 2026-12-06 (Updated post-Independent Review)  
**Workspace:** `/home/gilbert/Documents/Project/iee`  
**Phase Status:** Phase 0 Remediated on `feat/ieee-redesign` — Phase 1 Not Yet Authorized  
**Application Source Status:** Baseline `src/`, `index.html`, `public/`, and `supabase/` preserved unmodified (`0` diff lines against `main` `ac0e171`).

---

## 1. Executive Assessment

The baseline workspace (`ieeeursb`) is a single-file React + TypeScript + Vite prototype (`src/App.tsx`, 146 lines; `src/App.css`, 128 lines) paired with a 3-table Supabase schema (`supabase/schema.sql`, 42 lines) and local image directories (`src/GALLERY/`, `src/team profile/`).

### Key Findings Summary
1. **Visual Divergence (`[SOURCE-OBSERVED]` vs `[SCREENSHOT-SAMPLED]`):** The prototype uses a startup/editorial agency aesthetic (`Space Grotesk` + `DM Sans` with `-0.075em` tracking, `#f7f8f3` off-white paper, `#e7dd55` yellow blocks, 3D perspective grid lines, orbital rings, and `#102b3f` teal-ink surfaces) rather than the official IEEE editorial language visible in the supplied reference captures (lightweight humanist display headings, `#00629B` IEEE Master Brand Blue, `#131157` deep indigo-navy panels, `#FFFFFF` / `#F4F4F5` surfaces, `#FEEECC` cream innovation cards, `1px` `#2AB5E8` cyan connectors, `45°` section chamfers, and `#22509E` outlined pill buttons).
2. **Broken Hash Navigation & Reflow Hazards (`[SOURCE-OBSERVED]`):** CSS selectors in `src/App.css:90–96` hide `.events-section` on `#events`, hide `.updates-section` on `#updates`, hide **every `<main>` section** on `#contact`, leave unknown hashes unhandled, visually reorder `.team-section` via Flexbox `order` ahead of its DOM position on `#home`, and lock sections to `min-height: calc(100vh - 78px)` with repeated `780px` breakpoint overrides.
3. **Content, Temporal & Brand Governance Gaps (`[SOURCE-OBSERVED]`):**
   - `src/team profile/secretary.jpeg` (`165×123`) is a 3D robot illustration and `treasurer (2).jpeg` (`330×220`) is a **Vecteezy-watermarked** cyborg stock image; `vice chairman.png` (`1254×1254`) is an unverified formal portrait in front of the national flag; zero officer names exist in `src/App.tsx`.
   - `src/GALLERY/logo.PNG` (`1774×887`, `861.1 KB`, bundled as `881.81 kB`) combines the University of Rwanda seal and branch text without documented co-branding permission or an official IEEE master vector file (note: `src/App.css:11` uses `height: 32px; width: auto; object-fit: contain`, preserving aspect ratio without source-level stretching).
   - Events dated April/May 2026 still display `"Registration open"`, `"Planned"`, and `"Save the date"` in December 2026, all event/update CTAs point to `#contact`, an internal `.event-template` authoring guide is rendered publicly (`src/App.tsx:124`), and existing repository copy/inbox ownership (`ieeeursb@ur.ac.rw`) requires formal leadership confirmation.
4. **Database & Security Posture (`[SOURCE-OBSERVED]` + `[UNVERIFIED-ENV]`):** Although `supabase/schema.sql` enables Row Level Security (RLS), `public.contact_messages` permits unvalidated `INSERT`s (`with check (true)` on unconstrained `text` columns), `events` and `updates` expose **all** rows (`using (true)`) with no `draft`/`published`/`archived` status column, and actual hosted Supabase table grants/policies remain unverified.
5. **Repository & Toolchain Status (`[EXECUTED-CHECK]`):**
   - *Before remediation:* Git resolved only to a parent multi-project directory (`/home/gilbert/Documents/Project/.git`) with `iee/` untracked and no usable `HEAD`; default PATH `/usr/bin/node` (`v18.19.1`) failed Vite 8 (`rolldown` requires `node:util.styleText`); unscoped `oxlint` scanned `node_modules/` (`20,252` warnings).
   - *Remediated on `feat/ieee-redesign`:* Dedicated Git repo initialized at `/home/gilbert/Documents/Project/iee/.git` (`main` baseline `ac0e171`), `.gitignore` + `.nvmrc` (`22.23.2`) + `.npmrc` (`engine-strict=true`) + `package.json` `engines` (`node >=22.12.0`) + scoped `.oxlintrc.json` + `.env.example` + updated `README.md` and `AGENTS.md` configured and verified via `npm run verify`.

---

## 2. Technology Stack & Dependency Matrix (`[SOURCE-OBSERVED]` + `[EXECUTED-CHECK]`)

| Layer | Declared (`package.json`) | Installed (`node_modules`) | Required Node Engine | Audit Notes |
| :--- | :--- | :--- | :--- | :--- |
| **React** | `^19.2.8` | `19.3.0` | `>=0.10.0` | `StrictMode` root in `src/main.tsx`; monolithic `src/App.tsx`. |
| **TypeScript** | `~6.0.2` | `6.0.3` | `>=14.17` | `npm run typecheck` (`tsc -b --pretty false`) exits `0` (`[EXECUTED-CHECK]`). |
| **Vite** | `^8.3.0` | `8.3.0` | `^20.19.0 \|\| >=22.12.0` | Uses `rolldown`; builds 1,937 modules cleanly under Node `22.23.2` (`[EXECUTED-CHECK]`). |
| **React Plugin** | `^6.1.1` | `6.1.1` | `^20.19.0 \|\| >=22.12.0` | Official `@vitejs/plugin-react` (Oxc). |
| **Supabase JS** | `^2.116.0` | `2.116.0` | `>=22.0.0` | `src/lib/supabase.ts` exports `null` when `VITE_SUPABASE_*` env vars are absent. |
| **Lucide Icons** | `^1.47.0` | `1.47.0` | — | 12 icons imported in `src/App.tsx`. |
| **Oxlint** | `^1.81.0` | `1.83.0` | `^20.19.0 \|\| >=22.12.0` | Scoped `npm run lint` checks 4 files (`src` + `vite.config.ts`) in `~36ms` with `0` warnings/errors (`[EXECUTED-CHECK]`). |

---

## 3. Existing Functionality & Defect Inventory (`[SOURCE-OBSERVED]`)

### 3.1 Present Source Features (`src/App.tsx`)
1. **Header & Nav (`App.tsx:104–119`):** Brand button (`logo.PNG`), mobile toggle (`Menu`/`X` without `aria-expanded`), 5 hash buttons (`Home`, `About`, `Team`, `Events`, `Updates`), and external `Join` link (`JOIN_LINK`).
2. **Hero Slideshow (`App.tsx:21–26, 65–71, 122`):** `5500ms` `setInterval` cycling `TECHX1.jpg`–`TECHX4.jpg` via CSS background images; contains eyebrow, `<h1>`, intro copy, and `Kigali · Rwanda` caption (no CTA buttons or pause controls).
3. **About Section (`App.tsx:123`):** Existing narrative copy (*Why the branch exists*, *Who we are and our status*, *Our mission*, *Our vision*, and 3 commitments) — valuable draft copy pending formal leadership sign-off (`IR-02`).
4. **Team Grid (`App.tsx:34–41, 121`):** 6 cards (`Chairman`, `Vice Chairman`, `Secretary`, `Webmaster`, `Media Lead`, `Treasurer`) with role labels only.
5. **Events & Updates (`App.tsx:28–32, 124–125`):** 3 April/May 2026 event entries + public `.event-template` snippet + 3 August/September 2025 update cards; all action links point to `#contact`.
6. **Contact Form (`App.tsx:73–100, 126`):** Submits `{ name, email, message }` to `public.contact_messages` when `supabase` is configured; shows fallback error referencing `ieeeursb@ur.ac.rw` when `supabase === null`.
7. **Footer (`App.tsx:128–141`):** `logo.PNG`, tagline, `#about`/`#events`/`#updates`/`#contact` anchors, `mailto:ieeeursb@ur.ac.rw`, `JOIN_LINK`, and `© 2025 IEEE URSB`.

### 3.2 Source-Verified Route Visibility Matrix (`src/App.css:82–96`)

*Note: All behaviors below are **`[SOURCE-OBSERVED]`** from `src/App.tsx` and `src/App.css` (live interactive browser rendering remains **`[UNVERIFIED-ENV]`** in the restricted agent environment; see `docs/QA_REPORT.md`).*

| Hash (`route` state) | `<main>` Class | Sections Left Visible by `src/App.css:90–95` | Source-Observed Defects |
| :--- | :--- | :--- | :--- |
| `#home` (or empty) | `page-view page-home` | All 6 (`hero`, `intro`, `team`, `events`, `updates`, `contact`) | Visual Flexbox `order: 0..5` places `Hero` first visually while `<section id="team">` remains first in DOM (`App.tsx:121`); two `<h1>` elements exist in DOM. |
| `#about` | `page-view page-about` | `.intro-section` (`App.css:90` hides hero/events/updates/contact; `App.css:94` hides `.team-section`) | Hidden sections (including duplicate `<h1>`s) remain in DOM; `min-height: calc(100vh - 78px)` (`App.css:96`) forces viewport height; no `<title>` or focus update. |
| `#team` | `page-view page-team` | `.team-section` (`App.css:95` hides other 5 sections) | Displays robot (`secretary.jpeg`), Vecteezy-watermarked robot (`treasurer (2).jpeg`), unverified flag portrait (`vice chairman.png`), and zero officer names. |
| `#events` | `page-view page-events` | `.updates-section` + `.contact-section` | **Inverted (`BUG-02` / `IR-01`):** `App.css:92` sets `.page-events .events-section { display: none; }`, hiding Events! |
| `#updates` | `page-view page-updates` | `.events-section` + `.contact-section` | **Inverted (`BUG-02` / `IR-01`):** `App.css:91` sets `.page-updates .updates-section { display: none; }`, hiding Updates! |
| `#contact` | `page-view page-contact` | **None** (`0` sections visible in `<main>`) | **Blank `<main>` (`BUG-01` / `IR-01`):** `App.css:91–94` hide all 6 sections, breaking every CTA that points to `#contact`. |
| Unknown (e.g. `#foo`) | `page-view page-foo` | All 6 in raw DOM order (`Team` → `Hero` → `About` → `Events` → `Updates` → `Contact`) | No fallback route; `Team` renders above `Hero` because `.page-home` `order` rules no longer apply, with `padding-top: 78px` (`App.css:82`). |

---

## 4. Baseline vs. Proposed IEEE Specimen Comparison

| Dimension | Baseline Prototype (`[SOURCE-OBSERVED]`) | Proposed IEEE Specimen (`specimen/` · `docs/VISUAL_SPECIMEN.md`) |
| :--- | :--- | :--- |
| **Typography** | `Space Grotesk` (`-0.075em` tight tracking, `600`–`700`) + `DM Sans` via blocking CSS `@import` | `Open Sans` (`[PROVISIONAL-DECISION]`: `300` Light display headings, `400` body, `600`/`700` uppercase kickers) via `<link rel="preconnect">` |
| **Palette** | `#102b3f` ink, `#0878a8` blue, `#f7f8f3` paper, `#e7dd55` acid yellow | `#00629B` IEEE Blue (`[BRAND-RULE]`), `#131157` Indigo-Navy, `#22509E` Action Blue, `#FFFFFF`/`#F4F4F5` surfaces, `#FEEECC` cream (`[SCREENSHOT-SAMPLED]`) |
| **Header & Nav** | Single `78px` dark bar, 5 hash buttons, opaque white-box `logo.PNG` | IEEE Global Utility Bar (`45°` cyan underline) + Transparent Main Header, live-text `IEEE Univ-Rwanda Student Branch` identity, 4-category IA drawer & Search |
| **Hero** | `5.5s` autoplay without pause, 3D perspective grid & `.orbit` ellipses, zero CTAs | Static-by-default authentic branch photography, `#131157` + `#FFFFFF` split card, chevron CTAs, manual photo switcher, `36px` `45°` bottom-right chamfer |
| **Editorial Grids** | Equal 3-col tinted update blocks + `12px`-gap text event cards with pinned bottom links | Equal 3-col `28px`-gap royal-blue overlay cards (`Happening`), `5fr:7fr` ARIA audience selector (`Find your path`), and `1.5fr:1fr:1fr` `#FEEECC` cream cards (`Innovations`) |
| **Leadership & Footer** | Stock/watermarked robots; dark `#102b3f` 2-group footer (`© 2025`) | Verified portraits + neutral SVG silhouette placeholders; `#FFFFFF` 4-column institutional footer under full-width `#2AB5E8` cyan hairline |

---

## 5. Baseline Verification & Remaining Limitations Summary

- **Executed Static & Build Checks (`[EXECUTED-CHECK]`):** TypeScript `tsc -b`, scoped `oxlint`, and Node `22.23.2` Vite `8.3.0` production build pass cleanly (`243.22 kB` JS / `19.17 kB` CSS; `3,097,695` total emitted asset bytes, which represent disk bundle sizes rather than cold-cache network transfer or Core Web Vitals).
- **Source Contrast Check (`[SOURCE-OBSERVED]`):** Contact input placeholder `#8cbabd` against `#045777` computes to **`3.75:1`** (below `4.5:1` WCAG AA normal text threshold). Note that `src/App.css:65` pairs `outline: 0` with `border-color: var(--yellow)` on `:focus`; full rendered focus visibility across controls requires interactive browser inspection.
- **Environmental Limitations (`[UNVERIFIED-ENV]`):** Live browser rendering, `200%` zoom/reflow checks, screen-reader announcements, external `ieee.org` link redirect checks, and hosted Supabase grants/policies remain unexecuted inside the sandboxed agent environment and are documented with reproducible manual steps in [`README.md`](../README.md) and [`docs/QA_REPORT.md`](QA_REPORT.md).

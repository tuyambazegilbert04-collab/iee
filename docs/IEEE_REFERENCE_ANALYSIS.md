# Official IEEE Design Language & Reference Analysis (`Phase 0`)

**Date:** 2026-12-06  
**Primary Reference:** `https://www.ieee.org/`  
**Secondary References:** `https://www.ieee.org/membership/join`, `https://students.ieee.org/`, `https://brand-experience.ieee.org/`  
**Visual Evidence Analyzed:** 11 user-supplied screenshots (`4` lossless PNGs + `7` JPEGs) + scraped DOM structure of `ieee.org/membership/join` + official IEEE Brand Experience web specifications.

---

## 1. Inspection Methodology & Browser Tooling Limitation Report

Per Section 4 of the engineering brief:
- **Live Browser DevTools Status (`Limitation Reported`):** Direct Chrome DevTools `getComputedStyle` inspection of `https://www.ieee.org/` and `https://students.ieee.org/` via the browser subagent could not be executed in this session because the **`chrome_devtools` MCP server is currently disconnected/unavailable** in the host environment. (To enable live browser verification in Phase 7 QA, Chrome can be launched with remote debugging enabled at `chrome://inspect/#remote-debugging`.)
- **Compensating Empirical Verification Performed:**
  1. **Direct Pixel & Geometry Sampling:** Python (`Pillow` + `NumPy`) pixel-level color extraction and bounding-box geometry analysis across all 11 supplied reference screenshots (prioritizing lossless PNG captures `media_1796560793306_f5a74960.png`, `media_1796560824881_0db869bf.png`, `media_1796561129594_af18db10.png`, and `media_1796561232839_f7bea1d1.png` to eliminate JPEG chroma subsampling artifacts).
  2. **Official IEEE Brand Experience Specifications:** Cross-verified brand hex values, logo rules, and web typography standards (`Open Sans` & `#00629B`) against `brand-experience.ieee.org` documentation.
  3. **DOM Copy & Link Verification:** Parsed the full structural text and destination URLs from `https://www.ieee.org/membership/join` supplied in the prompt.

Every token below is explicitly tagged as:
- **`[BRAND-VERIFIED]`** — Official specification from `brand-experience.ieee.org`.
- **`[MEASURED-PNG]`** — Sampled directly from lossless PNG screenshots.
- **`[MEASURED-JPG]`** — Sampled/measured from JPEG reference screenshots (`±2` RGB tolerance).
- **`[ESTIMATED-CSS]`** — Responsive desktop CSS equivalent scaled from the `1024px` screenshot captures (`~1009px` inner viewport width → `1366px`/`1440px` desktop scale factor `~1.35×`).

---

## 2. Inventory of Analyzed Reference Screenshots

| # | File | Format & Size | Reference View Captured |
| :--- | :--- | :--- | :--- |
| 01 | `media_1796560756006_deb88e23.jpg` | JPEG `1024×511` | `ieee.org` Hero bottom-right pause control (`\|\|`) + `45°` white corner chamfer → vertical cyan line → *"Happening Across IEEE"* 3-card equal grid on `#F4F4F5` |
| 02 | `media_1796560770404_ae8ad488.jpg` | JPEG `1024×510` | `ieee.org` Top dark utility bar (with `45°` cyan underline under right links) + transparent gradient main header (white IEEE logo, search, `☰`) + Hero two-tone split card |
| 03 | `media_1796560793306_f5a74960.png` | **PNG `1024×498`** | Section transition: *"Happening Across IEEE"* bottom-right `45°` chamfer + centered vertical cyan divider → *"IEEE Is the Global Community..."* & *"Find your path at IEEE"* |
| 04 | `media_1796560812520_40c2ef4e.jpg` | JPEG `1024×489` | **Scrolled Sticky Header State**: `#F4F4F6` light-gray utility bar + solid `#FFFFFF` main header with official IEEE Blue logo, dark blue search & `☰` icons |
| 05 | `media_1796560824881_0db869bf.png` | **PNG `1024×512`** | Full *"Find your path at IEEE"* interactive 6-item vertical tab list + `45°`-tailed `#2AB5E8` cyan line + `#131157` deep-navy content panel + bottom vertical cyan line |
| 06 | `media_1796560838590_7df8530c.jpg` | JPEG `1024×516` | *"Latest Innovations"* header row (`EXPLORE MORE ↗` outlined pill button) + asymmetrical `1.5fr : 1fr : 1fr` editorial cards with `#FEEECC` warm cream bodies |
| 07 | `media_1796560857141_42e4973c.jpg` | JPEG `1024×511` | Bottom deep-navy CTA banner → vertical cyan line intersecting full-width horizontal cyan border → `#FFFFFF` Global Institutional Footer |
| 08 | `media_1796561069156_ade1c74c.jpg` | JPEG `1024×513` | `ieee.org/membership/join` Secondary Hero: `#131351` translucent navy overlay box + diamond-framed photo collage + bottom vertical cyan line |
| 09 | `media_1796561082372_c123cbbb.jpg` | JPEG `1024×516` | Sticky in-page sub-navigation bar (`Professionals` \| `Students` \| `Member Stories`) with top cyan border, active vertical cyan tick, and bottom-right `45°` chamfer |
| 10 | `media_1796561129594_af18db10.png` | **PNG `1024×507`** | Centered editorial statement (*"Together, We Make Progress Possible"*) + 3 outlined pill CTAs (`JOIN AS A PROFESSIONAL`, `JOIN AS A STUDENT`, `EXPLORE MEMBER BENEFITS`) |
| 11 | `media_1796561232839_f7bea1d1.png` | **PNG `976×632`** | External `ieee.org` Account Creation portal (`Country/Region: Rwanda`) — reference for external handoff boundary |

---

## 3. Verified Color Architecture

| Token Role | Hex Value | RGB | Verification Source | Usage in Official IEEE UI |
| :--- | :--- | :--- | :--- | :--- |
| **IEEE Master Brand Blue** | `#00629B` | `0, 98, 155` | `[BRAND-VERIFIED]` (PMS 3015 C) | Official IEEE Master Brand & Student Branch lockup on white backgrounds, primary brand links, focus rings |
| **IEEE Deep Indigo-Navy** | `#131157` | `19, 17, 87` | `[MEASURED-PNG]` (`#05`) | *"Find your path"* right feature panel, Hero headline overlay top block (`#131351` in `#02`), active vertical tab text, institutional CTA banners |
| **IEEE Royal Action Blue** | `#22509E` | `34, 80, 158` | `[MEASURED-PNG]` (`#10`) | Outlined pill CTA button border & text, scrolled header icons, footer navigation links, card overlay tint (`#265098` at ~`88%` alpha in `#01`) |
| **IEEE Architectural Cyan** | `#2AB5E8` | `42, 181, 232` | `[MEASURED-PNG]` (`#05`) | Signature `1px` vertical section connectors, `45°`-angled tab/utility underlines, full-width footer top rule |
| **IEEE Highlight Gold/Yellow** | `#FAE043` | `250, 224, 67` | `[MEASURED-PNG]` (`#03`) | Uppercase category kickers (`IEEE FOUNDATION`, `CONFERENCES`) on dark blue card overlays; hero underline accents (`#FFD100` brand gold) |
| **Canvas Pure White** | `#FFFFFF` | `255, 255, 255` | `[MEASURED-PNG]` (`#05`, `#10`) | Default page surface, scrolled main header, Hero lower CTA card block, Global Footer background |
| **Section Cool Gray** | `#F4F4F5` | `244, 244, 245` | `[MEASURED-PNG]` (`#03`, `#10`) | Alternating editorial section background (*"Happening Across IEEE"*), scrolled utility top bar, secondary anchor bar |
| **Editorial Warm Cream** | `#FEEECC` | `254, 238, 204` | `[MEASURED-JPG]` (`#06`) | *"Latest Innovations"* card content body below 16:9 media thumbnail (soft editorial contrast against `#FFFFFF` page) |
| **Dark Utility Overlay** | `#1E2229` | `30, 34, 41` (`~85%` α) | `[MEASURED-JPG]` (`#02`: `#22252C`) | Top utility navigation bar when positioned over dark hero imagery |
| **Editorial Display Ink** | `#000000` | `0, 0, 0` | `[MEASURED-PNG]` (`#05`, `#10`) | Lightweight (`300`) section headings (*"Happening Across IEEE"*, *"Latest Innovations"*), uppercase category tags on cream cards |
| **Body Charcoal** | `#222222` | `34, 34, 34` | `[MEASURED-PNG]` (`#10`) | Centered intro paragraphs, card titles on light surfaces, body copy |
| **Muted Metadata Gray** | `#55585F` | `85, 88, 95` | `[MEASURED-JPG]` (`#06`, `#07`) | Card publication dates (`05 Dec 2026`), footer legal/copyright text |
| **Subtle Hairline Gray** | `#E5E7EB` | `229, 231, 235` | `[MEASURED-JPG]` (`#07`) | Footer horizontal divider between sitemap columns and legal bar |

---

## 4. Typography Analysis

### 4.1 Font Family
- **Primary Web Font (`[BRAND-VERIFIED]` + Visual Glyph Verification):** **`Open Sans`**, loaded in weights `300` (Light), `300 italic` (Light Italic), `400` (Regular), `400 italic` (Italic), `600` (SemiBold), and `700` (Bold), with fallback stack `'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif`.
- **Visual Confirmation in Screenshots:** Double-story lowercase `g` (`Happening`, `Technology`, `Progress`, `Anything`), open humanist `a` and `e` apertures, flat-top `t`, and clean vertical terminals in Light `300` display sizes match `Open Sans` Light/Regular/Bold exactly.

### 4.2 Typographic Hierarchy & Scale

| Element | Weight & Style | Measured (`1024w` capture) | Target CSS Scale (`[ESTIMATED-CSS]`) | Line Height & Tracking |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Primary Display (`H1`)** | `300` Light | `~30px`–`44px` | `clamp(2.125rem, 3.4vw, 3.25rem)` (`34px`–`52px`) | `1.18`, `-0.01em` (never `-0.075em`!) |
| **Section Editorial Heading (`H2`)** | `300` Light (`#000000`) | `38px` total line box (`#05`) | `clamp(2rem, 3.2vw, 3rem)` (`32px`–`48px`) | `1.22`, `-0.01em` |
| **Interactive Panel Prompt** | `300` Light *Italic* | `~21px` (*"Find your path at IEEE"*) | `clamp(1.25rem, 1.8vw, 1.625rem)` (`20px`–`26px`) | `1.35`, `0` |
| **Lead / Section Subtitle** | `400` Regular (`#222222`) | `~14px`–`15px` | `1.0625rem` (`17px`) desktop / `0.9375rem` (`15px`) mobile | `1.6`, `0` |
| **Featured Card Title (Lead)** | `400` Regular | `~19px` (*"The Ups and Downs..."*) | `1.375rem` (`22px`) | `1.35`, `0` |
| **Standard Card Title** | `400` Regular | `~16px`–`17px` | `1.125rem` (`18px`) | `1.38`, `0` |
| **Category Kicker / Footer Heading** | `700` Bold, `UPPERCASE` | `~10px`–`11px` | `0.75rem` (`12px`) | `1.2`, `+0.10em` to `+0.12em` |
| **Pill Button Label** | `700` Bold, `UPPERCASE` | `~10px` (`#10`) | `0.75rem` (`12px`) or `0.8125rem` (`13px`) | `1`, `+0.08em` |
| **Utility Nav Links** | `400` Regular / `700` Bold CTA | `~10px`–`11px` | `0.75rem` (`12px`) | `1`, `+0.01em` |
| **Metadata / Dates / Legal** | `400` Regular | `~10px` (`05 Dec 2026`) | `0.75rem` (`12px`)–`0.8125rem` (`13px`) | `1.5`, `0` |

---

## 5. Layout Grids, Containers & Signature Architectural Motifs

### 5.1 Container & Horizontal Spacing
- **`[MEASURED-PNG/JPG]`:** On `1009px` inner viewport width (excluding `15px` scrollbar), content grids consistently start at `x = 41px` and end at `x = 971px` (`930px` content width = `92.1%` of viewport, `40px` side gutter).
- **`[ESTIMATED-CSS]`:** Max container width `1320px` (`82.5rem`), centered (`margin-inline: auto`), with responsive side padding `clamp(1.25rem, 4vw, 3.5rem)`. Narrow centered prose intros (*"Happening Across..."*, *"Together, We Make Progress Possible"*) constrain text to `max-width: 680px` (`42.5rem`).

### 5.2 Signature Architectural Details (Mandatory for Visual Authenticity)

1. **Vertical Cyan Section Connectors (`[MEASURED-PNG]` `#03`, `#05`, `#10`)**:
   - Centered `1px` vertical line in `#2AB5E8`, `56px` to `112px` tall (`height: 4.5rem` standard; `height: 6.5rem` when straddling a section boundary `50%` inside upper section and `50%` inside lower section).
   - Creates deliberate vertical cadence guiding the eye from Hero → Section Heading → Interactive Panel → Innovations → Footer.

2. **Angular `45°` Cyan Accent Lines (`[MEASURED-PNG]` `#02`, `#04`, `#05`)**:
   - **Utility Bar Right-Group Underline (`#02`, `#04`):** A `1px` `#2AB5E8` bottom line under the right-hand utility actions (`Join IEEE`, etc.) whose left end bends upward-left at `45°` for `~12px` (`\________`), visually framing the membership actions inside the utility bar.
   - **Interactive Tab Header Line (`#05`):** Under *"Find your path at IEEE"*, a `1px` `#2AB5E8` horizontal line extends into the left edge of the `#131157` navy panel while its left end bends downward-left at `45°` for `~22px` (`/‾‾‾‾‾‾‾‾`). Implemented cleanly via inline `<svg>` or CSS pseudo-elements so angles remain razor-sharp at any DPI.

3. **`45°` Bottom-Right Section Corner Chamfer (`[MEASURED-JPG/PNG]` `#01`, `#03`, `#09`)**:
   - Full-bleed dark Hero banners (`#01`, `#08`), alternating `#F4F4F5` gray sections (`#03`), and sticky section sub-nav bars (`#09`) feature a crisp `45°` diagonal cut on their **bottom-right corner** (`~32px`–`40px` leg length), revealing the `#FFFFFF` or `#F4F4F5` background beneath:
     ```css
     clip-path: polygon(0 0, 100% 0, 100% calc(100% - 36px), calc(100% - 36px) 100%, 0 100%);
     ```

### 5.3 Header, Navigation & Search Architecture (`#02`, `#04`)
- **Tier 1 — Global Utility Bar (`height: 40px`):**
  - Left cluster: Global IEEE ecosystem links (`IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Students`, `IEEE Region 8`).
  - Right cluster (above `45°` cyan accent line): `Join IEEE` (highlighted in bold cyan `#2AB5E8` on dark / `#00629B` on light), `About UR-CST SB`, `Contact`.
- **Tier 2 — Main Institutional Header (`height: 84px` desktop, `68px` mobile):**
  - **Over-Hero State (`#02`):** Transparent-to-dark top gradient (`linear-gradient(180deg, rgba(12,18,28,0.82) 0%, rgba(12,18,28,0.42) 65%, transparent 100%)`), white Student Branch lockup on left, primary section links / Search button (`🔍`) + Hamburger menu button (`☰`) on right.
  - **Scrolled Sticky State (`#04`):** Utility bar transitions to `#F4F4F5` (`color: #131157`), main header transitions to `#FFFFFF` with `box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06)`, Student Branch lockup switches to official `#00629B` IEEE Blue, and controls switch to `#22509E`.
- **Navigation & Search Drawers:**
  - Clicking `🔍` opens a clean full-width institutional search bar overlay below the header (submitting to `/search?q=...` with live instant filtering across Events, News, Projects, Leadership, and Communities).
  - Desktop displays key top-level institutional links alongside the structured IEEE-style mega-drawer (`☰`) for full 19-route site exploration; mobile (`<1024px`) collapses cleanly into an accessible slide-down/drawer menu with keyboard focus trapping and `Escape` dismissal.

### 5.4 Card Proportions & Component Patterns
1. **Hero Split Overlay Box (`#02` `[MEASURED-JPG]`):**
   - Positioned bottom-left inside container (`width: min(100%, 540px)`).
   - Upper panel: `#131157` (`padding: 28px 32px`), white `300` Light `H1` headline.
   - Lower panel: `#FFFFFF` (`padding: 24px 32px`), concise charcoal intro paragraph + bold `#131157`/`#00629B` CTA row (`> Join Our Community` + secondary `> Discover Our Activities`) + right-edge `<` / `>` slide chevrons.
   - Bottom-right of hero viewport: `36px × 36px` (`border-radius: 4px`) dark translucent pause/play toggle (`||` / `▶`).
2. **"Happening Across..." Overlay Cards (`#01`, `#03`, `#04` `[MEASURED-PNG/JPG]`):**
   - Grid: `repeat(3, minmax(0, 1fr))`, `gap: 24px`, `border-radius: 4px`, `overflow: hidden`.
   - Full-card or upper-half photograph with bottom translucent royal-blue panel (`background: rgba(29, 77, 143, 0.90)` / `#1D4D8F`), `#FAE043` bold uppercase category kicker (`11px`, `+0.10em`), and `#FFFFFF` regular-weight title (`18px`–`20px`). Subtle image zoom (`scale(1.03)`) and overlay deepening on hover.
3. **"Find Your Path..." Interactive Selector (`#05` `[MEASURED-PNG]`):**
   - Grid: `grid-template-columns: minmax(260px, 5fr) minmax(0, 7fr)` (`gap: 48px`, `align-items: center`).
   - Left column: Italic Light prompt (*"Find your path at IEEE UR-CST"*), `45°`-tailed `#2AB5E8` cyan line extending right into the panel, vertical `role="tablist"` buttons (`#131157`, `700` bold when `aria-selected="true"`, `400` regular otherwise, `16px`–`18px`).
   - Right column: `#131157` deep-navy `role="tabpanel"` card (`border-radius: 4px`, `padding: 48px 52px`, `min-height: 300px`), `#FFFFFF` body copy (`16px`, `line-height: 1.65`), and bold `#FFFFFF` chevron link (`> Explore ...`).
4. **"Latest Innovations" Asymmetrical Editorial Cards (`#06` `[MEASURED-JPG]`):**
   - Header row: Left `300` Light `H2` + right outlined pill CTA (`EXPLORE MORE ↗`).
   - Grid: **`grid-template-columns: 1.5fr 1fr 1fr`** (`[MEASURED-JPG]` exact `382 : 253 : 256` ratio!), `gap: 24px`, `align-items: start`.
   - Card anatomy: `border-radius: 4px`, `overflow: hidden`, `16 / 10` photographic top media, `#FEEECC` warm cream content body (`padding: 24px 28px`), `#000000` bold uppercase category tag (`11px`), `#000000` regular title (`22px` on lead card, `18px` on secondary cards), and `#4B5563` date (`12px`).
5. **Outlined Pill CTA Buttons (`#06`, `#10` `[MEASURED-PNG]`):**
   - `height: 44px`, `padding: 0 28px`, `border-radius: 9999px`, `border: 1.5px solid #22509E`, `background: transparent`, `color: #22509E`, `font: 700 12px/1 'Open Sans'`, `letter-spacing: 0.08em`, `text-transform: uppercase`.
   - Hover/focus: `background: #00629B`, `border-color: #00629B`, `color: #FFFFFF`.
6. **Global Institutional Footer (`#07` `[MEASURED-JPG]`):**
   - Top transition: Centered vertical `#2AB5E8` line (`64px`) terminating into a `100%`-width `1px solid #2AB5E8` top border.
   - Upper sitemap (`background: #FFFFFF`, `padding: 56px 0 44px`): 3 structural column groups (`ABOUT IEEE UR-CST` split into 2 sub-lists, `QUICK LINKS`, `IEEE RESOURCES & FOLLOW US` with `32px × 32px` `#1A52A5`/`#00629B` rounded-`4px` social icon badges).
   - Lower legal bar (`border-top: 1px solid #E5E7EB`, `padding: 28px 0 40px`): Left Student Branch `#00629B` lockup; right horizontal utility links (`Home`, `Sitemap`, `Accessibility`, `Nondiscrimination Policy`, `Privacy Policy`, `Terms`) above institutional copyright notice explicitly identifying the University of Rwanda — College of Science and Technology IEEE Student Branch.

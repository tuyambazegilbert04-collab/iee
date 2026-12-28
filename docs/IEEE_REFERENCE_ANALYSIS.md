# Official IEEE Design Language & Reference Analysis (`Phase 0 Remediated`)

**Date:** 2026-12-06 (Reconciled post-Independent Review `IR-07`, `IR-13`)  
**Primary Design Reference:** `https://www.ieee.org/` (analyzed via supplied captures; direct live fetch unavailable)  
**Primary Brand Rule Source:** [IEEE Identity Guidelines — Student Branch Identifiers (vTools #26853, p. 26)](https://enotice.vtools.ieee.org/attachments/download/26853#page=26)

---

## 1. Evidence Taxonomy & Inspection Boundaries

To ensure strict separation of facts from visual interpretation:
- **`[BRAND-RULE]`** — Verified directly from official IEEE Identity Guidelines documentation (`#00629B`, `#000000`, `#FFFFFF`, master lockup clear-space & non-modification rules).
- **`[SCREENSHOT-SAMPLED]`** — Pixel values `(x, y)` or bounding-box geometry measured directly from the supplied desktop reference screenshots. **Note:** Zero live `getComputedStyle` CSS values could be extracted because `chrome_devtools` browser automation and outbound fetches to `ieee.org` were unavailable in the restricted agent environment (`[UNVERIFIED-ENV]`).
- **`[VISUAL-ESTIMATE]` / `[PROPOSED-TOKEN]`** — Responsive CSS equivalents (`Open Sans` web typeface, fluid `clamp()` font sizes, tablet/mobile breakpoints) proposed by engineering to reproduce the visible reference composition and submitted for review in [`specimen/index.html`](../specimen/index.html).
- **`[PROVISIONAL-EXTENDED-CAPTURE]`** — Elements observed in four additional session captures supplied to Gemini Carbon (`Scrolled Sticky Header`, `White Global Footer`, `Membership Hero`, `External Account Form`) that were outside the 7 primary desktop PNGs attached to the independent review session.

---

## 2. Reconciled Reference Capture Mapping (7 Shared Review Captures + 4 Session Captures)

### 2.1 Primary 7-Capture Reference Set (Shared Across Independent Review)

| Review Capture # | Corresponding Session Capture (`1024w` downscaled copy) | Reference Section Shown | Key Measured Geometry & Coordinates (`1024w` coordinate space) |
| :--- | :--- | :--- | :--- |
| **Capture 1** | `02` (`ae8ad488.jpg`, `1024×510`) | `ieee.org` Opening Hero + Top Utility Strip + Transparent Header | Utility bar `y = 0..38`; transparent logo/search/menu row; lower-left split panel `x = 31..463` (`w = 433px`), upper indigo block `y = 307..415` (`h = 109px`), lower white CTA block `y = 417..508` (`h = 92px`). |
| **Capture 2** | `01` (`deb88e23.jpg`, `1024×511`) | Hero bottom-right pause control (`\|\|`) + `45°` corner cut → *"Happening Across IEEE"* | Centered `1px` vertical cyan hairline crossing hero boundary; 3 equal cards on `#F4F4F5` at `x = 41..338` (`298px`), `357..654` (`298px`), `673..971` (`299px`) with `19px` gaps (`~56px` gutter / `~28px` gap at full `1440w` desktop scale). |
| **Capture 3** | `03` (`f5a74960.png`, `1024×498` lossless) | Transition from *"Happening Across IEEE"* bottom-right `45°` chamfer → *"IEEE Is the Global Community..."* | Cool gray section sampled at `(100, 160)` = `#F4F4F5`; card yellow kicker sampled at `(381, 10)` = `#FAE043`; centered vertical cyan hairline `x = 505..506`, `y = 111..223` (`113px`). |
| **Capture 4** | `05` (`0db869bf.png`, `1024×512` lossless) | *"Find your path at IEEE"* two-column interactive audience panel | White canvas `(50, 50)` = `#FFFFFF`; `H2` ink `#000000` (`y = 56..93`); `45°`-angled cyan rule at `(200, 219)` = `#2AB5E8`; deep indigo right panel `x = 444..927` (`w = 484px`), `y = 176..429` (`h = 254px`), sampled at `(650, 400)` = `#131157`. |
| **Capture 5** | `06` (`7df8530c.jpg`, `1024×516`) | *"Latest Innovations"* split heading + asymmetric 3-card grid | Exact **`1.5 : 1 : 1`** horizontal card ratio (`506:337:338` on full desktop capture; `382px : 253px : 256px` at `x = 41..422`, `443..695`, `716..971` on `1024w` capture); `16:9` top media + warm cream card body sampled at `(150, 450)` = `#FEEECC`. |
| **Capture 6** | `09` (`c123cbbb.jpg`, `1024×516`) | `ieee.org/membership/join` sub-navigation bar (`Professionals` \| `Students` \| `Member Stories`) | `#F4F4F5` bar with top `#2AB5E8` hairline, vertical active cyan tick above active item, bottom-right `45°` corner cut, and centered vertical cyan hairline into `H2`. |
| **Capture 7** | `10` (`af18db10.png`, `1024×507` lossless) | Centered membership copy (*"Together, We Make Progress Possible"*) + 3 outlined pill CTAs | Subnav gray `(100, 30)` = `#F4F4F5`; pill button 1 `x = 223..412` (`w = 190px`), `y = 435..469` (`h = 35px` on `1024w` ≈ `44px`–`46px` at desktop scale); pill text darkest pixel sampled at `(280, 450)` = `#22509E`. |

### 2.2 Extended Session Captures (`[PROVISIONAL-EXTENDED-CAPTURE]`)
Four additional captures uploaded in the Gemini Carbon conversation are treated as **provisional design inputs** (demonstrated transparently in [`specimen/index.html`](../specimen/index.html) for reviewer sign-off rather than assumed as pre-verified):
- **Session Capture `04` (`40c2ef4e.jpg`):** Scrolled sticky state showing `#F4F4F6` (`20, 400`) utility strip + `#FFFFFF` (`80, 500`) main header bar with blue logo (`#1D4D8F` JPEG-sampled / `#00629B` brand rule) and blue search/menu icons.
- **Session Capture `07` (`42e4973c.jpg`):** Deep indigo bottom banner + vertical cyan hairline intersecting a full-width horizontal cyan top border above a `#FFFFFF` multi-column institutional footer (`ABOUT IEEE`, `QUICK LINKS`, `FOLLOW US` `#1A52A5` social badges, legal links, and copyright).
- **Session Capture `08` (`ade1c74c.jpg`):** Secondary membership hero with lower-left `#131351` indigo overlay box.
- **Session Capture `11` (`f7bea1d1.png`):** External `Create an IEEE Account` (`Country/Region: Rwanda`) form — used solely to confirm our strict external handoff rule (never imitated locally).

---

## 3. Reconciled Color Specification by Evidence Type

| Token Role | Hex | sRGB | Evidence Classification | Verified Contrast & Usage Notes |
| :--- | :--- | :--- | :--- | :--- |
| **IEEE Master Brand Blue** | `#00629B` | `0, 98, 155` | **`[BRAND-RULE]`** (PMS 3015 C) | `6.52:1` on `#FFFFFF` (AA Pass). Required color for official IEEE Master Brand / Student Branch identifiers on white surfaces. |
| **Pure White / Pure Black** | `#FFFFFF` / `#000000` | `255,255,255` / `0,0,0` | **`[BRAND-RULE]`** + **`[SCREENSHOT-SAMPLED]`** | `21.00:1`. Approved monochrome identifier colors and primary editorial canvas / display heading ink. |
| **Deep Indigo-Navy** | `#131157` | `19, 17, 87` | **`[SCREENSHOT-SAMPLED]`** (Capture 4 `(650,400)`) | `16.86:1` on `#FFFFFF`. Used for Hero split-card top block, *"Find your path"* right panel, active tab text, and institutional CTA banners. |
| **Action / Pill Blue** | `#22509E` | `34, 80, 158` | **`[SCREENSHOT-SAMPLED]`** (Capture 7 `(280,450)`) | `7.75:1` on `#FFFFFF`; `7.05:1` on `#F4F4F5`. Used for outlined pill button borders/labels and navigation links. |
| **Card Overlay Blue** | `rgba(29, 77, 143, 0.92)` | Solid base `#1D4D8F` | **`[SCREENSHOT-SAMPLED]`** (Capture 2 `(580,430)`) | Solid `#1D4D8F` yields `8.37:1` with `#FFFFFF` titles and `6.30:1` with `#FAE043` gold kickers. |
| **Architectural Cyan** | `#2AB5E8` | `42, 181, 232` | **`[SCREENSHOT-SAMPLED]`** (Capture 4 `(200,219)`) | `1.85:1` on `#FFFFFF` — **restricted strictly to decorative `1px` hairlines and angled connectors**, never body text or sole control borders. |
| **Highlight Gold** | `#FAE043` | `250, 224, 67` | **`[SCREENSHOT-SAMPLED]`** (Capture 3 `(381,10)`) | `6.30:1` on `#1D4D8F` / `13.41:1` on `#131157`. Uppercase kickers on dark blue/indigo surfaces only. |
| **Section Cool Gray** | `#F4F4F5` | `244, 244, 245` | **`[SCREENSHOT-SAMPLED]`** (Captures 3 & 7) | Alternating editorial section surface (`14.47:1` with `#222222` body copy). |
| **Innovation Card Cream** | `#FEEECC` | `254, 238, 204` | **`[SCREENSHOT-SAMPLED]`** (Capture 5 `(150,450)`) | Editorial card body surface (`18.32:1` with `#000000` headings/kickers; `7.08:1` with `#4B5058` dates). |
| **Dark Utility Cyan Link** | `#63D2FA` | `99, 210, 250` | **`[PROPOSED-TOKEN]`** | `9.86:1` on `#181C24` dark utility bar (`Join IEEE` link highlight). |

---

## 4. Typography & Responsive Geometry (`[VISUAL-ESTIMATE]` / `[PROPOSED-TOKEN]`)

1. **Typeface Selection (`Open Sans` — `[PROPOSED-TOKEN]`):**
   - Screenshot glyphs alone cannot prove the exact webfont file served by `ieee.org` or establish a mandate for Student Branch body copy. `Open Sans` (`300`, `300i`, `400`, `400i`, `600`, `700`) is proposed as an engineering design decision because it is widely used across IEEE digital properties and reproduces the light (`300`) humanist display hierarchy (`H1`/`H2` with open apertures and `-0.01em` restrained tracking) visible in Captures 1–7.
   - Live text (`IEEE Univ-Rwanda Student Branch`) is used for the provisional header/footer branch name rather than attempting to recreate an official IEEE lockup font (Formata) without official vector artwork (`IR-03`).
2. **Desktop-to-Mobile Structural Proportions:**
   - **Desktop (`1280px`–`1440px`, `[SCREENSHOT-SAMPLED]` proportions + `[PROPOSED-TOKEN]` CSS):** `1320px` max container, `~56px` (`3.5rem`) outer gutters, `28px` (`1.75rem`) grid gaps, `36px` `45°` bottom-right section chamfers, `3`-col equal overlay grid, `5fr : 7fr` audience selector, and `1.5fr : 1fr : 1fr` (`506:337:338`) cream innovation grid.
   - **Mobile & Tablet (`320px`–`1024px`, `[PROPOSED-TOKEN]` — not depicted in the 7 desktop captures):** Because narrow viewports were not present in the supplied captures and live `ieee.org` mobile inspection was blocked (`[UNVERIFIED-ENV]`), all mobile/tablet stacking rules (stacked `16:10` hero above split card, `2`-col → `1`-col grids, collapsible 4-category drawer, content-driven heights) are explicitly labeled as **engineering responsive adaptations** demonstrated in [`specimen/specimen.css`](../specimen/specimen.css).

# IEEE UR-CST Student Branch — Master Visual Design Specimen (`v1.0 — APPROVED`)

**Status:** **APPROVED AUTHORITATIVE LOCAL VISUAL BASELINE** (`Master Visual Specimen v1.0`, approved by Gilbert Tuyambaze on December 6, 2026 — see [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md))
**Frozen Baseline Commit:** `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (tag: `visual-specimen-v1.0`)
**Isolated Specimen Files:** [`specimen/index.html`](../specimen/index.html) (`SHA-256: 680150d2...c488153`) · [`specimen/specimen.css`](../specimen/specimen.css) (`SHA-256: 0d416a4b...7cac9`)
**Scope Notice:** Covers visual direction across all 10 assessment categories; does not independently certify WCAG accessibility, security, functional correctness, or official IEEE/UR brand-asset authorization. Phase 0 engineering review is also approved ([`docs/PHASE_0_FINAL_REVIEW.md`](PHASE_0_FINAL_REVIEW.md)), authorizing Phase 1 token and accessible primitive implementation.

---

## 1. Purpose & Isolation Architecture

To satisfy Finding `IR-07` and Section 9 of the Phase 0 remediation brief, [`specimen/index.html`](../specimen/index.html) demonstrates the complete proposed IEEE editorial design language adapted for the **IEEE University of Rwanda — College of Science and Technology Student Branch** (`IEEE UR-CST Student Branch`) before any production React component or global stylesheet is written.

### How to Open & Review the Specimen
1. **Via Vite Dev Server (when local port binding is permitted):**
   ```bash
   nvm use
   npm run dev
   # Navigate to: http://localhost:5173/specimen/index.html
   ```
2. **Direct Filesystem Open (zero server required):**
   Open `specimen/index.html` directly in Chrome or Firefox (`file:///home/gilbert/Documents/Project/iee/specimen/index.html`). All Student Branch images use relative `../src/GALLERY/...` and `../src/team profile/...` paths so they resolve offline without bundling.
3. **Code & Token Audit (Static Inspection):**
   Review semantic HTML landmarks, WAI-ARIA `tablist`/`tabpanel` contracts, CSS custom properties, and responsive `@media` queries directly in [`specimen/index.html`](../specimen/index.html) and [`specimen/specimen.css`](../specimen/specimen.css).

---

## 2. Demonstrated IEEE Visual Patterns Mapped to Reference Evidence

| Specimen Pattern | Reference Capture Source | Concrete Implementation in `specimen/` | Provenance Status |
| :--- | :--- | :--- | :--- |
| **Heading & Body Typography** | Review Captures 1–7 | `Open Sans` `300` Light editorial display (`H1` `30px`–`44px`, `H2` `30px`–`46px`, `-0.01em` tracking, `1.2`–`1.22` line-height), `300 italic` pathway prompt, `400` Regular body (`16px`), `700` Bold uppercase kickers (`12px`, `+0.10em`). | **`[APPROVED-SPECIMEN v1.0]`** (Approved by Gilbert on `2026-12-06`; live `ieee.org` CSS was not inspectable offline). |
| **Brand & Surface Palette** | Official IEEE Identity Guide + Review Captures 1–7 | `#00629B` Master Brand Blue (`[BRAND-RULE]`); `#131157` Deep Indigo-Navy, `#22509E` Action Blue, `#1D4D8F` (`92%` α) Card Overlay Blue, `#2AB5E8` `1px` Cyan dividers, `#FAE043` Gold kicker, `#F4F4F5` Cool Gray section, `#FEEECC` Cream card body (`[SCREENSHOT-SAMPLED]`). | Mixed **`[BRAND-RULE]`** + **`[SCREENSHOT-SAMPLED]`** (see exact WCAG contrast table below). |
| **Global Utility Navigation** | Review Capture 1 | Compact `38px` top bar with `IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Students`, `IEEE Region 8` on left; `Join IEEE` + `Contact Branch` on right framed by a `1px` `#2AB5E8` underline with a `45°` upward-left diagonal bend. | **`[SCREENSHOT-SAMPLED]`** (`Join IEEE` text lightened to `#63D2FA` on dark bar for `9.86:1` AAA contrast). |
| **Transparent Main Header + Scrolled State Preview** | Review Capture 1 (+ Session Capture 04) | Dark translucent gradient header over hero featuring live-text working identity (`IEEE UR-CST Student Branch`), 4 simplified IA category links, Search drawer button (`🔍`), and 4-column IA Hamburger drawer (`☰`). Includes a top specimen button to toggle the **Scrolled Sticky White** preview state. | Over-hero state: **`[SCREENSHOT-SAMPLED]`**; Scrolled white sticky state: **`[APPROVED-SPECIMEN v1.0]`** (visual treatment approved; working live-text identity remains subject to institutional brand governance). |
| **Full-Width Photographic Hero** | Review Captures 1 & 2 | Authentic `INDUSTRIAL VISIT1.jpg` (`2048×1366` Zipline Muhanga visit) and `TECHX1.jpg` (`TechX Rwanda 2026`), static by default (zero unrequested autoplay — `IR-06`) with manual switcher button, lower-left `#131157` + `#FFFFFF` split card, and `36px` `45°` bottom-right corner chamfer. | **`[SCREENSHOT-SAMPLED]`** + **`[ACCESSIBILITY-REMEDIATED]`** (static-first hero). |
| **Cyan Architectural Dividers & Angular Transitions** | Review Captures 2, 3, 4, 6 | Centered `1px` `#2AB5E8` vertical hairlines (`72px` tall) straddling `45°` chamfered section boundaries (`Hero → Gray Section → White Section`) and intersecting the full-width `1px` `#2AB5E8` footer top border. | **`[SCREENSHOT-SAMPLED]`** |
| **Blue Event & News Overlay Cards** | Review Captures 2 & 3 | Equal 3-column grid (`28px` gap) on `#F4F4F5` cool gray surface; full-bleed branch photos (`TECHX1.jpg`, `INDUSTRIALVISIT2.jpg`, `START4.jpg`) with bottom `rgba(29, 77, 143, 0.92)` panel, `#FAE043` gold uppercase kicker, and white regular title. | **`[SCREENSHOT-SAMPLED]`** |
| **Interactive Audience Selection Panel** | Review Capture 4 | Two-column `5fr : 7fr` layout: `300 italic` *"Find your path at IEEE UR-CST"* prompt, inline SVG `45°` downward-left `#2AB5E8` rule extending into the `#131157` deep-navy `tabpanel`, and full keyboard arrow-key WAI-ARIA `tablist` across 4 verified audiences. | **`[SCREENSHOT-SAMPLED]`** |
| **Asymmetric Cream Innovation Cards (`1.5fr : 1fr : 1fr`)** | Review Capture 5 | Exact `1.5 : 1 : 1` (`506:337:338` / `382:253:256`) grid (`align-items: start`), `16:9` photo crops (`TECHX4.jpg`, `START1.jpg`, `INDUSTRIALVISIT3.jpg`), `#FEEECC` warm cream card bodies, black bold uppercase domain kickers, and regular-weight titles (`22px` lead / `18px` secondary). | **`[SCREENSHOT-SAMPLED]`** |
| **Outlined Pill-Shaped Buttons** | Review Captures 5 & 7 | `min-height: 44px`, `border-radius: 9999px`, `1.5px solid #22509E`, uppercase `700` tracked (`0.08em`) text, transitioning to solid `#00629B` with `#FFFFFF` text on hover; plus `pill-btn--inverse` on `#131157` navy panels. | **`[SCREENSHOT-SAMPLED]`** |
| **Leadership Neutral Placeholder Pattern** | `IR-03` & Section 7 | Demonstrates verified portrait (`chairman.png`) alongside clean geometric SVG silhouette placeholders (`Official Portrait Pending` + `Officer Name Pending Verification`) replacing `secretary.jpeg` and `treasurer (2).jpeg`. | **`[GOVERNANCE-DECISION]`** |
| **Institutional Footer Styling** | Session Capture 07 + Section 6 IA | `#FFFFFF` surface beneath a centered vertical `#2AB5E8` hairline meeting a `100%`-width `1px` `#2AB5E8` rule; 4-column sitemap matching the simplified 4-category IA, provisional contact email notice, official IEEE legal links, and working identity disclaimer. | **`[APPROVED-SPECIMEN v1.0]`** (visual layout & styling approved; mailbox & institutional naming remain subject to [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md)). |

---

## 3. Mathematically Computed WCAG 2.2 Relative Luminance Contrast Table

All contrast ratios below were computed programmatically from exact sRGB hex values (`[SOURCE-OBSERVED]`):

| Foreground | Background | UI Role in Specimen | Exact Ratio | WCAG 2.2 Level |
| :--- | :--- | :--- | :--- | :--- |
| `#00629B` | `#FFFFFF` | IEEE Master Brand Blue text/identity on white header & footer | **`6.52:1`** | **AA Pass** (Normal & Large) |
| `#004B78` | `#FFFFFF` | Darker IEEE Blue link/button hover state | **`9.22:1`** | **AAA Pass** |
| `#131157` | `#FFFFFF` | Deep Indigo-Navy audience tab labels & chevron links on white | **`16.86:1`** | **AAA Pass** |
| `#131157` | `#F4F4F5` | Deep Indigo-Navy utility links on cool gray bar | **`15.34:1`** | **AAA Pass** |
| `#E2E8F5` | `#131157` | Soft inverse body copy inside `#131157` navy panels | **`13.73:1`** | **AAA Pass** |
| `#22509E` | `#FFFFFF` | Outlined pill button text & border (`1.5px`) on white | **`7.75:1`** | **AAA Pass** |
| `#22509E` | `#F4F4F5` | Action links / pill buttons on `#F4F4F5` cool gray | **`7.05:1`** | **AAA Pass** |
| `#FAE043` | `#1D4D8F` | Gold uppercase kicker on solid equivalent of card blue overlay | **`6.30:1`** | **AA Pass** (Normal & Large) |
| `#FFFFFF` | `#1D4D8F` | White card title on solid equivalent of card blue overlay | **`8.37:1`** | **AAA Pass** |
| `#63D2FA` | `#181C24` | `Join IEEE` highlight link on dark utility bar | **`9.86:1`** | **AAA Pass** |
| `#000000` | `#FEEECC` | Black kicker & title on warm cream innovation card | **`18.32:1`** | **AAA Pass** |
| `#4B5058` | `#FEEECC` | Muted metadata line on warm cream innovation card | **`7.08:1`** | **AAA Pass** |
| `#222222` | `#F4F4F5` | Body charcoal copy on cool gray section | **`14.47:1`** | **AAA Pass** |
| `#2AB5E8` | `#FFFFFF` | `1px` Architectural Cyan hairlines (`1.85:1` — decorative non-text separator only; **never** used for text or sole control boundary on light backgrounds) | `Decorative` | Exempt (SC 1.4.11 decorative) |

---

## 4. Responsive Layout Principles (`Desktop`, `Tablet`, `Mobile` & `200%` Zoom)

To prevent the reflow hazards identified in `IR-08` (such as `min-height: calc(100vh - 78px)`, `690px` mobile hero locks, and `position: absolute; bottom: 27px` pinned card links):

1. **Desktop (`>= 1025px`, `1280px`, `1440px`, `1920px`):**
   - `1320px` max-width container with fluid `clamp(1.25rem, 4vw, 3.5rem)` (`~56px`) gutters and `28px` card gaps.
   - Inline 4-pillar header links + Search/Menu icons; Hero overlays split panel at bottom-left of `min-height: 41rem` canvas; `3`-column equal `"Happening"` grid; `5fr : 7fr` interactive `"Find your path"` split panel; `1.5fr : 1fr : 1fr` asymmetric `"Innovations"` grid.
2. **Tablet (`769px`–`1024px`):**
   - Inline header category links collapse cleanly into the `☰` 2×2 drawer; `"Find your path"` stacks vertically with full-width tab list above the `#131157` panel; `"Innovations"` reflows to a 2-column grid where `.cream-card--lead` spans `1 / -1` (`100%` width) above the two secondary cards.
3. **Mobile (`320px`, `360px`, `390px`–`768px`) & `200%` Zoom:**
   - Utility bar trims secondary ecosystem links (`IEEE.org` + `Join IEEE` + `Contact Branch` retained; full ecosystem accessible in footer/drawer).
   - **Intentional Mobile Hero Stacking:** Hero switches from absolute background to a dedicated `16:10` photographic top frame (`position: relative`), with the `#131157` + `#FFFFFF` split card flowing naturally beneath (`margin-top: -2.5rem`) so long headlines or `200%` zoom never clip or collide with controls.
   - All card grids (`Happening`, `Innovations`, `Leadership`), footer columns, and pill CTA groups stack to `1fr` with content-driven heights (`min-height: auto`) and `>= 44px` touch targets.

*(Note: Gilbert Tuyambaze formally approved the desktop, tablet, and mobile visual presentation of `Master Visual Specimen v1.0` on December 6, 2026 — see [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md). Because interactive headless Chrome remains blocked inside the agent sandbox (`[UNVERIFIED-ENV]`), rendered WCAG accessibility, `200%` zoom, and `320px` reflow verification must still be executed on the host per [`README.md`](../README.md#5-manual-browser-verification-procedure) during implementation QA.)*

---

## 5. Versioned Visual Baseline Lock (`Master Visual Specimen v1.0`)

- **Approved By:** Gilbert Tuyambaze on December 6, 2026 ([`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md)).
- **Baseline Git Commit:** `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (`visual-specimen-v1.0`).
- **Immutability Rule:** Do **not** alter `specimen/index.html` or `specimen/specimen.css` or introduce alternative typography, colors, card proportions, angular transitions, or layout treatments in Phase 1–7 without explicit written approval from Gilbert Tuyambaze.

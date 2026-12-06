# IEEE UR-CST Student Branch — Master Design System Specification (`Visual Baseline Locked`)

**Status:** **APPROVED VISUAL FOUNDATION FOR PHASE 1** (`Master Visual Specimen v1.0` approved by Gilbert Tuyambaze on December 6, 2026 — see [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md); Phase 0 engineering gate approved in [`docs/PHASE_0_FINAL_REVIEW.md`](PHASE_0_FINAL_REVIEW.md))
**Authoritative Specimen Baseline:** [`specimen/index.html`](../specimen/index.html) & [`specimen/specimen.css`](../specimen/specimen.css) at commit `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (tag: `visual-specimen-v1.0`)
**Color Mode:** Light Institutional Mode Only (no dark mode).
**Change-Control Rule:** Do **not** introduce alternative typography, colors, component geometry, border radii, layout patterns, or decorative treatments without explicit approval from Gilbert Tuyambaze.

---

## 1. Evidence Provenance Legend

Every token and pattern in this specification is tagged by its verification basis (`IR-07`, `IR-13`):
- **`[BRAND-RULE]`** — Official [IEEE Identity Guidelines (p. 26)](https://enotice.vtools.ieee.org/attachments/download/26853#page=26).
- **`[SCREENSHOT-SAMPLED]`** — Sampled from the 7 primary desktop reference captures (see `docs/IEEE_REFERENCE_ANALYSIS.md`).
- **`[APPROVED-SPECIMEN v1.0]`** — Visual design token, typography, or responsive layout pattern formally approved by Gilbert Tuyambaze on `2026-12-06` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`; covers visual direction only, not runtime accessibility/security certification).

---

## 2. Semantic Token Specification (`src/styles/tokens.css` Target)

### 2.1 Color Palette & Computed sRGB Luminance Contrast Pairs

```css
:root {
  /* [BRAND-RULE] Official IEEE Colors */
  --ieee-blue: #00629b;              /* 6.52:1 vs #FFFFFF (AA Normal & Large) */
  --ieee-blue-hover: #004b78;        /* 9.22:1 vs #FFFFFF (AAA) */
  --surface-white: #ffffff;
  --text-display: #000000;           /* 21.00:1 vs #FFFFFF; 18.32:1 vs #FEEECC */

  /* [SCREENSHOT-SAMPLED] Editorial Surfaces & Accents */
  --ieee-navy: #131157;              /* 16.86:1 vs #FFFFFF; 15.34:1 vs #F4F4F5 (AAA) */
  --ieee-navy-hover: #1d1a73;
  --ieee-action-blue: #22509e;       /* 7.75:1 vs #FFFFFF; 7.05:1 vs #F4F4F5 (AAA) */
  --ieee-overlay-blue-solid: #1d4d8f;/* Fallback & contrast baseline */
  --ieee-overlay-blue: rgba(29, 77, 143, 0.92); /* 8.37:1 with #FFFFFF; 6.30:1 with #FAE043 */
  --ieee-cyan: #2ab5e8;              /* Decorative 1px hairlines ONLY (1.85:1 on white — never text) */
  --ieee-gold: #fae043;              /* 6.30:1 on #1D4D8F; 13.41:1 on #131157 (AA/AAA) */
  --surface-muted: #f4f4f5;          /* Alternating section & scrolled utility surface */
  --surface-cream: #feeecc;          /* Innovation card body surface */

  /* [APPROVED-SPECIMEN v1.0] Supporting Text, Borders & Semantic Feedback */
  --ieee-cyan-on-dark: #63d2fa;      /* 9.86:1 vs #181C24 dark utility bar (AAA) */
  --surface-utility-dark: rgba(24, 28, 36, 0.92);
  --text-primary: #222222;           /* 15.91:1 vs #FFFFFF; 14.47:1 vs #F4F4F5 (AAA) */
  --text-secondary: #4b5058;         /* 8.12:1 vs #FFFFFF; 7.38:1 vs #F4F4F5; 7.08:1 vs #FEEECC */
  --text-inverse: #ffffff;
  --text-inverse-soft: #e2e8f5;      /* 13.73:1 vs #131157 (AAA) */
  --border-hairline: #e5e7eb;
  --border-default: #d1d5db;
  --border-input: #6b7280;           /* 4.83:1 vs #FFFFFF (>3:1 UI non-text contrast SC 1.4.11) */

  /* [APPROVED-SPECIMEN v1.0] Accessible Form / Alert Status Pairs */
  --status-success-bg: #ecfdf5;
  --status-success-text: #065f46;    /* 7.35:1 vs #ECFDF5 */
  --status-error-bg: #fef2f2;
  --status-error-text: #991b1b;      /* 7.52:1 vs #FEF2F2 */
}
```

### 2.2 Typography Scale (`[APPROVED-SPECIMEN v1.0]`)

- **Font Stack:** `'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif` (loaded via `<link rel="preconnect">`, never `@import` in CSS).
- **Scale & Weights:**
  - `--text-hero`: `clamp(1.875rem, 3.1vw, 2.75rem)` (`30px`–`44px`), weight `300` Light, line-height `1.2`, tracking `-0.01em`.
  - `--text-h1` / `--text-h2`: `clamp(1.875rem, 3vw, 2.875rem)` (`30px`–`46px`), weight `300` Light, line-height `1.22`, tracking `-0.01em`.
  - `--text-prompt`: `clamp(1.25rem, 1.8vw, 1.5625rem)` (`20px`–`25px`), weight `300` Light Italic, line-height `1.35`.
  - `--text-card-lead`: `1.375rem` (`22px`), weight `400` Regular, line-height `1.36`.
  - `--text-card`: `1.125rem` (`18px`), weight `400` Regular, line-height `1.38`.
  - `--text-body`: `1rem` (`16px`), weight `400` Regular, line-height `1.62`.
  - `--text-kicker` / `--text-button`: `0.75rem` (`12px`), weight `700` Bold, uppercase, tracking `0.08em`–`0.10em`.

### 2.3 Containers, Spacing & Geometry (`[SCREENSHOT-SAMPLED]` + `[APPROVED-SPECIMEN v1.0]`)

- **Container:** `--container-max: 82.5rem` (`1320px`); `--container-narrow: 43.5rem` (`696px`); `--gutter: clamp(1.25rem, 4vw, 3.5rem)` (`20px` mobile → `56px` desktop).
- **Grid Gaps:** `28px` (`1.75rem`) desktop → `20px` (`1.25rem`) mobile.
- **Corner Radii & Chamfers:** `--radius-card: 4px`; `--radius-pill: 9999px`; `--chamfer: 36px` desktop (`24px` mobile) `45°` bottom-right polygon clip on Hero and `#F4F4F5` sections.

---

## 3. Interactive States, Motion Defaults & Reflow Rules (`IR-06`, `IR-08`)

### 3.1 Mandatory Interactive State Contract
Every interactive primitive (`Button`, `NavLink`, `Tab`, `IconTrigger`, `Input`, `CardLink`) must implement five distinct, non-color-only states:
1. **Default:** Meets `>= 4.5:1` text contrast and `>= 3:1` interactive boundary contrast (e.g., `1.5px solid #22509E` on pill buttons; `1px solid #6B7280` on text inputs).
2. **Hover:** Background/fill inversion on pill buttons (`#00629B` fill + `#FFFFFF` text) or explicit `text-decoration: underline` on inline/chevron links.
3. **Focus (`:focus-visible`):** Unobscured `2px solid #00629B` (`3px` offset) on light surfaces; `2px solid #63D2FA` (`3px` offset) inside `.dark-surface` regions (`#131157` navy, `#181C24` utility bar, hero controls). Never set `outline: 0` without a high-contrast `>= 3:1` replacement indicator.
4. **Active / Expanded / Selected:** Programmatic `aria-current="page"` on active routes, `aria-expanded="true|false"` on Search and Menu triggers, and `aria-selected="true|false"` + roving `tabIndex` (`0` / `-1`) on audience `tablist` buttons.
5. **Disabled / Submitting:** `aria-disabled="true"` or `disabled` with `opacity: 0.6`, `cursor: not-allowed`, and live status text (`Sending...`) announced via `role="status"` / `aria-live="polite"`.

### 3.2 Motion Defaults (`IR-06`)
- **Zero Unrequested Autoplay:** Hero banners default to **static photography** (with optional user-initiated slide switch or explicit `Pause`/`Play` toggle). No `setInterval` background movement runs automatically on page load.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` collapses all transition/animation durations to `0.01ms` and disables smooth scrolling.

### 3.3 Reflow & `200%` Zoom Safety Rules (`IR-08`)
- **Forbidden Patterns:**
  - Never use `min-height: calc(100vh - ...)` on content sections.
  - Never use `position: absolute; bottom: ...` to pin CTAs inside cards (use `display: flex; flex-direction: column` with `margin-top: auto` in normal flow so long local Kinyarwanda/English titles expand the card naturally without overlapping links).
  - Never stack multiple competing `@media` blocks for the same breakpoint.
- **Concrete Reflow Breakpoints (`[APPROVED-SPECIMEN v1.0]`):**
  - `>= 1025px`: Inline 4-category nav, `3`-col equal `"Happening"` grid, `5fr : 7fr` `"Find your path"` split, `1.5fr : 1fr : 1fr` `"Innovations"` grid, `4`-col footer.
  - `769px`–`1024px`: Collapsible `2×2` nav drawer, stacked `"Find your path"`, `2`-col `"Innovations"` (lead card spans `1 / -1`), `2`-col footer.
  - `320px`–`768px` (and `1280px` at `200%`–`400%` browser zoom): Single-column (`1fr`) grids, `16:10` relative hero media stacked cleanly above full-width split card, full-width stacked pill buttons where needed, and `>= 44×44px` touch targets.

---

## 4. Core Component Primitives (Phase 1–2 Scope)

| Primitive | Phase | Responsibility & Accessibility Contract |
| :--- | :--- | :--- |
| **`SkipLink`** | Phase 2 | First focusable element jumping to `<main id="main-content">`. |
| **`UtilityNav` & `MainHeader`** | Phase 2 | Global IEEE links + live-text working identity (`IEEE UR-CST Student Branch`) + 4-category nav + `aria-expanded` Search & Menu drawers (`Escape` closes & restores trigger focus). |
| **`HeroSplitBanner`** | Phase 3 | Static-by-default full-bleed `<img fetchpriority="high">` + `#131157`/`#FFFFFF` split overlay + `45°` chamfer. |
| **`CyanDivider`** | Phase 1 | `aria-hidden="true"` decorative `1px` `#2AB5E8` vertical, `45°`-angled SVG, and horizontal rules. |
| **`Button` / `PillLink`** | Phase 1 | `pill-outline`, `pill-inverse`, and `chevron-cta` variants supporting `<button>`, `<Link>`, and external `<a rel="noopener noreferrer">`. |
| **`OverlayFeatureCard`** | Phase 1 | Flex-column photo card with `rgba(29,77,143,0.92)` bottom panel, `#FAE043` kicker, and stretched-link `<h3><a>`. |
| **`EditorialCreamCard`** | Phase 1 | `16:9` `<img>` + `#FEEECC` body (`lead` and `standard` variants) with content-driven height. |
| **`PathSelectorPanel`** | Phase 3 | Keyboard-navigable (`ArrowUp`/`Down`/`Home`/`End`) WAI-ARIA `tablist` + `#131157` `tabpanel`. |
| **`OfficerCard`** | Phase 1 | `4:4.4` portrait frame rendering verified `<img>` or neutral SVG silhouette placeholder (`Official Portrait Pending`). |
| **`AsyncState`** | Phase 1 | Separate `unconfigured`, `loading` (`aria-busy`), `empty`, and `error` (`role="alert"`) presentations. |
| **`GlobalFooter`** | Phase 2 | `#FFFFFF` 4-category sitemap under `#2AB5E8` rule, provisional contact/identity disclosures, and official IEEE policy links. |

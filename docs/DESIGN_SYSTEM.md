# IEEE Univ-Rwanda Student Branch — Master Design System Specification (`Phase 1 Implemented`)

**Status:** **IMPLEMENTED IN PHASE 1** (`src/styles/`, `src/types/`, `src/components/ui/`, and dev-only `src/dev/DesignSystemReference.tsx`)
**Authoritative Specimen Baseline:** [`specimen/index.html`](../specimen/index.html) & [`specimen/specimen.css`](../specimen/specimen.css) at commit `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (tag: `visual-specimen-v1.0`; [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md))
**Color Mode:** Light Institutional Mode Only (no dark mode).
**Dev-Only Component Reference:** Run `nvm use && npm run dev` and open `http://localhost:5173/?dev=design-system` (statically tree-shaken from production `dist/` via `import.meta.env.DEV`).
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
3. **Focus (`:focus-visible`):** Unobscured `2px solid #00629B` (`3px` offset) on light surfaces; `2px solid #63D2FA` (`3px` offset) inside the nearest navy or overlay surface (`#131157` navy, `#181C24` utility bar, hero controls). Never set `outline: 0` without a high-contrast `>= 3:1` replacement indicator.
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

## 4. Implemented Production Component Library (`src/components/ui/`)

All 19 production primitives are exported from [`src/components/ui/index.ts`](../src/components/ui/index.ts) and consume [`src/styles/design-system.css`](../src/styles/design-system.css):

| Component | Source File | Key Props & Variants | Accessibility & Governance Contract |
| :--- | :--- | :--- | :--- |
| **`Container`** | `src/components/ui/Container.tsx` | `size?: 'default' \| 'narrow' \| 'prose'`, `as?` | Fluid `clamp(1.25rem, 4vw, 3.5rem)` gutters up to `1320px`. |
| **`Section`** | `src/components/ui/Section.tsx` | `surface?: 'white' \| 'muted' \| 'navy'`, `spacing?`, `chamfer?`, `chamferBackdrop?`, `topDivider?` | Zero `100vh` height locks (`IR-08`); Nearest surface sets focus. Section backgrounds are clipped separately from content and the overlap divider. |
| **`SectionHeading`** | `src/components/ui/SectionHeading.tsx` | `title`, `subtitle?`, `kicker?`, `level?: 'h1'\|'h2'\|'h3'`, `align?: 'centered'\|'split'`, `action?`, `inverse?` | Semantic heading hierarchy with optional right-aligned pill CTA slot. |
| **`ArchitecturalDivider`** | `src/components/ui/ArchitecturalDivider.tsx` | `variant?: 'vertical' \| 'vertical-overlap' \| 'angled-left' \| 'horizontal'` | `aria-hidden="true"` decorative `1px` `#2AB5E8` cyan hairlines & `45°` SVG rule. |
| **`Button`** | `src/components/ui/Button.tsx` | `variant?: 'pill-outline' \| 'pill-solid' \| 'pill-inverse'`, `size?`, `href?`, `external?` | 44px default, 38px compact; defaults to `type="button"`; external links add `noopener noreferrer` + `.sr-only` new-tab hint. |
| **`IconButton`** | `src/components/ui/IconButton.tsx` | `ariaLabel` (required), `tone?: 'default' \| 'inverse' \| 'overlay'`, `expanded?`, `pressed?`, `controlsId?` | Enforces `44×44px` minimum touch size and explicit accessible name + state attributes. |
| **`TextLink`** | `src/components/ui/TextLink.tsx` | `href`, `variant?: 'chevron' \| 'chevron-secondary' \| 'chevron-inverse' \| 'inline'`, `external?` | Bold `›` IEEE chevron CTA or underlined inline link with external tab announcement. |
| **`EditorialCard`** | `src/components/ui/EditorialCard.tsx` | `category`, `title`, `href?`, `excerpt?`, `meta?`, `image`, `featured?`, `headingLevel?` | `#FEEECC` warm cream card (`18.32:1` ink contrast), `16:9` `ImageFrame`, stretched heading link, content-driven height. |
| **`FeatureCard`** | `src/components/ui/FeatureCard.tsx` | `category`, `title`, `href?`, `meta?`, `image`, `headingLevel?` | Full-bleed photo with `rgba(29,77,143,0.92)` panel, `#FAE043` kicker (about `5.15:1` over a white image), with overlay focus context. |
| **`ContentPanel`** | `src/components/ui/ContentPanel.tsx` | `variant?: 'navy' \| 'muted' \| 'bordered' \| 'hero-split'`, `topSlot?` | Supports both `#131157` navy blocks and the two-tier `#131157` + `#FFFFFF` hero split panel. |
| **`ImageFrame`** | `src/components/ui/ImageFrame.tsx` | `src`, `alt`, `width`, `height`, `ratio?`, `focalPoint?`, `priority?`, `flush?`, `caption?` | Explicit dimensions prevent CLS; defaults to `loading="lazy"` + `decoding="async"`, or `fetchPriority="high"` when `priority`. |
| **`CategoryLabel`** | `src/components/ui/CategoryLabel.tsx` | `tone?: 'auto' \| 'black' \| 'gold' \| 'blue' \| 'navy'` | `12px` bold uppercase tracked (`0.1em`) institutional kicker. |
| **`Breadcrumb`** | `src/components/ui/Breadcrumb.tsx` | `items: readonly BreadcrumbItem[]`, `inverse?` | `<nav aria-label="Breadcrumb"><ol>` with `aria-current="page"` on final item. |
| **`AudienceTabs`** | `src/components/ui/AudienceTabs.tsx` | `prompt?`, `items: readonly AudienceTabItem[]`, `defaultActiveId?` | WAI-ARIA `tablist`/`tabpanel`, roving `tabIndex`, `ArrowUp`/`Down`/`Home`/`End` keyboard nav, `45°` cyan connector. |
| **`SkipLink`** | `src/components/ui/SkipLink.tsx` | `targetId?` (`'main-content'`), `label?` | Off-screen until `:focus-visible`, `z-index: 200`. |
| **`ProfilePlaceholder`** | `src/components/ui/ProfilePlaceholder.tsx` | `role`, `name?`, `affiliation?`, `statusNote?`, `verifiedPortrait?`, `placeholderLabel?` | Enforces `IR-03`: renders neutral SVG silhouette placeholder unless a verified portrait with consent is supplied; never invents names. |
| **`LoadingState`** | `src/components/ui/LoadingState.tsx` | `variant?: 'cards' \| 'panel' \| 'inline'`, `count?`, `label?` | `role="status"` + `aria-live="polite"`; finite pulse suppressed under `prefers-reduced-motion: reduce`. |
| **`EmptyState`** | `src/components/ui/EmptyState.tsx` | `title`, `description`, `icon?`, `action?` | `role="status"` empty collection display (`IR-05`). |
| **`ErrorState`** | `src/components/ui/ErrorState.tsx` | `title?`, `message`, `retryLabel?`, `onRetry?`, `secondaryAction?` | `role="alert"` with `#991B1B` on `#FEF2F2` (`7.52:1` AAA contrast) and optional retry action. |

### Remediation contracts

Use the nearest `data-surface` boundary, or the default white context inside `.ds-root`. Avoid fixed inverse tones on light surfaces. Only default section spacing adapts at 768px. Use unique AudienceTabs item IDs and include a focusable fragment target for SkipLink. Disabled link buttons have no destination. Portraits require a consent marker supplied by the verified content source. The current legacy bundle does not import the design system stylesheet. Import it at the first production shell that consumes the primitives. See [verification and handoff](PHASE_1_REMEDIATION.md).

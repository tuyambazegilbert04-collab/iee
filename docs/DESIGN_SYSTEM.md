# IEEE UR-CST Student Branch — Master Design System Specification (`Phase 0`)

**Status:** Proposed Specification for Phase 1 Implementation  
**Scope:** Site-wide centralized design tokens (`src/styles/tokens.css`) and reusable UI primitives (`src/components/ui/` & `src/components/layout/`).  
**Color Mode:** Light Institutional Mode Only (no dark mode, per Section 5).

---

## 1. Design Principles

1. **Institutional Authority over Startup Novelty:** Every page must read as an official organizational unit within IEEE Region 8 and the University of Rwanda — College of Science and Technology.
2. **Airy Editorial Contrast:** Light (`300`) `Open Sans` headings paired with crisp `1px` `#2AB5E8` cyan architectural lines, deep `#131157` indigo-navy feature panels, and generous whitespace.
3. **Restrained Geometry:** `4px` border radius on cards/panels, `9999px` pill radius on outlined CTAs, `0px` sharp structural blocks on hero split overlays, and `36px` `45°` bottom-right section chamfers. Zero glassmorphism bloat, neon glows, or oversized `24px` rounded cards.
4. **WCAG 2.2 AA Accessibility by Construction:** Every color pairing, focus ring, touch target (`>= 44×44px` on mobile), and motion transition (`prefers-reduced-motion`) is enforced at the token level.

---

## 2. Design Tokens (`src/styles/tokens.css` Blueprint)

### 2.1 Brand, Surface & Semantic Colors

```css
:root {
  /* Official IEEE Brand Blues */
  --ieee-blue: #00629b;              /* Official Master Brand Blue (PMS 3015 C) — 6.35:1 on #FFFFFF (AA Pass) */
  --ieee-blue-hover: #004f7c;        /* Hover/Active darken — 8.71:1 on #FFFFFF (AAA Pass) */
  --ieee-action-blue: #22509e;       /* Pill button border/text & links — 7.56:1 on #FFFFFF (AAA Pass) */
  --ieee-navy: #131157;              /* Deep Indigo-Navy panels & hero box — 16.4:1 on #FFFFFF (AAA Pass) */
  --ieee-navy-elevated: #1b196b;     /* Subtle interactive hover inside navy surfaces */
  --ieee-overlay-blue: rgba(29, 77, 143, 0.90); /* "Happening" card overlay panel */
  --ieee-cyan: #2ab5e8;              /* Decorative 1px dividers & angled lines (non-text graphical accent; 3.1:1 on dark utility bar) */
  --ieee-cyan-on-dark: #5fd0f8;      /* Accessible cyan text highlight on #1E2229 dark utility bar (9.4:1) */
  --ieee-gold: #fae043;              /* Uppercase category kickers on #1D4D8F / #131157 dark surfaces (10.2:1) */

  /* Neutral Surfaces */
  --surface-white: #ffffff;
  --surface-muted: #f4f4f5;          /* Alternating light-gray sections & sticky utility bar */
  --surface-cream: #feeecc;          /* "Latest Innovations" editorial card body */
  --surface-cream-hover: #fde4b2;
  --surface-utility-dark: rgba(24, 28, 36, 0.88);
  --surface-header-gradient: linear-gradient(
    180deg,
    rgba(12, 18, 28, 0.84) 0%,
    rgba(12, 18, 28, 0.45) 68%,
    rgba(12, 18, 28, 0) 100%
  );

  /* Text Colors */
  --text-display: #000000;           /* 21:1 on #FFFFFF */
  --text-primary: #222222;           /* 15.9:1 on #FFFFFF */
  --text-secondary: #4a4f57;         /* 8.2:1 on #FFFFFF */
  --text-muted: #5c626b;             /* 6.1:1 on #FFFFFF */
  --text-inverse: #ffffff;
  --text-inverse-muted: #dbe4f0;

  /* Borders & Dividers */
  --border-subtle: #e5e7eb;
  --border-default: #d1d5db;
  --border-strong: #9ca3af;
  --border-cyan: #2ab5e8;

  /* Semantic Status Colors (WCAG AA compliant) */
  --status-success-bg: #ecfdf5;
  --status-success-text: #065f46;
  --status-success-border: #6ee7b7;
  --status-warning-bg: #fffbeb;
  --status-warning-text: #92400e;
  --status-warning-border: #fcd34d;
  --status-error-bg: #fef2f2;
  --status-error-text: #991b1b;
  --status-error-border: #fca5a5;
  --status-info-bg: #eff6ff;
  --status-info-text: #1e40af;
  --status-info-border: #93c5fd;
}
```

### 2.2 Typography Tokens

```css
:root {
  --font-sans: 'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  /* Weights */
  --weight-light: 300;
  --weight-regular: 400;
  --weight-semibold: 600;
  --weight-bold: 700;

  /* Fluid Type Scale */
  --text-hero: clamp(2.125rem, 3.4vw, 3.25rem);    /* 34px -> 52px */
  --text-h1: clamp(2rem, 3.2vw, 3rem);             /* 32px -> 48px */
  --text-h2: clamp(1.75rem, 2.8vw, 2.625rem);      /* 28px -> 42px */
  --text-h3: clamp(1.25rem, 1.8vw, 1.5rem);        /* 20px -> 24px */
  --text-h4: 1.125rem;                             /* 18px */
  --text-lead: clamp(1rem, 1.2vw, 1.125rem);       /* 16px -> 18px */
  --text-body: 1rem;                               /* 16px */
  --text-sm: 0.875rem;                             /* 14px */
  --text-xs: 0.75rem;                              /* 12px */

  /* Line Heights */
  --leading-tight: 1.2;
  --leading-snug: 1.35;
  --leading-normal: 1.6;
  --leading-relaxed: 1.7;

  /* Letter Spacing */
  --tracking-display: -0.01em;
  --tracking-normal: 0;
  --tracking-button: 0.08em;
  --tracking-kicker: 0.11em;
}
```

### 2.3 Spacing, Containers, Radii, Elevation, Motion & Z-Index

```css
:root {
  /* 4px Base Spacing Scale */
  --space-1: 0.25rem;   /* 4px */
  --space-2: 0.5rem;    /* 8px */
  --space-3: 0.75rem;   /* 12px */
  --space-4: 1rem;      /* 16px */
  --space-5: 1.25rem;   /* 20px */
  --space-6: 1.5rem;    /* 24px */
  --space-8: 2rem;      /* 32px */
  --space-10: 2.5rem;   /* 40px */
  --space-12: 3rem;     /* 48px */
  --space-16: 4rem;     /* 64px */
  --space-20: 5rem;     /* 80px */
  --space-24: 6rem;     /* 96px */

  /* Containers & Layout */
  --container-max: 82.5rem;                        /* 1320px */
  --container-narrow: 45rem;                       /* 720px editorial prose */
  --container-gutter: clamp(1.25rem, 4vw, 3.5rem); /* 20px -> 56px */
  --utility-bar-height: 2.5rem;                    /* 40px */
  --header-height: 5.25rem;                        /* 84px desktop */
  --header-height-mobile: 4.25rem;                 /* 68px mobile */
  --chamfer-size: 2.25rem;                         /* 36px 45-degree corner cut */

  /* Border Radii */
  --radius-none: 0px;
  --radius-sm: 4px;     /* Standard IEEE card, panel, input, social icon */
  --radius-md: 6px;
  --radius-pill: 9999px;/* Standard IEEE outlined pill CTA */

  /* Elevation (Restrained Institutional Shadows) */
  --shadow-header: 0 2px 10px rgba(0, 0, 0, 0.06);
  --shadow-card-hover: 0 8px 24px rgba(19, 17, 87, 0.10);
  --shadow-drawer: 0 16px 40px rgba(12, 18, 28, 0.18);
  --shadow-modal: 0 24px 64px rgba(12, 18, 28, 0.28);

  /* Focus Ring (WCAG 2.2 AA Focus Appearance) */
  --focus-ring: 2px solid var(--ieee-blue);
  --focus-ring-inverse: 2px solid var(--ieee-cyan-on-dark);
  --focus-offset: 2px;

  /* Image Aspect Ratios */
  --ratio-hero: 16 / 9;
  --ratio-card-wide: 16 / 10;
  --ratio-card-standard: 4 / 3;
  --ratio-portrait: 4 / 4.6;

  /* Motion */
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --duration-fast: 150ms;
  --duration-normal: 250ms;
  --duration-slow: 450ms;

  /* Z-Index Scale */
  --z-base: 1;
  --z-section-divider: 5;
  --z-sticky-subnav: 20;
  --z-header: 40;
  --z-search-overlay: 45;
  --z-nav-drawer: 50;
  --z-lightbox: 60;
  --z-skip-link: 100;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### 2.4 Standardized Responsive Breakpoints

All layouts and components must be verified across the 7 required viewport widths:
- **Small Mobile (`360px`)** & **Standard Mobile (`390px`)**: Single-column grids, collapsed utility strip (essential `IEEE.org` + `Join IEEE` links), `68px` main header, stacked Hero split card below hero photo or compact overlay, touch-friendly `>= 44px` controls, horizontal scroll or accordion for in-page sub-nav.
- **Tablet (`768px`)**: 2-column card grids, stacked `"Find your path"` accordion/tabs, compact chamfer (`24px`).
- **Small Laptop (`1024px`)**: Full 3-column `"Happening"` grid, `1.5fr 1fr 1fr` `"Latest Innovations"` grid, split `"Find your path"` layout, full utility bar.
- **Desktop (`1280px` & `1440px`)**: Full `1320px` max-width container, generous vertical rhythm (`80px`–`96px` section padding).
- **Wide Desktop (`1920px`)**: Full-bleed hero/section backgrounds with content locked cleanly to `1320px` container and centered `1px` cyan connectors aligned on the viewport's `50%` centerline.

---

## 3. Master Component Library Specification

| Component | Path | Variants & Responsibility |
| :--- | :--- | :--- |
| **`SkipLink`** | `components/layout/SkipLink.tsx` | Keyboard-first `"Skip to main content"` banner (`z-index: 100`) matching `ieee.org`. |
| **`UtilityNav`** | `components/layout/UtilityNav.tsx` | Official IEEE global links (`IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Students`, `IEEE Region 8`, `Join IEEE`) + `45°` cyan angled underline SVG; supports `overHero` and `scrolled` themes. |
| **`BrandLockup`** | `components/ui/BrandLockup.tsx` | Approved IEEE UR-CST Student Branch identity lockup in crisp `#FFFFFF` (over hero) and `#00629B` (on light surfaces / footer) — never distorted or trapped in a white box. |
| **`MainHeader`** | `components/layout/MainHeader.tsx` | Combines `UtilityNav`, `BrandLockup`, desktop primary nav, Search toggle, Join CTA, and Hamburger mega-drawer trigger with `IntersectionObserver`/scroll state transition. |
| **`NavigationDrawer`** | `components/layout/NavigationDrawer.tsx` | Accessible IEEE-style full navigation overlay/drawer (`role="dialog"`, `aria-modal="true"`, `Escape` & focus trap) organizing all public routes into institutional groups. |
| **`SearchOverlay`** | `components/layout/SearchOverlay.tsx` | Slide-down search bar under header with instant typeahead results + `/search?q=` submission. |
| **`HeroBanner`** | `components/sections/HeroBanner.tsx` | Supports `home` (full-bleed carousel, pause/play `\|\|` button, two-tier `#131157` + `#FFFFFF` split overlay card, `45°` bottom-right chamfer) and `page` (compact interior page hero with breadcrumbs). |
| **`CyanDivider`** | `components/ui/CyanDivider.tsx` | Renders `vertical` (centered `1px` `#2AB5E8` connector), `angled-left` (`45°` downward-left tail for interactive tabs), and `full-horizontal` (footer top rule). |
| **`SectionHeading`** | `components/ui/SectionHeading.tsx` | Supports `centered` (with optional top `CyanDivider` + subtitle) and `split` (left `300` Light `H2` + right `Button` pill CTA, as in *"Latest Innovations"*). |
| **`Button`** | `components/ui/Button.tsx` | Variants: `pill-outline` (default IEEE `#22509E` pill), `pill-solid` (`#00629B` filled pill), `pill-inverse` (white pill on `#131157` navy), and `chevron-link` (`> Action` bold inline CTA). Supports both `<button>` and `<Link>`/`<a>`. |
| **`OverlayFeatureCard`** | `components/ui/OverlayFeatureCard.tsx` | *"Happening Across..."* card (`4px` radius, full/top photo, `#1D4D8F` translucent bottom panel, `#FAE043` uppercase kicker, white title). |
| **`EditorialCreamCard`** | `components/ui/EditorialCreamCard.tsx` | *"Latest Innovations"* card (`4px` radius, `16:10` image, `#FEEECC` cream body, black bold uppercase category, regular title, formatted date; supports `featured` lead sizing). |
| **`EventCard`** | `components/ui/EventCard.tsx` | Structured event card with date badge, `UR-CST SB` vs `IEEE Global / R8` scope pill, category, venue, time, status (`Upcoming` / `Registration Open` / `Past`), and `/events/:slug` link. |
| **`NewsCard`** | `components/ui/NewsCard.tsx` | Branch news/announcement card adapting `EditorialCreamCard` / `OverlayFeatureCard` with excerpt and `/news/:slug` link. |
| **`ProjectCard`** | `components/ui/ProjectCard.tsx` | Student engineering/research card displaying domain tag, title, summary, technical stack/society affiliation, and `/projects/:slug` link. |
| **`PathSelectorPanel`** | `components/sections/PathSelectorPanel.tsx` | Accessible WAI-ARIA `tablist` + `tabpanel` reproduction of *"Find your path at IEEE"* (`45°` cyan connector + `#131157` right navy card; converts to clean accordion/tabs on `<768px`). |
| **`LeadershipCard`** | `components/ui/LeadershipCard.tsx` | Institutional officer card (`4:4.6` portrait ratio, verified name or formal *"Position Active — Verification Pending"* fallback, role badge, department/unit, optional professional contact, dignified monogram fallback when photo is pending). |
| **`Breadcrumbs`** | `components/ui/Breadcrumbs.tsx` | `aria-label="Breadcrumb"` trail (`Home > Section > Detail`) for all interior and `:slug` pages. |
| **`GalleryGrid` & `Lightbox`** | `components/sections/GalleryGrid.tsx` | Category-filterable responsive photo grid (`All`, `TechX Rwanda`, `Industrial Visits`, `Workshops & ComSoc`, `Campus`) with keyboard-accessible modal preview, caption, and `Escape`/arrow navigation. |
| **`AsyncState` (`Loading` / `Empty` / `Error`)** | `components/ui/AsyncState.tsx` | Skeleton shimmer cards (`LoadingState`), institutional empty message with CTA (`EmptyState`), and non-alarming retry/fallback banner (`ErrorState`). |
| **`GlobalFooter`** | `components/layout/GlobalFooter.tsx` | Full-width `#2AB5E8` cyan top border, `#FFFFFF` 3-group institutional sitemap, `#00629B` Student Branch lockup, verified contact (`ieeeursb@ur.ac.rw`), external IEEE links, legal links (`/privacy`, `/terms`, IEEE Accessibility & Nondiscrimination), and clear UR-CST Student Branch identification. |

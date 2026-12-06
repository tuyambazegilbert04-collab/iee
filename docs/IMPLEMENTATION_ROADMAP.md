# IEEE UR-CST Student Branch — Implementation Roadmap (`Phase 0`)

**Status:** Phase 0 Complete — Awaiting Stakeholder Review Before Phase 1 Code Modifications

---

## 1. Phased Execution Plan

### Phase 0 — Existing Project Audit & Official IEEE Design Analysis (`COMPLETED`)
- **Scope:** Full workspace inspection, asset audit, runtime/linter/build verification, IEEE visual token extraction across 11 reference screenshots and brand standards, and baseline engineering documentation in `docs/`.
- **Deliverables:** `PROJECT_AUDIT.md`, `IEEE_REFERENCE_ANALYSIS.md`, `DESIGN_SYSTEM.md`, `WEBSITE_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `CONTENT_INVENTORY.md`, `DECISION_LOG.md`, `PROGRESS.md`, `QA_REPORT.md`.
- **Exit Gate:** Architecture, design tokens, and content risks reviewed by user/engineering reviewer.

### Phase 1 — Toolchain Hygiene, Master Design System & Core UI Primitives (`RECOMMENDED NEXT MILESTONE`)
- **Scope:**
  1. Add `.nvmrc` (`22`), `.gitignore`, `.env.example`, and `.oxlintrc.json` (fixing the `20,252`-warning `node_modules` lint scan), and optionally initialize Git (`git init`) if approved.
  2. Configure non-blocking `Open Sans` (`300`, `300i`, `400`, `400i`, `600`, `700`) font loading and institutional favicon/metadata in `index.html`.
  3. Implement `src/styles/tokens.css`, `src/styles/base.css`, and `src/styles/layout.css` (colors, fluid typography, spacing, `1320px` containers, `45°` section chamfers, focus rings, `prefers-reduced-motion`).
  4. Build core reusable UI primitives (`BrandLockup`, `Button`, `CyanDivider`, `SectionHeading`, `OverlayFeatureCard`, `EditorialCreamCard`, `EventCard`, `NewsCard`, `ProjectCard`, `LeadershipCard`, `Breadcrumbs`, `LightboxModal`, `AsyncState`) and shared TypeScript domain models (`src/types/domain.ts`).
- **Verification Gate:** `tsc -b`, `oxlint src`, and `vite build` pass with zero errors.

### Phase 2 — Application Architecture, Routing, Shared Header, Search & Footer
- **Scope:**
  1. Install `react-router-dom` and configure SPA routing with `React.lazy()` code splitting, `ScrollToTop`, and `useLegacyHashRedirect` (`#about` → `/about`, `#contact` → `/contact`, etc., eliminating `BUG-01` and `BUG-02`).
  2. Implement `SkipLink`, `UtilityNav` (with `45°` cyan accent underline and verified IEEE global URLs), `MainHeader` (transparent over hero → solid `#FFFFFF` sticky state on scroll), `NavigationDrawer` (`☰` accessible drawer), `SearchOverlay`, and `GlobalFooter` (with vertical + full-width `#2AB5E8` cyan divider, `#FFFFFF` institutional sitemap, and legal links).
- **Verification Gate:** Full keyboard navigation, focus-trap testing on drawer/search, sticky scroll state verification, and clean builds.

### Phase 3 — Master Homepage Redesign (`/`)
- **Scope:**
  1. Implement all 12 homepage sections matching the official IEEE visual language:
     - Global Utility Nav + Main Header
     - Immersive Hero (`#131157` + `#FFFFFF` split overlay box, `||` pause/play toggle, slide controls, `45°` chamfer, verified UR-CST photos)
     - *"Happening Across Our Student Branch"* (`#F4F4F5` gray section, `OverlayFeatureCard` 3-column grid, `45°` chamfer)
     - *"Find Your Path at IEEE"* (`PathSelectorPanel` with 6 interactive tabs, `45°` cyan connector, `#131157` navy panel)
     - *"Latest Innovations"* (`1.5fr 1fr 1fr` asymmetrical `#FEEECC` cream editorial grid + `EXPLORE MORE` pill CTA)
     - Technical Communities & Ecosystem
     - Membership & Student Opportunities
     - Leadership & Executive Committee (with stock robot graphics excluded)
     - Community Gallery Preview + Lightbox
     - Institutional Navy CTA Banner + Global Footer
- **Verification Gate:** Responsive layout verification across `360px`–`1920px` and strict comparison against all 11 IEEE screenshots.

### Phase 4 — Interior Public Pages & Responsive Layouts
- **Scope:**
  1. Implement all remaining 18 public routes (`/about`, `/leadership`, `/membership`, `/events`, `/events/:slug`, `/news`, `/news/:slug`, `/projects`, `/projects/:slug`, `/communities`, `/opportunities`, `/resources`, `/gallery`, `/partners`, `/contact`, `/search`, `/privacy`, `/terms`, plus `404` route).
  2. Centralize all verified content in `src/data/` with zero duplicated hardcoded strings and zero exposed developer templates (`BUG-08` eliminated).
- **Verification Gate:** Every route renders meaningful, verified UR-CST / IEEE institutional content across mobile, tablet, and desktop widths with zero horizontal overflow.

### Phase 5 — Supabase Backend & Data Integration
- **Scope:**
  1. Connect `eventsService.ts` (`public.events`), `newsService.ts` (`public.updates`), and `contactService.ts` (`public.contact_messages`) with full TypeScript types, input validation, honeypot spam protection, loading skeletons, empty states, and graceful fallback to verified branch data when `VITE_SUPABASE_*` env vars are absent.
  2. Prepare optional non-destructive SQL migration (`supabase/migrations/`) if approved by stakeholder.
- **Verification Gate:** Verified form submission & fallback handling, RLS policy review, zero credential exposure.

### Phase 6 — Accessibility (WCAG 2.2 AA), SEO & Performance Optimization
- **Scope:**
  1. Semantic heading hierarchy audit (single `<h1>` per route, natural DOM order — eliminating `BUG-03`).
  2. Per-route metadata (`title`, `description`, Open Graph, canonical URLs), JSON-LD `Organization` / `Event` structured data, `public/robots.txt`, and `public/sitemap.xml`.
  3. Image optimization: replace `881 KB` header/favicon `logo.PNG` usage with lightweight crisp vector/optimized lockup, add `width`/`height`, `loading="lazy"`, and `decoding="async"` across gallery and card assets.
- **Verification Gate:** Automated & manual WCAG 2.2 AA checklist verification and bundle/asset size audit.

### Phase 7 — Browser Testing, Visual Comparison & Final Quality Assurance
- **Scope:**
  1. Multi-viewport testing at `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px`.
  2. End-to-end route, search, filter, lightbox, carousel pause, and contact form verification.
  3. Finalize `docs/QA_REPORT.md`, `docs/PROGRESS.md`, and `docs/DECISION_LOG.md` with actual measured build, bundle, and audit metrics.

---

## 2. Recommended First Implementation Milestone

**Milestone M1 (Phase 1 + Phase 2 Foundation):**
1. Fix developer toolchain friction (`.nvmrc` for Node 22, `.gitignore`, `.oxlintrc.json`, `.env.example`).
2. Establish `src/styles/tokens.css` + IEEE `Open Sans` typography + core design-system components (`Button`, `CyanDivider`, `SectionHeading`, `BrandLockup`, `OverlayFeatureCard`, `EditorialCreamCard`).
3. Stand up `react-router-dom` with the two-state `UtilityNav` + `MainHeader` + `NavigationDrawer` + `GlobalFooter` shell so the broken hash-routing (`BUG-01`, `BUG-02`, `BUG-03`) is permanently retired before building page interiors.

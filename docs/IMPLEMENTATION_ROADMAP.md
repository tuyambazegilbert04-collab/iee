# IEEE UR-CST Student Branch — Implementation Roadmap (`Phase 0 Remediated`)

**Current Disposition:** Phase 0 approved ([`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md), [`docs/PHASE_0_FINAL_REVIEW.md`](PHASE_0_FINAL_REVIEW.md)). **Phase 1 implemented on `feat/ieee-redesign` and submitted for independent GPT review** before starting Phase 2.

---

## 1. Gate Structure & Phase Boundaries

Per `docs/INDEPENDENT_REVIEW.md` (§ *Correction order and Phase 1 gate*), engineering work is strictly gated so foundational repository, governance, and visual-specimen approvals precede production code changes, and accessible behavior is built into components from inception rather than deferred to late QA.

---

## 2. Controlled Implementation Phases

### Phase 0 — Audit, Remediation, Toolchain Baseline & Visual Specimen (`APPROVED`)
- **Completed in `feat/ieee-redesign`:**
  1. Preserved baseline snapshot committed on `main` (`ac0e171`) with `.gitignore` and secret scan (`0` findings).
  2. Reproducible Node `22.23.2` toolchain (`.nvmrc`, `.npmrc`, `package.json` `engines` & `packageManager`, `.oxlintrc.json` scoped linting, `.env.example`, `README.md`, `AGENTS.md`).
  3. Isolated master visual design specimen (`specimen/index.html`, `specimen/specimen.css`, `docs/VISUAL_SPECIMEN.md`).
  4. Reconciled engineering & governance documentation (`PHASE_0_REMEDIATION.md`, `CONTENT_GOVERNANCE.md`, simplified 4-category IA in `WEBSITE_ARCHITECTURE.md`, evidence-tagged `IEEE_REFERENCE_ANALYSIS.md`, `DESIGN_SYSTEM.md`, `PROJECT_AUDIT.md`, `CONTENT_INVENTORY.md`, `DECISION_LOG.md`, `PROGRESS.md`, `QA_REPORT.md`).
- **Exit Gate (met):**
  - Independent GPT review confirms `IR-07`, `IR-09`, `IR-10`, and `IR-13` are satisfied.
  - Gilbert approved all ten visual specimen categories. Phase 1 may use the working text identity and four-category architecture. Formal identity and co-branding permissions remain publication requirements.

### Phase 1 — Master Design System Tokens & Accessible UI Primitives (`COMPLETED — SUBMITTED FOR REVIEW`)
- **Strict Boundary (Separated from Phase 2 Routing Migration per Review):**
  - Phase 1 builds **only** centralized CSS tokens (`src/styles/tokens.css`, `base.css`, `layout.css`), shared TypeScript domain/governance contracts (`src/types/`), and isolated, accessible UI primitives (`Button`, `CyanDivider`, `SectionHeading`, `OverlayCard`, `CreamCard`, `OfficerCard` with neutral placeholder, `Breadcrumbs`, `AsyncState`).
  - **Accessibility at Inception (`IR-06`, `IR-08`):** Every Phase 1 primitive must ship with `:focus-visible` contrast `>=3:1`, `prefers-reduced-motion` compliance, semantic HTML, ARIA state attributes, content-driven heights (zero `100vh` or absolute-pinned CTA traps), and verified sRGB contrast ratios.
- **Exit Gate:** `npm run verify` passes; primitives match approved `specimen/` tokens; GPT/Gilbert review before replacing `App.tsx` shell.

### Phase 2 — Shared Institutional Shell, Semantic Routing & Host Rewrites
- **Scope:**
  1. Install `react-router-dom` (upon architecture approval) and replace broken CSS hash-hiding (`IR-01`) with semantic `<Link>` routes, single `<h1>` per view, matching DOM and visual order, route `<title>` and focus management, legacy `#hash` redirects (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`), and `NotFoundPage` (`404`).
  2. Build `SkipLink`, `UtilityNav`, `MainHeader` (live-text working identity until official brand lockup is supplied — eliminating `881.81 kB` `logo.PNG` header/favicon bloat per `IR-03` & `IR-11`), `NavigationDrawer` (4-category IA with `aria-expanded` & `Escape`), `SearchDrawer`, and `GlobalFooter`.
  3. Add static host SPA rewrite config (`_redirects` / `vercel.json`).
- **Exit Gate:** `npm run verify` passes; keyboard traversal, focus restoration, legacy hashes, and deep-link rewrites verified.

### Phase 3 — Master Homepage Redesign (`/`)
- **Scope:**
  1. Implement the approved homepage composition using Phase 1–2 components and verified UR-CST branch imagery/copy:
     - Static-first (or pause-controlled) Hero with `#131157` + `#FFFFFF` split card & `45°` chamfer (`fetchpriority="high"` on first hero photo).
     - *"Happening Across Our Student Branch"* (`#F4F4F5` surface, 3-column blue overlay cards, accurate temporal labels).
     - *"Find Your Path at IEEE UR-CST"* (`5fr : 7fr` WAI-ARIA `tablist` + `#131157` panel + `45°` cyan connector).
     - *"Technical Focus & Branch Highlights"* (`1.5fr : 1fr : 1fr` asymmetric `#FEEECC` cream cards + outlined pill CTA).
     - Executive Committee preview (verified portraits + neutral placeholders; zero robots/watermarks).
     - Membership pathway callout (`ieee.org/membership/join` external handoff) + Navy institutional CTA banner.
- **Exit Gate:** Desktop, tablet, mobile (`320px`–`1920px`), and `200%` zoom reflow verification.

### Phase 4 — Core Launch Interior Pages (`4-Category IA`)
- **Scope:**
  1. Implement the core 4-category routes (`/about`, `/leadership`, `/communities`, `/events`, `/news`, `/gallery`, `/projects`, `/research`, `/opportunities`, `/membership`, `/resources`, `/contact`, `/search`, `/privacy`, `/terms`).
  2. Enforce `docs/CONTENT_GOVERNANCE.md`: remove public `.event-template`, archive past April/May 2026 events or omit unconfirmed entries, apply 4-tier technical community labels, and activate `:slug` detail routes **only** where verified full records exist.
  3. Use safe confirmed email/campus contact presentation on `/contact` until Phase 5 server controls are verified.

### Phase 5 — Staging Backend, Publication Lifecycle & Contact Hardening (`IR-04`, `IR-05`)
- **Scope:**
  1. Author non-destructive additive Supabase migrations (`publication_status` enum, backfilled non-null `UNIQUE` `slug`, RLS `publication_status = 'published'`, input length/format `CHECK` constraints) and rate-limited Edge Function gateway for `contact_messages` (`REVOKE` direct `anon` table access).
  2. Implement 4-state frontend data services (`unconfigured` | `loading` | `populated/empty` | `error`) so empty published tables never resurrect archived static fixtures.
- **Exit Gate:** Staging tests verify valid inquiries succeed, malformed/oversized/rate-limited writes are rejected server-side, `anon` cannot read messages or drafts, and Gilbert authorizes deployment.

### Phase 6 — Technical SEO, Metadata & Asset Delivery Polish (`IR-11`, `IR-12`)
- **Scope:** Per-route Open Graph/canonical metadata, JSON-LD `Organization` schema (using only verified institutional facts), `robots.txt`, `sitemap.xml`, responsive image `srcset`/compression where approved, and manual fresh-session confirmation of external `ieee.org` membership destinations.

### Phase 7 — Interactive Browser QA, Performance Measurement & Final Sign-Off
- **Scope:** Execute full interactive browser protocol (`README.md` §5 & `QA_REPORT.md`) across desktop/mobile viewports, `200%` zoom, `320px` reflow, keyboard/screen-reader checks, and cold-cache Lighthouse / Core Web Vitals runs; submit final `QA_REPORT.md` for GPT review and Gilbert sign-off.

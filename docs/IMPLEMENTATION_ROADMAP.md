# IEEE Univ-Rwanda Student Branch — Implementation Roadmap (`Phase 0 Remediated`)

**Current Disposition (2026-12-07):** Phases 0–4 are closed for development progression. Gilbert closed Phase 4 at published revision `c7a60eb` and deliberately waived the additional comprehensive Carbon review; no separate Phase 4 visual acceptance poll is claimed. Existing verification evidence is consolidated in [PHASE_4_IMPLEMENTATION.md](PHASE_4_IMPLEMENTATION.md) and [QA_REPORT.md](QA_REPORT.md). Outstanding visual, content, portrait-consent, accessibility and production-release requirements remain open. Phase 5 architecture/specification development is authorized; backend implementation, live operations and deployment are not.

**Original disposition:** Phases 0, 1, and 2 approved (`832a501`; [`docs/PHASE_2_FINAL_REVIEW.md`](PHASE_2_FINAL_REVIEW.md)). Phase 3 production homepage (`/`) is implemented under Gilbert's authorization and submitted for independent GPT review and Copilot browser verification ([`docs/PHASE_3_IMPLEMENTATION.md`](PHASE_3_IMPLEMENTATION.md)). Native 200% zoom, real screen-reader testing, and production rewrite verification remain release gates.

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

### Phase 1 — Master Design System Tokens & Accessible UI Primitives (`APPROVED`)
- **Strict Boundary (Separated from Phase 2 Routing Migration per Review):**
  - Phase 1 builds **only** centralized CSS tokens (`src/styles/tokens.css`, `base.css`, `layout.css`), shared TypeScript domain/governance contracts (`src/types/`), and isolated, accessible UI primitives (`Button`, `CyanDivider`, `SectionHeading`, `OverlayCard`, `CreamCard`, `OfficerCard` with neutral placeholder, `Breadcrumbs`, `AsyncState`).
  - **Accessibility at Inception (`IR-06`, `IR-08`):** Every Phase 1 primitive must ship with `:focus-visible` contrast `>=3:1`, `prefers-reduced-motion` compliance, semantic HTML, ARIA state attributes, content-driven heights (zero `100vh` or absolute-pinned CTA traps), and verified sRGB contrast ratios.
- **Exit Gate:** `npm run verify` passes; primitives match approved `specimen/` tokens; GPT/Gilbert review before replacing `App.tsx` shell.

### Phase 2 — Shared Institutional Shell, Semantic Routing & Host Rewrites (`APPROVED`)
- **Scope:**
  1. Use React Router v7 and replace broken CSS hash-hiding (`IR-01`) with semantic `<Link>` routes, single `<h1>` per view, matching DOM and visual order, route `<title>` and focus management, legacy `#hash` redirects (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`), and `NotFoundPage` (`404`).
  2. Build `SkipLink`, `UtilityNav`, `MainHeader` (live-text working identity until official brand lockup is supplied — eliminating `881.81 kB` `logo.PNG` header/favicon bloat per `IR-03` & `IR-11`), `NavigationDrawer` (4-category IA with `aria-expanded` & `Escape`), `SearchDrawer`, and `GlobalFooter`.
  3. Provide `public/_redirects` for compatible hosts and confirm the equivalent rewrite on the selected deployment platform.
- **Exit Gate:** `npm run verify` passes; keyboard traversal, focus restoration, legacy hashes, and deep-link rewrites verified.

### Phase 3 — Master Homepage Redesign (`/`) (`CLOSED — DEVELOPMENT GATE PASSED`)
- **Scope:**
  1. Implement all 10 approved homepage sections using Phase 1–2 components, `Master Visual Specimen v1.0` geometry/tokens, and verified Univ-Rwanda branch imagery/copy:
     - Static-first photographic Hero (`INDUSTRIAL VISIT1.jpg` / `TECHX1.jpg` manual switcher) with `#131157` + `#FFFFFF` split card & `45°` chamfer (`fetchPriority="high"` on first hero photo).
     - *"Happening Across Our Student Branch"* (`#F4F4F5` surface, 3-column blue overlay cards, accurate documented-activity labels).
     - *"Find Your Path at IEEE Univ-Rwanda"* (`5fr : 7fr` WAI-ARIA `tablist` + `#131157` panel + `45°` cyan connector).
     - *"Latest Innovations & Technical Focus"* (`1.5fr : 1fr : 1fr` asymmetric `#FEEECC` cream cards + outlined pill CTA).
     - *"Technical Communities & IEEE Ecosystem"* (4-tier taxonomy distinguishing Global IEEE Societies and Regional Collaborations from local charter status).
     - *"Together, We Make Progress Possible"* (Campus vs. Global IEEE Student Membership & Professional Opportunities + `ieee.org/membership/join` external handoff).
     - *"Student Branch Executive Leadership"* (6 Executive Committee roles with dignified neutral placeholders; zero robots/watermarks).
     - *"Community Gallery"* (authentic branch photography grid with explicit dimensions) + Deep Navy Institutional CTA Banner + Shared Global Footer with developer attribution.
- **Exit Gate:** Desktop, tablet, mobile (`320px`–`1920px`) reflow verification, Phase 1–3 regression suites, and independent GPT/Copilot sign-off ([`docs/PHASE_3_IMPLEMENTATION.md`](PHASE_3_IMPLEMENTATION.md)).

### Phase 4 — Core Launch Interior Pages (`4-Category IA`; CLOSED FOR DEVELOPMENT PROGRESSION)
- **Scope:**
  1. Implement the core 4-category routes (`/about`, `/leadership`, `/communities`, `/events`, `/news`, `/gallery`, `/projects`, `/research`, `/opportunities`, `/membership`, `/resources`, `/contact`, `/search`, `/privacy`, `/terms`).
  2. Enforce `docs/CONTENT_GOVERNANCE.md`: remove public `.event-template`, archive past April/May 2026 events or omit unconfirmed entries, apply 4-tier technical community labels, and activate `:slug` detail routes **only** where verified full records exist.
  3. Use safe confirmed email/campus contact presentation on `/contact` until Phase 5 server controls are verified.
  4. Add the reusable **Website Design & Development** profile to `/about`, separate from leadership. Use the shared developer configuration and preserve the compact footer credit on every public page. The card is one accessible portfolio link with a visible outlined CTA and an approved portrait or neutral GT monogram.

### Phase 5 — Staging Backend, Publication Lifecycle & Contact Hardening (`IR-04`, `IR-05`; ARCHITECTURE DEVELOPMENT AUTHORIZED)
- **Authorization boundary:** Architecture/specification work is authorized. Backend source implementation, migrations, live database operations, contact submissions and deployment require separate authorization.
- **Scope:**
  1. Author non-destructive additive Supabase migrations (`publication_status` enum, backfilled non-null `UNIQUE` `slug`, RLS `publication_status = 'published'`, input length/format `CHECK` constraints) and rate-limited Edge Function gateway for `contact_messages` (`REVOKE` direct `anon` table access).
  2. Implement 4-state frontend data services (`unconfigured` | `loading` | `populated/empty` | `error`) so empty published tables never resurrect archived static fixtures.
- **Exit Gate:** Staging tests verify valid inquiries succeed, malformed/oversized/rate-limited writes are rejected server-side, `anon` cannot read messages or drafts, and Gilbert authorizes deployment.

### Phase 6 — Technical SEO, Metadata & Asset Delivery Polish (`IR-11`, `IR-12`)
- **Scope:** Per-route Open Graph/canonical metadata, JSON-LD `Organization` schema (using only verified institutional facts), `robots.txt`, `sitemap.xml`, responsive image `srcset`/compression where approved, and manual fresh-session confirmation of external `ieee.org` membership destinations.

### Phase 7 — Interactive Browser QA, Performance Measurement & Final Sign-Off
- **Scope:** Execute full interactive browser protocol (`README.md` §5 & `QA_REPORT.md`) across desktop/mobile viewports, `200%` zoom, `320px` reflow, keyboard/screen-reader checks, and cold-cache Lighthouse / Core Web Vitals runs; submit final `QA_REPORT.md` for GPT review and Gilbert sign-off.


## Phase 3 final authorized scope amendment

Gilbert authorized restoring the three historically mapped original officer portraits without invented names and adding the reusable Website Design & Development card immediately after Leadership. Unverified/quarantined portraits remain placeholders. This brings homepage developer recognition into Phase 3; reuse on About remains Phase 4. No stack or specimen changes are authorized. Independent correction recheck remains pending.


## Phase 3 closure and Phase 4 handoff — 2026-12-07

All six remediation criteria are accepted by Gilbert at dafd17f. Final independent recheck is complete, with no material defects. This supersedes earlier pending-review gates. Phase 4 starts from the accepted homepage and existing tokens/primitives; preserve the approved specimen, centralized developer profile and footer recognition. Reuse the existing DeveloperProfileCard on About; verify institutional copy and maintain portrait quarantine, community classification and safe contact behavior. No stack changes, backend activation, push or deployment are authorized by closure.

[UNVERIFIED-ENV] Release conditions remain open: current-term officer identities and names; individual portrait consent/publication permissions and verified replacement photos; official IEEE/University of Rwanda identity, lockup and co-branding authorization; active branch mailbox monitoring; native 200% browser zoom and live screen-reader testing; live external destinations (including membership, societies and portfolio); and production hosting rewrites/deep-link behavior. Historical portraits remain explicitly historical and unverified roles retain placeholders. Development progression does not waive these requirements or authorize production release.


## Phase 4 public-page milestone record

Group A institutional pages: f4edb36. Group B activity archives/gallery: 733aa44. Group C innovation pages: f0868fa. Group D participation pages and utility-route integration: 758516c. All twelve pages reuse the approved shell, design system and authentic assets. Gilbert authorized Phase 4 closure for development progression at published revision c7a60eb and waived the additional comprehensive Carbon review. This does not constitute a visual acceptance poll or production release. Phase 5 architecture/specification development is authorized within the boundary above.

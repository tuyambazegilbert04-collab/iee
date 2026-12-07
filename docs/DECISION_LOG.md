# IEEE UR-CST Student Branch — Engineering Decision Log (`ADR`)

**Maintained By:** Gemini Carbon (Implementation) · GPT (Independent Review) · Gilbert (Decision Authority)
**Last Updated:** 2026-12-07 (`Phase 3 Production Homepage Implemented`)

---

## ADR-001: Retain React 19 + TypeScript 6 + Vite 8 + Native CSS Custom Properties (Zero Global Store)
- **Owner:** Gilbert (Approval) / Gemini Carbon (Execution)
- **Approval State:** **Endorsed in Independent Review (`IR-10`) — Pending Gilbert Phase 1 Sign-Off**
- **Evidence:** `package.json` (`react@19.3.0`, `typescript@6.0.3`, `vite@8.3.0`), `docs/INDEPENDENT_REVIEW.md` line 10 (*"Retaining React, TypeScript, Vite and native CSS is sound"*).
- **Decision:** Keep the existing core framework and styling model (`tokens.css`, `base.css`, `layout.css`, `components.css`). Use local React state for UI controls (menu, search, tabs, hero switcher, form) and plain TypeScript modules (`src/data/`) for shared navigation/records without adding Tailwind, UI kits, or Redux/Zustand.

---

## ADR-002: Simplified 4-Category Information Architecture, Content-Gated Routes & Host Rewrites
- **Owner:** Gilbert (Approval) / Gemini Carbon (Execution)
- **Approval State:** **Remediated per Brief §6 & `IR-01`/`IR-10` — Pending Gate Review**
- **Evidence:** `src/App.css:90–95` broken hash selectors; `docs/INDEPENDENT_REVIEW.md` (`IR-01`, `IR-10`).
- **Decision:**
  1. Organize initial navigation around **four top-level categories**: *About IEEE UR-CST* (`About us`, `Leadership`, `Technical communities`), *Activities* (`Events`, `News and updates`, `Gallery`), *Innovation* (`Student projects`, `Research`, `Opportunities`), and *Get involved* (`Membership`, `Resources`, `Contact us`), plus `/`, `/search`, `/privacy`, `/terms`, and a `404` fallback.
  2. Defer `/partners` and gate `:slug` detail routes (`/events/:slug`, `/news/:slug`, `/projects/:slug`) strictly on verified full-content records with unique non-null slugs—zero empty placeholder pages.
  3. Map legacy hashes (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`) via `replace` redirects in Phase 2, match DOM and visual order, manage route `<title>` and `<main>` focus, and ship static host SPA rewrite rules (`_redirects` / `vercel.json`).

---

## ADR-003: Lock `Open Sans` (`300`, `400`, `600`, `700`, `italic`) as Approved Web Typeface
- **Owner:** Gilbert Tuyambaze (Visual Specimen Approval)
- **Approval State:** **APPROVED in `Master Visual Specimen v1.0` (`2026-12-06` — [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md))**
- **Evidence:** Reference Captures 1–7; `specimen/index.html` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`); `docs/INDEPENDENT_REVIEW.md` line 44.
- **Decision:** Adopt `Open Sans` (loaded by a head stylesheet with preconnect hints) as the locked editorial and UI typeface across Phase 1–7 implementation. Do not introduce alternative font families without explicit approval from Gilbert Tuyambaze.

---

## ADR-004: Working Live-Text Identity & Official Lockup Provenance Gate
- **Owner:** Gilbert & UR-CST / IEEE Branch Leadership
- **Approval State:** **Interim Live-Text Rule Active (`IR-03`) — Official Graphic Lockup Pending**
- **Evidence:** `src/GALLERY/logo.PNG` (`861.1 KB` opaque white PNG combining UR seal + text without documented permission); [IEEE Identity Guidelines p. 26](https://enotice.vtools.ieee.org/attachments/download/26853#page=26).
- **Decision:**
  1. Use proposed working display strings: **`IEEE University of Rwanda — College of Science and Technology Student Branch`** (full) and **`IEEE UR-CST Student Branch`** (short).
  2. Never modify, redraw, or synthesize an unofficial IEEE kite logo, and do not assume `logo.PNG` is approved. Render the branch identity as clean **live HTML text** (`#FFFFFF` over dark hero, `#00629B` on white surfaces) paired with a lightweight (`<5 KB`) neutral favicon until Gilbert provides the official IEEE Student Branch master lockup and any required University of Rwanda seal permission.

---

## ADR-005: Quarantine Robot/Watermarked Portraits & Enforce Dignified Neutral Placeholders
- **Owner:** Gilbert (Officer Verification & Consents) / Gemini Carbon (Enforcement)
- **Approval State:** **Mandatory Governance Rule (`IR-03`, Brief §7)**
- **Evidence:** `src/team profile/secretary.jpeg` (robot graphic), `treasurer (2).jpeg` (Vecteezy-watermarked cyborg), `vice chairman.png` (unverified national flag portrait), missing officer names in `src/App.tsx:34–41`.
- **Decision:** Preserve all original files untouched on disk, exclude `secretary.jpeg`, `treasurer (2).jpeg`, and unverified portraits from public rendering, never invent officer names/bios, and display uniform neutral SVG silhouette placeholders (`Official Portrait Pending`) until verified portraits with consent and officer names are supplied by Gilbert.

---

## ADR-006: Publication Lifecycle (`draft`/`published`/`archived`) & Explicit 4-State Service Contract
- **Owner:** Gilbert (DB Authorization) / Gemini Carbon (Phase 5 Implementation)
- **Approval State:** **Specified in `CONTENT_GOVERNANCE.md` §3 (`IR-05`) — Pending Phase 5 Authorization**
- **Evidence:** `supabase/schema.sql:36–42` (`using (true)` exposes all rows; zero publish status; nullable slug risk).
- **Decision:** Require `publication_status` (`draft`, `published`, `archived`) and timestamp gating enforced together in PostgreSQL RLS (`using (publication_status = 'published' and published_at <= now())` so future-dated scheduled records remain private) alongside backfilled non-null unique `slug`s before Phase 5 dynamic reads/detail links go live. Separate `unconfigured` (renders dated static repo archive), `loading`, `populated/empty` (`0` published rows renders an Empty State—never resurrects stale static fixtures!), and `error` states.

---

## ADR-007: External Official IEEE Membership Handoff & Verification
- **Owner:** Gilbert / Gemini Carbon
- **Approval State:** **Accepted Mandatory Boundary (`IR-12`)**
- **Evidence:** `src/App.tsx:43` (`JOIN_LINK`); Screenshot 11 (`Create an IEEE Account`).
- **Decision:** Never collect IEEE credentials locally. Replace the legacy deep `createwebaccount` URL with canonical `https://www.ieee.org/membership/join` (`rel="noopener noreferrer"`), clearly distinguish local UR-CST Student Branch participation from global IEEE dues/membership, and verify redirect behavior manually in a fresh browser session before release.

---

## ADR-008: Server-Validated, Rate-Limited Contact Handling & Interim Email Fallback
- **Owner:** Gilbert (Mailbox & Supabase Edge Function Authorization)
- **Approval State:** **Specified in `CONTENT_GOVERNANCE.md` §4 (`IR-04`) — Pending Phase 5 Staging Verification**
- **Evidence:** `supabase/schema.sql:1–7, 32–34` (`with check (true)` allows unbounded unvalidated `anon` inserts; client honeypots are bypassable).
- **Decision:** Do not claim RLS alone secures `contact_messages`. Before enabling live database contact writes, enforce server-side field length/email `CHECK` constraints, route submissions through a rate-limited **Supabase Edge Function** (`REVOKE` direct `anon` `INSERT`/`SELECT` on `contact_messages`), document officer access and 12-month retention, and verify in staging. Until staging verification passes and `ieeeursb@ur.ac.rw` ownership is confirmed, use a transparent confirmed-email/campus contact presentation.

---

## ADR-009: Dedicated Project Git Repository & Standardized Node `22.23.2` Toolchain
- **Owner:** Gemini Carbon / Gilbert
- **Approval State:** **Implemented & Verified in Phase 0 Remediation (`IR-09`)**
- **Evidence:** Parent `/home/gilbert/Documents/Project/.git` left `iee/` untracked; `/usr/bin/node` (`v18.19.1`) failed Vite `8.3.0`; unscoped `oxlint` scanned `node_modules/`.
- **Decision:** Initialize `/home/gilbert/Documents/Project/iee/.git` with preserved baseline commit `ac0e171` on `main`, conduct remediation on `feat/ieee-redesign`, enforce `node >=22.12.0` (`22.23.2` in `.nvmrc`, `engine-strict=true` in `.npmrc`), and scope `npm run lint` via `.oxlintrc.json` (`oxlint -c .oxlintrc.json src vite.config.ts`).

---

## ADR-010: Official Approval & Versioned Baseline Lock of Master Visual Specimen `v1.0`
- **Owner:** Gilbert Tuyambaze (Project Owner & Phase Approval Authority)
- **Approval State:** **APPROVED (`2026-12-06` — [`docs/VISUAL_APPROVAL.md`](VISUAL_APPROVAL.md))**
- **Evidence:** [`specimen/index.html`](../specimen/index.html) (blob `d21b62f510275524d6bf355131d0875a059374d0`), [`specimen/specimen.css`](../specimen/specimen.css) (blob `557bcae29a674daa50ee61b8ffc5bbdc13809e49`), frozen at commit `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (tag `visual-specimen-v1.0`).
- **Decision:**
  1. All 10 visual assessment categories (header & utility nav, hero composition, typography, colors & navy panels, news/event card proportions, cyan dividers & angular transitions, interactive audience panel, buttons/spacing/alignment, footer design, and mobile/tablet presentation) are locked as the authoritative local visual baseline alongside `https://www.ieee.org/` and IEEE brand guidelines.
  2. Preserve `specimen/index.html` and `specimen/specimen.css` unmodified as the versioned `v1.0` baseline. Neither engineering assistant may introduce alternative typography, colors, geometry, or layout patterns without explicit approval, nor re-request visual approval unless a material design change is proposed.
  3. Scope boundary: Covers visual direction only; does not independently certify WCAG accessibility, security, functional correctness, or official institutional branding authorization. Paired with [`docs/PHASE_0_FINAL_REVIEW.md`](PHASE_0_FINAL_REVIEW.md), Phase 1 is authorized within the design-system tokens and accessible UI primitives scope.

---

## ADR-011: Build-Time Elimination of Dev Component Reference via `import.meta.env.DEV`
- **Owner:** Gemini Carbon
- **Approval State:** **Implemented & Verified in Phase 1 (`2026-12-06`)**
- **Evidence:** `src/main.tsx`, `src/dev/DesignSystemReference.tsx`, `vite build` output (`243.22 kB` JS identical to baseline; `grep` across `dist/` confirms `0` leaked dev-reference strings).
- **Decision:** Gate the interactive component reference behind `import.meta.env.DEV ? lazy(() => import('./dev/DesignSystemReference.tsx')) : null` activated at `/?dev=design-system` in local Vite development. This exercises the exact production components in `src/components/ui/` without duplicating component code, adding public navigation routes, or shipping development showcase assets in production builds.

## Phase 1 remediation implementation decisions

On 2026-12-06 Codex took temporary implementation ownership at Gilbert's direction after Carbon's quota interruption. Retain the nearest-surface token model and clip only the decorative section layer. Keep the design system CSS and Open Sans request in the development reference until the production shell consumes them. The approved specimen is unchanged. A separate reviewer must validate rendered composition and keyboard behavior before Phase 2 authorization. See [the remediation implementation record](PHASE_1_REMEDIATION.md).

## Phase 2 implementation decisions

Gilbert authorized Phase 2 after the independent [Phase 1 final review](PHASE_1_FINAL_REVIEW.md). Adopt React Router v7 in browser data mode for semantic routes, history restoration, and recoverable error views. Keep searchable records static and content-gated until the publication policy is enforced in the backend. Use native modal dialogs for the shared menu and search. Preserve the approved working text identity and the approved specimen. Choose the compatible static host rewrite as the repository default and verify it on the actual host before release. See [Phase 2 implementation](PHASE_2_IMPLEMENTATION.md).

## Permanent developer recognition

The project owner approved ongoing attribution to Gilbert Tuyambaze, Lead Developer & Web Architect. Public pages share a compact footer credit linking to his portfolio. Keep the developer information in `src/app/developer.ts` and preserve the attribution in maintenance and redesigns.

During the About page development phase, add a reusable **Website Design & Development** card with the biography, project contribution and portfolio CTA. Use the approved IEEE design system and an approved portrait when supplied, with a neutral GT monogram in the meantime. Make the full card one semantic external link with visible focus and a non-interactive outlined **Explore Portfolio ↗** action. Keep the card outside the executive committee, homepage hero and primary navigation.

Project leadership credit is recorded in [CONTRIBUTORS.md](../CONTRIBUTORS.md). It does not authorize reassignment or rewriting of individual Git authorship.

## Phase 3 production homepage implementation decisions

Gilbert authorized Phase 3 after the independent [Phase 2 final review](PHASE_2_FINAL_REVIEW.md) at commit `832a501`. Implement the 10-section production homepage in `src/app/HomePage.tsx`, `src/app/homepageData.ts`, and `src/app/homepage.css` against `Master Visual Specimen v1.0` without altering `specimen/` or the 19 Phase 1 `src/components/ui/index.ts` exports. Add an internal router-context link helper (`src/components/ui/SmartLink.tsx`) so `Button`, `TextLink`, `FeatureCard`, and `EditorialCard` perform SPA `<Link>` navigation inside `<RouterProvider>` (preserving `#main-content` route focus and `ScrollRestoration`) while remaining standalone `<a>` elements outside router context. Load `Open Sans` via a head stylesheet with preconnect hints in `index.html`. Enforce strict content governance across all sections: static-first manual hero photo toggle (`IR-06`), documented-activity labels omitting stale April/May 2026 fixtures (`IR-02`), 4-tier technical community classification (`0` unverified local chapters claimed), canonical `ieee.org/membership/join` handoff (`IR-12`), and dignified neutral placeholders across all 6 Executive Committee roles pending portrait/name consents (`IR-03`). Preserve global developer attribution in the shared footer while keeping the full **Website Design & Development** profile card scoped to `/about` in Phase 4. See [Phase 3 implementation](PHASE_3_IMPLEMENTATION.md).


## Phase 3 final remediation scope amendment — 2026-12-07

Owner: Gilbert Tuyambaze. Supersedes the earlier homepage-only-placeholder and About-only developer-card scope for this narrow correction. Restore Chairman, Webmaster and Media Lead images in their original historical roles; preserve all six assets, pending names/term/consent and other placeholders. Distinguish owner-authorized historical display from verified consent. Add the separate full-card developer profile immediately after Leadership using existing tokens. Record 100% visual acceptance with these two conditions in [PHASE_3_VISUAL_ACCEPTANCE.md](PHASE_3_VISUAL_ACCEPTANCE.md). GPT completes implementation following Carbon’s quota interruption; its checks are not independent review. Submit corrections for Copilot recheck. Phase 4, push and deployment remain unauthorized.


## Supplied developer portrait — 2026-12-07

Gilbert supplied dark/light portrait URLs and reconfirmed his portfolio URL. Use the light portrait on the existing white developer card, keeping the image local for reliable loading and its intrinsic dimensions explicit. Preserve the existing layout and GT fallback. This is a continuation of the authorized developer recognition condition, not Phase 4 work.


## Owner-authorized editorial developer portrait — 2026-12-07

Gilbert explicitly requested larger 220×260 / 180×220 / 160×200 portrait geometry, desktop adjacent copy/action and mobile stacking. Apply this narrow visual amendment with existing IEEE tokens and a single clickable anchor. Retain the authentic supplied 719×1080 light original unchanged and use cover framing at center 25%. No specimen change or Phase 4 authorization. See PHASE_3_REMEDIATION.md for screenshots and executed verification.


## Official Phase 3 closure and development transition — 2026-12-07

Authority: Gilbert Tuyambaze, official closure instruction. Accepted production revision: dafd17f. Implementation COMPLETE, GPT engineering APPROVED, Copilot final browser APPROVED WITH CONDITIONS, Gilbert final visual acceptance 100% APPROVED WITHOUT CONDITIONS. All six remediation criteria are accepted as consolidated in PHASE_3_VISUAL_ACCEPTANCE.md; no material defects reported. Close Phase 3 for development progression and mark Phase 4 ready within its existing scope, superseding earlier pending recheck/visual conditions. Do not recast release conditions as failed visual acceptance. Preserve independent decisions and add the closure as a separately attributed addendum.

Correct only four Markdown trailing-space hard breaks in the earlier browser review using explicit hard-break syntax; retain review content and immutable historical commit checks. No production code or history changes. No push/deployment authorization.

[UNVERIFIED-ENV] Release conditions remain open: current-term officer identities and names; individual portrait consent/publication permissions and verified replacement photos; official IEEE/University of Rwanda identity, lockup and co-branding authorization; active branch mailbox monitoring; native 200% browser zoom and live screen-reader testing; live external destinations (including membership, societies and portfolio); and production hosting rewrites/deep-link behavior. Historical portraits remain explicitly historical and unverified roles retain placeholders. Development progression does not waive these requirements or authorize production release.


## Phase 4 authorized public-page milestones — 2026-12-07

Gilbert authorized four focused local milestones for the twelve routes after committed Phase 3 closure. Retain the existing stack, page hero/shell and design tokens. Split page content into institutional, activity, innovation and participation modules; reuse centralized homepage data where appropriate and the developer profile on About. Static filters use URL state; verified archival content can use fragment detail navigation without inventing article slugs or records. Live contact/database operations remain disabled. See PHASE_4_IMPLEMENTATION.md.


## Phase 4 final integration decisions — 2026-12-07

Retain synchronous curated content, honest absent-record states and archive fragment details rather than introducing fabricated slugs or a live backend. Reuse the shared route error state and existing loading primitive; do not simulate loading for synchronous content. Explicitly associate collection labels with useId-linked controls; require category presence and actual result counts in regression tests after the optional branch was found to skip coverage. Maintain URL-backed filter history, stable field focus and reset behavior. Local website notices explain current search/contact behavior and link to IEEE policies; release-stage privacy/hosting validation remains pending. The homepage and specimen remain unchanged. All four milestones require targeted independent review; passing implementation checks do not authorize Phase 5 or deployment.


## Phase 4 closure and Phase 5 architecture authorization — 2026-12-07

Gilbert authorized closure of Phase 4 for development progression at published revision `c7a60eb` and deliberately waived the additional comprehensive Carbon review to conserve AI resources. This waiver is not an independent-review result. No separate Phase 4 visual acceptance poll is claimed; visual acceptance, institutional content/branding verification, current leadership details, portrait consent, accessibility and production-release checks remain open. Gilbert authorized Phase 5 architecture/specification development only. Backend implementation, migrations, live database operations, contact submissions and deployment remain unauthorized.

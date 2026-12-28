# IEEE Univ-Rwanda Student Branch — Engineering Decision Log (`ADR`)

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
  1. Organize initial navigation around **four top-level categories**: *About IEEE Univ-Rwanda* (`About us`, `Leadership`, `Technical communities`), *Activities* (`Events`, `News and updates`, `Gallery`), *Innovation* (`Student projects`, `Research`, `Opportunities`), and *Get involved* (`Membership`, `Resources`, `Contact us`), plus `/`, `/search`, `/privacy`, `/terms`, and a `404` fallback.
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
- **Owner:** Gilbert & Univ-Rwanda / IEEE Branch Leadership
- **Approval State:** **Interim Live-Text Rule Active (`IR-03`) — Official Graphic Lockup Pending**
- **Evidence:** `src/GALLERY/logo.PNG` (`861.1 KB` opaque white PNG combining UR seal + text without documented permission); [IEEE Identity Guidelines p. 26](https://enotice.vtools.ieee.org/attachments/download/26853#page=26).
- **Decision:**
  1. Use proposed working display strings: **`IEEE University of Rwanda Student Branch`** (full) and **`IEEE Univ-Rwanda Student Branch`** (short).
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
- **Decision:** Never collect IEEE credentials locally. Replace the legacy deep `createwebaccount` URL with canonical `https://www.ieee.org/membership/join` (`rel="noopener noreferrer"`), clearly distinguish local Univ-Rwanda Student Branch participation from global IEEE dues/membership, and verify redirect behavior manually in a fresh browser session before release.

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


## Phase 5.1 closure and Phase 5.2A local authorization — 2026-12-07

Gilbert Tuyambaze, project owner and Lead Developer & Web Architect, formally approved and closed Phase 5.1 following Antigravity’s [final independent architecture verification](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md). This supersedes historical pending architecture-review and implementation-blocked statuses. All approved owner decisions, security requirements and university-wide IEEE University of Rwanda scope remain binding.

Gilbert authorized Codex to implement **Phase 5.2A only**, strictly local and disposable: migration infrastructure, legacy preservation/quarantine, foundational configuration and synthetic executable tests. No hosted connection/migration, live provider operation, push or deployment is authorized. Stop at the Phase 5.2A independent verification gate; implementation evidence is recorded in [PHASE_5_DATABASE_IMPLEMENTATION.md](PHASE_5_DATABASE_IMPLEMENTATION.md). This authorization does not approve subsequent platform modules or certify implementation tests in advance.


## Phase 5.2A acceptance and Phase 5.2B authorization — December 7, 2026

Gilbert accepts Phase 5.2A for local development with the remaining conditions in [Copilot’s final verification](PHASE_5_2A_INDEPENDENT_VERIFICATION.md), including its successful database-only Supabase PostgreSQL 17/CLI 3.5.0 rehearsal, and explicitly authorizes Phase 5.2B. This supersedes the historical pending 5.2A runtime/owner-acceptance gate. Preserve the 21 native checks and archive permission coverage, native PostgreSQL 16 compatibility, exact local Supabase CLI 3.5.0 and PostgreSQL 17 compatibility.

Implement only the approved institutional/content schema and its real FK prerequisites, with synthetic tests, deny-by-default access and no public data activation. Dashboard redesign remains paused. No hosted connections, live provider operations, commits, pushes or deployments are authorized. Stop at Phase 5.2B independent verification; implementation evidence and scoped limitations are recorded in [PHASE_5_DATABASE_IMPLEMENTATION.md](PHASE_5_DATABASE_IMPLEMENTATION.md).

## Phase 5.2C prerequisite retained — December 7, 2026

The Phase 5.2C assignment requires Gilbert’s formal acceptance of Phase 5.2B and explicit progression authorization. Copilot’s approval with nonblocking conditions is independent evidence, not that owner authorization. Record checksums of migrations 0001–0006 now and prepare the focused sequence under the approved architecture; defer all new security migrations/Auth/API service activation until the prerequisite is satisfied. Preserve the attendance integration and other release gates. No implementation beyond preparation is authorized by this entry.


## Official owner authorization — Phase 5.2C, December 7, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, formally accepts and closes Phase 5.2B for local development with all recorded nonblocking conditions, and explicitly authorizes Phase 5.2C authentication, authorization and publication security. This supersedes the pending-owner gate. Preserve the 0001–0006 checksum inventory, 42 native/24 Supabase regressions, university-wide scope, Q1–Q9 and institution-owned Brevo-only email architecture without delivery activation. Use only disposable native PostgreSQL 16 and exact CLI 3.5.0/local PostgreSQL 17; distinguish synthetic claims from genuine local Auth/MFA integration. No hosted operations, live providers, dashboard work, unrelated frontend work, commits, pushes or deployments. Stop at independent Phase 5.2C security verification.

## Phase 5.2C local implementation handoff — December 8, 2026

[SOURCE-OBSERVED] Implemented new migrations 0007/0008: four approved identity/authorization/audit tables, five-role granular/scoped RBAC, mandatory privileged-operation MFA, invitation contracts, concurrent last-Admin protection, explicit RLS/grants, actor integrity and publication/R1 projection security. The six earlier migrations and their baseline checksums remain unchanged; new hashes are recorded separately in `supabase/security-migrations.sha256`. No dashboard, hosted services or live delivery is activated.

[EXECUTED-CHECK] Native PostgreSQL 16: 51 groups pass (previous 42 preserved). Genuine disposable local Supabase Auth/API/TOTP: 9 groups pass, distinct from synthetic SQL claim tests. Final database-only Supabase PostgreSQL 17.12/CLI 3.5.0: **33 groups passed, exit 0**, preserving all previous 24; its owned disposable runtime stopped cleanly. All 0001–0006 checksums, the separate 0007/0008 checksums and final whitespace checks pass. Harness fixes address managed-role behavior rather than weakening authorization: actual restricted login is established, denied grants are followed by explicit no-membership assertions, and synthetic Auth adapters remain isolated from managed Auth tables.

Stop at **independent Phase 5.2C security verification**; this implementation report grants no independent approval or next-phase authorization. Preserve all previous nonblocking/release conditions, Q1–Q9, the university-wide scope, and institution-owned Brevo-only email architecture. Actual email hooks/quota/delivery and hosted capabilities remain later verification gates. See [implementation evidence](PHASE_5_DATABASE_IMPLEMENTATION.md). No commits, pushes or deployments.

## Official owner acceptance and progression — December 8, 2026

Gilbert accepts and closes **Phase 5.2C for local development**, preserving Copilot’s independently recorded nonblocking hosted compatibility/JWT and authentication-email delivery conditions. After completing [Phase 5.3A technical review](PHASE_5_3A_TECHNICAL_REVIEW.md), both SHA-256 manifests were executed successfully: `migrations.sha256` covers 0001–0006; `security-migrations.sha256` covers 0007–0008. Copilot’s statement that the baseline manifest covered all eight was a reporting discrepancy only. No manifest or historical migration was changed to reconcile it.

Gilbert authorizes **Phase 5.2D — Operational Integrity**, strictly local/disposable, under the approved architecture and Q1–Q9. Preserve 51 native/33 Supabase SQL/9 genuine Auth groups. Stop at independent 5.2D verification; no hosted/live provider operations, commits, pushes or deployments. Copilot remains an independent reviewer without implementation/design authority. Concept B and its motion system are owner visually approved following the focused technical review; remaining administration screens are not authorized.

## Phase 5.2D local implementation — December 8, 2026

[SOURCE-OBSERVED] Completed operational migrations 0009–0012 and synthetic verification contracts; 13 approved operational/FK-prerequisite tables bring the public inventory to 40/45. Existing 0001–0008 migrations and their two frozen manifests remain unchanged. The separate new `supabase/operational-migrations.sha256` records this milestone. Phase 5.2C closure and the original owner authority remain recorded; the Phase 5.3A review was not repeated during resumption.

[EXECUTED-CHECK] Final native PostgreSQL 16.15 suite: **69 groups passed**, preserving all 51. Database-only Supabase PostgreSQL 17.12/exact CLI 3.5.0: **51 groups passed**, preserving all 33. Both include operational rollback/retry, form/attendance/media/delivery constraints, idempotency and two-connection races. Genuine local Auth/API/TOTP: **10 groups passed, exit 0**, preserving all prior nine and verifying the full twelve-migration CLI replay plus real operational RPC authorization. Both original checksum manifests and the separate operational manifest pass.

Remain at the **Phase 5.2D independent verification gate**; implementation evidence is not independent approval. Hosted compatibility, live Auth-email Hook/template/Brevo verification, trusted Edge integration, provider execution and all earlier nonblocking/release conditions remain gated. Copilot remains an independent reviewer only. No hosted operation, live provider operation, dashboard/frontend change, commit, push or deployment. See [database implementation record](PHASE_5_DATABASE_IMPLEMENTATION.md).

## Phase 5.2D D1/D2 corrective implementation — December 8, 2026

Copilot's independent rejection is preserved. Owner-authorized remediation adds migration **0013 only**, without rewriting migrations 0001–0012 or their three manifests. Corrections now enforce authoritative session/event scope as well as permission/MFA; Admin retains branch-wide privileges. Registration-pass replay binds ciphertext and encryption-key version through an immutable protected digest, including after normal ciphertext removal. Separate generations require new delivery identities.

[EXECUTED-CHECK] Both defects reproduced before local application of 0013. Native PostgreSQL 16: **77 groups pass**, retaining all 69. Targeted rollback/retry, scoped positive/negative audit checks and concurrent ciphertext/key-version conflicts are automated. Final PostgreSQL 17.12/exact CLI 3.5.0: **59 groups passed**, preserving all 51; genuine local Auth/API/TOTP: **10 groups passed**, preserving all ten and verifying all thirteen migrations. Both exited 0. All four checksum checks pass; owned disposable services cleaned up. Migration 0013 has its own checksum manifest; earlier manifests remain unchanged.

Await **targeted independent Phase 5.2D re-verification**, not implementer self-approval. No Phase 5.2E, hosted/live provider operations, commits, pushes or deployments. All owner decisions and recorded nonblocking release conditions remain binding. See [implementation evidence](PHASE_5_DATABASE_IMPLEMENTATION.md).

## Official owner acceptance — Phase 5.2D / Phase 5.2E authorization, December 8, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, accepts and closes Phase 5.2D for local development following Copilot's [targeted independent approval](PHASE_5_2D_INDEPENDENT_REVERIFICATION.md), preserving all nonblocking conditions. All four existing checksum manifests passed before work; migrations 0001–0013 remain immutable.

Gilbert authorizes Phase 5.2E — Migration, Backup and Recovery under approved R5, strictly local/disposable with synthetic data. Preserve 77 native / 59 PG17 / 10 genuine Auth groups. Local journal/monitor transports are simulations, not provisioned offsite custody or hosted capability. Stop at independent Phase 5.2E verification. Copilot remains independent QA without implementation/design authority. No hosted/live provider operations, production data, commits, pushes, deployments, unrelated frontend or Phase 5.2F work.

## Phase 5.2E local implementation delivery — December 9, 2026

[SOURCE-OBSERVED] Migration 0014 adds the approved recovery ledger, communication contacts and internal notifications, isolated recovery capabilities, controlled legacy reconciliation and journal-bound erasure. Local tooling implements encrypted backups, signed append-only journal/CAS, current-journal restore replay, retention, proof invalidation and independent non-email monitoring contracts. Migrations 0001–0013 and their four manifests are preserved; 0014 has a separate manifest.

[EXECUTED-CHECK] Final native PostgreSQL 16: **99 groups passed**; database-only Supabase PostgreSQL 17 / CLI 3.5.0: **81 groups passed**; genuine local Auth/API/TOTP: **10 groups passed**, all exit 0. Earlier 77/59/10 groups remain passing. Local-only restore platform differences were corrected and full SQL suites rerun. See [implementation evidence and limitations](PHASE_5_DATABASE_IMPLEMENTATION.md#phase-52e--local-migration-backup-and-recovery-implementation-record-december-9-2026) and [reproduction runbook](../ops/recovery/RUNBOOK.md).

Disposition: **await independent Phase 5.2E verification**, not implementer approval. Offsite custody, actual journal provider/CAS, independent monitor host/alarm, hosted/Auth restoration, provider quotas and live erasure linkage verification remain activation gates. No hosted/live operations, production data, commits, pushes, deployments, unrelated frontend or Phase 5.2F work.

## Official owner acceptance — Phase 5.2E / Phase 5.2F authorization, December 9, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, formally accepts Phase 5.2E and authorizes Phase 5.2F final local database acceptance and engineering handover. [Copilot's independent recovery review](PHASE_5_2E_INDEPENDENT_VERIFICATION.md) is preserved, including all offsite, hosted, provider, custody and monitoring conditions. Acceptance closes Phase 5.2E for local development only; it does not authorize live recovery, erasure, email delivery or deployment.

Phase 5.2F preserves migrations 0001–0014 and five manifests, reruns the 99/81/10 baseline, reconciles the approved 45-table inventory and consolidates R1–R5/Q1–Q9 traceability. Stop at the independent database acceptance gate. No scope expansion, frontend work, hosted/live operations, commits, pushes or deployments.

## Phase 5.2F acceptance evidence delivered — December 9, 2026

[EXECUTED-CHECK] Complete rerun passed **99 native PostgreSQL 16.16 / 81 Supabase PostgreSQL 17.12 / 10 genuine Auth/API/TOTP groups**, all exit 0. All 14 migrations and five manifests remain byte-for-byte unchanged. Fresh Auth catalog confirms 43 active public tables with forced RLS, four canonical archive tables and private recovery-control metadata.

**F1 completeness blocker:** approved `provider_quota_snapshots` and `external_api_cache` are absent. No waiver or implementation was made. The [final acceptance/handover](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md) consolidates R1–R5/Q1–Q9 traceability, trusted integration contracts and remaining release gates. Stop at independent final acceptance; unconditional 45-table completion is not claimed. No production source, migrations, tests or provider configuration changed in this milestone.

## Phase 5.2F targeted completeness remediation authorization — December 9, 2026

Gilbert authorizes migration 0015 to implement approved `provider_quota_snapshots` and `external_api_cache`, closing F1 without scope expansion or waiver. Preserve migrations 0001–0014 and five existing manifests; record 0015 separately. Trusted-server writes, Admin aal2 quota reads, safe public metadata caching, expiration, restored-state invalidation and executable regression verification are in progress. No hosted/provider operations or frontend work; stop at independent final acceptance. Copilot remains an independent reviewer only. No commits, pushes or deployments.

## Phase 5.2F targeted remediation delivered — December 9, 2026

[EXECUTED-CHECK] Migration 0015 closes the local F1 inventory gap: **45/45** approved public tables, four canonical archives (plus preserved originals where present), and private recovery-control metadata. Native PostgreSQL 16.16: **110 groups passed**; Supabase PostgreSQL 17.12 / CLI 3.5.0: **92 groups passed**; genuine local Auth/API/TOTP: **11 groups passed**, all exit 0. Original 99/81/10 coverage remains. All 14 earlier migrations and five manifests are byte-preserved; 0015 has its own sixth manifest.

Trusted-server-only writes/cache RPCs, Admin aal2 quota reads, no secret/participant payload caching, explicit expiration/pruning, ledger independence, migration rollback/retry and concurrent provider/recovery fencing are tested. No provider figures are seeded. [Acceptance/handover evidence](PHASE_5_2F_DATABASE_ACCEPTANCE_AND_HANDOVER.md#targeted-f1-remediation--migration-0015-december-9-2026) records exact contracts and limitations.

F1 is locally remediated; **await final independent database acceptance**, not self-approval. All previously recorded hosted/provider/custody/monitor/release conditions remain. No scope expansion, frontend work, external provider operation, commit, push or deployment.

## Official owner closure — Phase 5.2 / Phase 5.3B preparation, December 9, 2026

Gilbert Tuyambaze, Lead Developer & Web Architect, officially accepts Phase 5.2F and closes **the entire Phase 5.2 database engineering milestone for local development**. [Copilot's final independent acceptance](PHASE_5_2F_FINAL_INDEPENDENT_ACCEPTANCE.md) is APPROVED WITH NONBLOCKING CONDITIONS. F1 is resolved and accepted; historical pending-gate statements above are superseded by this owner closure.

The independently verified accepted baseline is **45/45 active public tables; 15 migrations; six checksum manifests; PostgreSQL 16: 110 groups; Supabase PostgreSQL 17: 92 groups; genuine Auth/API/TOTP: 11 groups — all passed**. Four canonical legacy archives and retained originals where present remain separate. Preserve accepted migration bytes, RBAC/RLS/MFA, scoped RPCs, publication timestamps, media fences, quota/idempotency and erasure-safe recovery guarantees.

All nonblocking hosted/production conditions remain binding: hosted role/ownership/Auth compatibility; institution-owned Brevo templates, sender/DNS/Reply-To and all-channel accounting; ImageKit/Flickr validation/lifecycle; HMAC/proxy custody; private journal/CAS/offsite artifacts; independent monitor and custodian release; privacy/linkage/consent, branding, native zoom/screen-reader/accessibility, external destinations and hosting. Local acceptance does not enable traffic, provider workers, live erasure or migrations.

Gilbert authorizes **preparation only** of the [GitHub checkpoint](PHASE_5_2_GITHUB_CHECKPOINT_PREPARATION.md) and [Phase 5.3B reusable component plan](PHASE_5_3B_ADMIN_COMPONENT_IMPLEMENTATION_PLAN.md), using approved Concept B and its GSAP motion system. No code, dependency, accepted migration, staging, commit, push, hosted/live provider operation or deployment is authorized. Copilot remains independent QA only. Stop at **Gilbert's checkpoint and implementation-plan approval gate**.

## Phase 5.3B execution and checkpoint — December 10, 2026

Gilbert's official execution authorization supersedes the preparation-only gate. Exactly the two approved checkpoint commits were created: **ae14ed13f4c00654288e16818d8194bd108feb19** (44 database/tooling files) and **c734dbf040a0db2191792653278e199fe5a7da14** (10 governance/preparation files). Branch/baseline/inventory, staged blobs, credentials and whitespace were checked for each; the tree/index were clean after commit B. No push occurred and no further commits are authorized.

B1–B6 reusable administration foundations now exist locally under `src/admin`, with the exact authorized GSAP 3.15.1 dependency, separate development-only synthetic harness, scoped Concept B styling, shell/navigation, tables/forms/dialogs/notices and cleaned-up motion/access/data adapters. No complete management screens, live Auth/Edge/provider operations or database changes were added. Phase 5.3B source/evidence remains uncommitted for independent QA. Copilot has no implementation or repair authority.

[EXECUTED-CHECK] See [implementation and acceptance matrix](PHASE_5_3B_IMPLEMENTATION.md) for actual commands, captures, repaired defects and limitations. npm verify and component SSR checks pass; public Phase 2/3/4 Chromium suites pass. The existing Phase 3 SSR specimen-lock assertion fails on wording/header drift already present at c734dbf relative to visual-specimen-v1.0; no assertion, tag or specimen was changed to conceal it. Existing npm audit findings in unchanged Vite/source-map-js require separate follow-up. The accepted 15-migration/six-manifest/110–92–11 database baseline is preserved, not newly rerun for injected frontend adapters.

Stop at **Phase 5.3B independent QA**, retaining all database/hosted/provider/security/privacy/accessibility/branding/production conditions. No additional commit, push, deployment or later full-screen workflow is authorized.

## Official owner closure — Phase 5.3B, December 10, 2026 (recorded December 11)

Gilbert Tuyambaze, Lead Developer & Web Architect, accepts and closes Phase 5.3B for local development with all recorded conditions preserved. **B1–B6 completed; ADM-B01–ADM-B10 independently accepted; eight responsive viewport tests passed; Concept B and exact GSAP component foundation accepted.** The [independent QA report](PHASE_5_3B_INDEPENDENT_VERIFICATION.md) remains unchanged. All fifteen database migrations and six checksum manifests, security guarantees and prior 110/92/11 database acceptance remain intact. **Final production-screen visual acceptance remains pending.**

Owner-authorized targeted remediation restores the exact historical public specimen from its original annotated tag without rewriting tags/history, while keeping current proposed university-wide application identity and accurate CST attribution separate. Targeted Vite/source-map security maintenance preserves GSAP 3.15.1 and localhost-only servers. [Closure/remediation evidence](PHASE_5_3B_CLOSURE_AND_REMEDIATION.md) records exact outcomes; remediation still requires independent re-verification, not implementer self-approval.

[Phase 5.3C master plan](PHASE_5_3C_ADMIN_SCREEN_IMPLEMENTATION_PLAN.md) is prepared for owner review only. Proposed C.1 specifications/design → C.2 implementation → C.3 independent acceptance does not bypass approved 5.4–5.7 backend/provider/release gates. No twelve-screen implementation, database change, tag rewrite, commit, push, hosted/provider operation or deployment is authorized here. Copilot remains strictly read-only QA.

[EXECUTED-CHECK — December 11] Targeted remediation verification completed: all 16 recorded entries returned 0, including the original Phase 3 frozen-specimen assertion, exact tag object/type/commit checks, dependency audit/build, public/component SSR and Chromium suites, six manifests and whitespace. Audit changed from two high-severity dependency entries to zero reported vulnerabilities. QA report bytes, 15 migrations/six manifests, current university-wide application identity and actual CST attribution remain preserved. Vite is 8.3.8, source-map-js 1.2.4 and GSAP remains exactly 3.15.1. No new commits/push/deployment or screen implementation occurred. Await independent remediation verification and owner review of the completed twelve-screen plan; all other production conditions remain open.

## ADMIN-001 completion — December 26, 2026

GPT Sol's interrupted Overview is completed for local development, preserving Concept B and B1–B6. Five focus, mobile-account and touch-target defects are fixed with new regression tests, and builds now fail if `src/dev` code reaches them. See the [implementation report](ADMIN_001_IMPLEMENTATION_REPORT.md), including the network-dependent photography-suite failure, and the proposed [integration direction](ADMIN_ENGINEERING_INTEGRATION_DIRECTION.md). No migration, hosted, provider, commit, push or deployment operation occurred. **Stop at independent QA and Gilbert's approval gate.**

## 26 December 2026 — Batch 01 implementation decisions (Claude Opus; pending review)

- Administration is excluded from production builds unless `VITE_ADMIN_ENABLED=true`.
- Where a specimen and the accepted database differ, the screen follows the database. Differences are listed in `docs/PHASE_5_3C2_BATCH_01_IMPLEMENTATION.md`.
- An operation without a database contract is disabled with a stated reason. No RPC or schema change was made.
- Open Sans is self-hosted, as Gilbert approved.

## 26 December 2026 — Batch 01 conditional acceptance and live integration authorization (Gilbert Tuyambaze)

Gilbert accepted Batch 01 as a **conditional pass** and authorized its live integration. Accepted screens are reopened only for a reproducible defect.

**Authorized:** local backend and frontend implementation; new additive SQL migrations and functions; development Supabase integration; applying approved migrations to the verified development project; deploying the necessary development Edge Functions; testing against development tables and permitted real records.

**Scope:** (1) staff sign-in, TOTP MFA and sign-out; (2) invitation creation, delivery, listing, acceptance, expiry and revocation; (3) officer scope removal; (4) participant directory, consent access and CSV export; (5) institutional and media-policy settings; (6) other officers' MFA status and erasure-journal status.

**Superseded:** the earlier statement that hosted development integration has not been authorized is no longer correct. Earlier "no hosted operation" gates in this log still describe the phases they were written for.

**Still not authorized:** database resets, destructive cleanup, rewriting accepted migrations, production database changes, commits, pushes, a Vercel production deployment, and any Batch 02 implementation before this integration is verified and closed.

**Required before any hosted write:** confirm the exact project reference and that it is the development project, inspect both migration histories, confirm backup and recovery, and review the additive SQL.

## 26 December 2026 — Hosted project confirmed and initialization authorized (Gilbert Tuyambaze)

- **Project:** `tghxmaaelmhurkzxozgp`, "tuyambazegilbert04-collab's Project". Supabase labels its only branch `main` as **PRODUCTION**, and it is not a development project. Gilbert confirmed it is the intended IEEE project and authorized initializing it.
- This replaces the earlier description of the hosted target as a "development project", and the local-only note in `supabase/config.toml` for this project only.
- **Authorized:** linking the repository, applying the sixteen migrations, deploying the required Edge Functions, setting backend secrets, first-Admin setup, live tests, and one controlled invitation email to a named recipient. Names and addresses are not recorded here because the repository is public.
- **Website URL:** `https://ieee-univ-rwanda.vercel.app/`, for Auth redirects, invitation links and email callbacks.
- **Not authorized:** resets or destructive changes, commits, pushes, Vercel deployment or configuration, unapproved emails, Batch 02.

## 27 December 2026 — Publication approved, then Batch 01 closed (Gilbert Tuyambaze)

- **Publication:** Gilbert approved committing Batch 01, pushing four commits to the public repository, including four temporary photographs, and deploying to Vercel with the administration pages switched on. This replaces the earlier "no commits, pushes or Vercel deployment" limits for that release only.
- **Closure:** Batch 01 is **CLOSED — CONDITIONAL ACCEPTANCE, FOLLOW-UP DEFERRED**.
- **Basis:** the implementation, migrations and executed tests are complete. Live invitation acceptance and full production screen verification have **not** passed and are not claimed.
- **Freeze:** no further implementation, redesign or refactoring of Batch 01, and no reopening unless Gilbert explicitly asks.
- **Kept open:** twelve deferred items, B01-F1 to B01-F12, in [PROGRESS.md](PROGRESS.md#batch-01-closure). They include the administrator email discrepancy (F5) and the credential-rotation requirement (F6).
- **Effect on Batch 02:** the earlier rule that Batch 02 waits until the live integration is "verified and closed" is replaced by this conditional closure. Preparation is authorized. Batch 02 design and implementation still need Gilbert's go-ahead.

## 28 December 2026 — Batch 02 closed and Batch 03 authorized (Gilbert Tuyambaze)

- **Batch 02:** CLOSED — OWNER-ACCEPTED (LOCAL ACCEPTANCE). Gilbert first deferred four plan items as not implemented. They were already built, and Gilbert then instructed that they be kept and marked as developed. [Closure record](PHASE_5_3C2_BATCH_02_FINAL_COMPLETION_AUDIT.md#part-9--owner-acceptance-and-closure).
- **Batch 03:** ADMIN-004 and ADMIN-006 authorized through the C.1, C.2 and C.3 stages. Carbon designs the screens before production implementation. Missing security or backend contracts stay blocked until built and verified.
- **Fixed rules:** no anonymous attendance or feedback; name and email are required. Protected details need `contact.view_pii` with MFA, and CSV export needs `exports.csv` with MFA.
- **Not authorized:** commits, pushes, deployment, hosted migrations or any hosted change.

## 28 December 2026 — NiCE behaviour and attendance export approved for Batch 03 (Gilbert Tuyambaze)

- **NiCE:** its attendance ideas, logic and behaviour, session management in particular, may guide ADMIN-004. Its source code, assets, credentials, data and branding may not be copied, run, imported or redistributed. Code reuse needs a separate provenance and licence review and Gilbert's authorization.
- **Scope extension:** CSV export of one session's attendance, under ADMIN-004, with `exports.csv`, MFA, session access and an audit record.
- **Judgement:** Gilbert asked that the brief be challenged where it does not make sense. The one part not met is recording refused exports; the reason is in the [readiness record](PHASE_5_3C1_BATCH_03_READINESS.md#approved-extension-attendance-export-for-one-session).
- **Unchanged:** local only. No commit, push, deployment or hosted change, and no production screens before Gilbert approves Carbon's design.

## 28 December 2026 — Batch 03 designs approved, production screens authorized (Gilbert Tuyambaze)

- **Approved:** Carbon's revised designs for ADMIN-004 and ADMIN-006, subject to correcting all 14 [review findings](PHASE_5_3C1_BATCH_03_TECHNICAL_DESIGN_REVIEW.md#8-resolution-of-the-14-findings). None may be waived silently.
- **Added:** refused attendance exports are recorded, archiving is confirmed first, and the 5,000-row limit is tested on both sides.
- **Migration 0019 was changed in place** because it had never been applied to a persistent database or committed. Any later change to it needs a new migration once it has been.
- **Not authorized:** commits, pushes, deployment, hosted changes, NiCE source code and Batch 04.

## 28 December 2026 — Batches 02 and 03 released to `main` (Gilbert Tuyambaze)

- **Authorized:** committing, pushing, merging everything into `main`, and deploying the website. This replaces the earlier "no commit, push or deployment" limits for this release.
- **Not included:** hosted migrations 0017 to 0019 need a separate decision. `docs/evidence/` stays out of the public repository, because it is large and includes portraits whose publication consent is still open.

## 28 December 2026 — Migrations 0017 to 0019 applied to the hosted database (Gilbert Tuyambaze)

- **Authorized and done** `[EXECUTED-CHECK]`: all 19 migrations are now on the hosted project. The three added 39 functions and one trigger. A before-and-after comparison found no change to 438 existing functions, tables, views, policies and triggers.
- **Access:** signed-out visitors and the service role can call none of the new functions; 27 are for staff and 12 are internal.
- **Backup:** the project has no provider backups. The stored rows were saved privately on Gilbert's computer first. The structure can be rebuilt from the migrations.
- **0017, 0018 and 0019 are now frozen.** Any later change needs a new migration.
- **Still off:** the production website was built without `VITE_ADMIN_ENABLED`, so `/admin` is not available there yet.

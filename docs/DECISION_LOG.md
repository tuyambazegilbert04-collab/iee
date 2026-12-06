# IEEE UR-CST Student Branch — Engineering Decision Log (`ADR`)

**Maintained By:** Gemini Carbon (Implementation) · GPT (Independent Review) · Gilbert (Decision Authority)  
**Last Updated:** 2026-12-06 (`Phase 0 Remediation`)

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

## ADR-003: Propose `Open Sans` (`300`, `400`, `600`, `700`, `italic`) as Provisional Web Typeface
- **Owner:** Gilbert (Visual Specimen Approval)
- **Approval State:** **Provisional (`[PROPOSED-TOKEN]`) — Demonstrated in `specimen/index.html`**
- **Evidence:** Reference Captures 1–7; `docs/INDEPENDENT_REVIEW.md` line 44 (*"Open Sans is a plausible design choice for the light editorial look. Screenshot glyphs alone cannot establish the exact font or prove it is mandated for branch identifiers."*).
- **Decision:** Treat `Open Sans` (loaded via non-blocking `<link rel="preconnect">`) as a **proposed design decision** for editorial headings and UI copy (not claimed as a screenshot-proven official CSS mandate), submitted for visual sign-off via [`specimen/index.html`](../specimen/index.html).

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
- **Decision:** Require `publication_status` (`draft`, `published`, `archived`) enforced in PostgreSQL RLS (`publication_status = 'published'`) and backfilled non-null unique `slug`s before Phase 5 dynamic reads/detail links go live. Separate `unconfigured` (renders dated static repo archive), `loading`, `populated/empty` (`0` published rows renders an Empty State—never resurrects stale static fixtures!), and `error` states.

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

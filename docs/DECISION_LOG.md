# IEEE UR-CST Student Branch — Engineering Decision Log (`ADR`)

**Maintained By:** Engineering Team  
**Last Updated:** 2026-12-06 (`Phase 0`)

---

## ADR-001: Retain React 19 + TypeScript 6 + Vite 8 + Native CSS Custom Properties
- **Date:** 2026-12-06
- **Status:** Proposed (Pending Phase 1 Review)
- **Context:** The existing workspace uses `react@^19.2.8`, `typescript@~6.0.2`, `vite@^8.3.0`, and native CSS without Tailwind or UI component libraries.
- **Decision:** Keep the existing core stack and build the IEEE Design System using structured native CSS modules/files (`tokens.css`, `base.css`, `layout.css`, `components.css`). Add only `react-router-dom` (or `react-router`) as the single new runtime dependency for real URL routing.
- **Consequences:** Zero framework churn, minimal JS bundle size, exact control over IEEE's `45°` clip-path chamfers, `1px` cyan architectural lines, and `1.5fr 1fr 1fr` editorial grids, and full compliance with Section 3 & Section 12 (*"Avoid unnecessary dependencies"*).

---

## ADR-002: Replace Hash-Based CSS Visibility Toggling with `react-router-dom` + Legacy Hash Redirects
- **Date:** 2026-12-06
- **Status:** Proposed
- **Context:** `src/App.css` lines 90–95 attempt to simulate multi-page navigation by hiding sections with `display: none` based on `window.location.hash`, causing `#events` to hide Events, `#updates` to hide Updates, and `#contact` to render a blank page (`BUG-01`, `BUG-02`), while rendering duplicate `<h1>` elements in the DOM (`BUG-03`).
- **Decision:** Migrate to true route-based rendering (`/`, `/about`, `/leadership`, `/membership`, `/events`, `/events/:slug`, `/news`, `/news/:slug`, `/projects`, `/projects/:slug`, `/communities`, `/opportunities`, `/resources`, `/gallery`, `/partners`, `/contact`, `/search`, `/privacy`, `/terms`) using `BrowserRouter` and `React.lazy()`, paired with a `useLegacyHashRedirect` hook so old `#about`, `#team`, `#events`, `#updates`, and `#contact` URLs redirect cleanly.
- **Consequences:** Proper browser history, per-page SEO metadata/canonicals, single `<h1>` per page, natural DOM focus order, and complete elimination of `BUG-01`–`BUG-03`.

---

## ADR-003: Adopt `Open Sans` (`300`, `400`, `600`, `700`, `italic`) as Sole Primary Typeface
- **Date:** 2026-12-06
- **Status:** Proposed
- **Context:** Official IEEE Brand Experience digital standards designate `Open Sans` as the preferred web typeface, and visual glyph analysis of the 11 reference screenshots confirms lightweight (`300`) `Open Sans` display headings paired with `400`/`700` body and UI labels. The current prototype's `Space Grotesk` (`-0.075em` tracking) and `DM Sans` create an uncharacteristic startup aesthetic.
- **Decision:** Load `Open Sans` (`300`, `300i`, `400`, `400i`, `600`, `700`) via `<link rel="preconnect">` + non-blocking stylesheet in `index.html`, replacing the render-blocking `@import` in `src/App.css`.
- **Consequences:** Immediate visual alignment with `ieee.org` and `ieee.org/membership/join`, improved First Contentful Paint (no CSS→Font waterfall), and cohesive institutional typography.

---

## ADR-004: IEEE Brand-Compliant Student Branch Lockup & Favicon Optimization
- **Date:** 2026-12-06
- **Status:** Proposed
- **Context:** `src/GALLERY/logo.PNG` is an `861.1 KB` (`1774×887`) RGB PNG with an opaque white background and wide padding, causing it to appear as a small white box on the dark translucent header and forcing an `881.81 kB` download for `<link rel="icon">`. Meanwhile, the Branch's physical roll-up banners in `START4.jpg` and `TECHX2.jpg` show the standard IEEE Master Brand + UR Student Branch lockup.
- **Decision:** Preserve `src/GALLERY/logo.PNG` on disk (no asset deletion), create a clean, transparent/vector-crisp IEEE UR-CST Student Branch lockup component honoring official IEEE `#00629B` (on white) and `#FFFFFF` (on dark hero) color rules without redrawing or distorting the IEEE emblem, and generate a lightweight (`<5 KB`) favicon.
- **Consequences:** Eliminates `880 KB` of wasted initial page weight and matches `ieee.org`'s transparent-over-hero → blue-on-white sticky header transition (`#02` → `#04`).

---

## ADR-005: Quarantine Stock & Watermarked Leadership Images; Never Fabricate Officer Names
- **Date:** 2026-12-06
- **Status:** Proposed
- **Context:** Visual inspection of `src/team profile/` revealed that `secretary.jpeg` is a generic 3D robot graphic, `treasurer (2).jpeg` is a **Vecteezy-watermarked** AI cyborg stock photo, `vice chairman.png` resembles an official Rwandan government portrait requiring verification, and `src/App.tsx` omits all officer names.
- **Decision:** Keep files untouched on disk until deletion/replacement is authorized, exclude `secretary.jpeg` and `treasurer (2).jpeg` (and hold `vice chairman.png` pending confirmation) from UI imports, render a dignified institutional monogram/silhouette placeholder for pending portraits, and display verified role titles without inventing names or academic credentials.
- **Consequences:** Full compliance with Section 5, Section 6.09, and Section 15 (*"Never invent names, qualifications, or positions"*; *"Avoid... Placeholder leadership information. Unrelated stock photographs"*).

---

## ADR-006: Hybrid Supabase + Verified Static Fallback Data Layer
- **Date:** 2026-12-06
- **Status:** Proposed
- **Context:** `supabase/schema.sql` defines `contact_messages`, `events`, and `updates`, but no `.env` file is present in the workspace (`supabase === null` locally) and `events`/`updates` are currently unused in `src/App.tsx`.
- **Decision:** Implement typed data services (`eventsService`, `newsService`, `contactService`) that query Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, seamlessly falling back to curated, verified UR-CST records in `src/data/` when unconfigured or empty, while keeping all existing tables and RLS policies intact.
- **Consequences:** Production deployments with Supabase get live dynamic events/news/contact storage, while local previews and fresh environments remain 100% functional and rich with verified branch content.

---

## ADR-007: Strict External Handoff for IEEE Account & Membership Registration
- **Date:** 2026-12-06
- **Status:** Accepted (Mandatory Constraint)
- **Context:** Screenshot `#11` shows `ieee.org`'s official `Create an IEEE Account` portal (`Country/Region: Rwanda`), and Section 10 forbids imitating IEEE authentication locally.
- **Decision:** All official IEEE Membership / Account CTAs (`Join IEEE`, `Join as a Student`, `Renew Membership`) must open official `https://www.ieee.org/membership/...` URLs externally (`rel="noopener noreferrer"`). Local forms (`/contact`) are strictly scoped to UR-CST Student Branch inquiries, event suggestions, and local campus community onboarding.
- **Consequences:** Zero credential-phishing risk and clear institutional boundary between local UR-CST Student Branch participation and global IEEE membership dues/accounts.

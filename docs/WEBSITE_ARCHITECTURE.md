# IEEE Univ-Rwanda Student Branch — Website & Data Architecture (`Phase 0 Remediated`)

**Status:** Remediated Phase 0 Proposal — Awaiting GPT Review & Gilbert Approval (`IR-01`, `IR-04`, `IR-05`, `IR-10`)

---

## 1. Simplified Information Architecture & Launch Scope (`IR-10`)

Per Section 6 of the remediation brief and Finding `IR-10`, the overly broad 19-route initial target has been simplified around **four primary navigation categories**, plus the Homepage, Search, and Legal/Policy pages.

### 1.1 Primary Navigation Hierarchy (4 Categories)

1. **About IEEE Univ-Rwanda**
   - **About us** (`/about`) — Branch purpose, IEEE & University of Rwanda relationship, Mission, Vision, and core commitments (`[SOURCE-OBSERVED]` in `src/App.tsx:123`, subject to leadership verification in `docs/CONTENT_GOVERNANCE.md`).
   - **Leadership** (`/leadership`) — Executive Committee roles and governance structure using verified portraits with consent or dignified neutral placeholders (`IR-03`).
   - **Technical communities** (`/communities`) — Strictly separated into Confirmed Student Branch Chapters, Affinity Groups, Global IEEE Technical Societies, and IEEE Rwanda Ecosystem Collaborations (`Section 7`).
2. **Activities**
   - **Events** (`/events`) — Clearly separated Upcoming vs. Archived Past events with `Univ-Rwanda SB` vs. `IEEE Global / Region 8` scope indicators (`IR-02`).
   - **News and updates** (`/news`) — Verified branch announcements and documented activity recaps.
   - **Gallery** (`/gallery`) — Categorized 12-photo branch archive (`TechX Rwanda`, `Zipline Muhanga Industrial Visit`, `Campus & Joint Forums`) with keyboard-accessible lightbox preview.
3. **Innovation**
   - **Student projects** (`/projects`) — Verified student engineering initiatives and technical focus tracks (zero fabricated project entries).
   - **Research** (`/research`) — Student research literacy, IEEE Xplore / Standards guidance, andUniv-Rwanda academic research pathways.
   - **Opportunities** (`/opportunities`) — Official IEEE student competitions, awards, scholarships, fellowships, and humanitarian grants (linking to official `ieee.org` portals).
4. **Get involved**
   - **Membership** (`/membership`) — Clear side-by-side explanation of local Univ-Rwanda Student Branch participation vs. official IEEE Student Membership enrollment on `https://www.ieee.org/membership/join` (`IR-12`).
   - **Resources** (`/resources`) — Official IEEE digital tools (`IEEE Xplore®`, `IEEE Spectrum`, `IEEE Standards`, `IEEE Learning Network`, `vTools`, `CLE`).
   - **Contact us** (`/contact`) — Verified branch contact channels and inquiry workflow governed by `docs/CONTENT_GOVERNANCE.md` §4 (`IR-04`).

### 1.2 Complete Launch Route Inventory & Content-Gating Strategy

No empty or thin placeholder pages will be shipped. Detail routes (`:slug`) and secondary pages are **content-gated**:

| Route | Launch Tier | Content Gate & Launch Rule | Legacy Compatibility |
| :--- | :--- | :--- | :--- |
| `/` | **Core Launch (M1/Phase 3)** | Focused homepage built around verified Univ-Rwanda content & IEEE editorial sections (Hero, Happening, Find Your Path, Technical Focus/Innovations, Leadership preview, Membership CTA, Footer). | `#home` → `/` |
| `/about` | **Core Launch (Phase 4)** | Preserves & refines existing About, Mission, Vision & Commitments copy. | `#about` → `/about` |
| `/leadership` | **Core Launch (Phase 4)** | 6 Executive Committee roles with neutral placeholders for unverified photos/names. | `#team` → `/leadership` |
| `/communities` | **Core Launch (Phase 4)** | Uses 4-tier taxonomy (zero unverified local chapter claims). | — |
| `/events` | **Core Launch (Phase 4)** | Displays confirmed upcoming/past events; shows honest empty state when `0` upcoming events exist. | `#events` → `/events` |
| `/news` | **Core Launch (Phase 4)** | Displays verified branch updates and documented photo recaps. | `#updates` → `/news` |
| `/gallery` | **Core Launch (Phase 4)** | Backed immediately by the 12 existing branch photographs in `src/GALLERY/`. | — |
| `/projects` | **Core Launch (Phase 4)** | Presents verified engineering focus tracks & project submission call until individual student project records are approved by leadership. | — |
| `/research` | **Core Launch (Phase 4)** | Guides Univ-Rwanda students to IEEE publication/standards resources & campus research workshops. | — |
| `/opportunities` | **Core Launch (Phase 4)** | Curated official IEEE student programs (`IEEEXtreme`, scholarships, SIGHT, WIE) with verified external links. | — |
| `/membership` | **Core Launch (Phase 4)** | Local vs. global IEEE membership guide + canonical `ieee.org/membership/join` handoff. | — |
| `/resources` | **Core Launch (Phase 4)** | Curated IEEE student & branch resource directory. | — |
| `/contact` | **Core Launch (Phase 4)** | Safe interim contact view (confirmed email/campus info; live DB form enabled only after Phase 5 server controls pass staging). | `#contact` → `/contact` |
| `/search` | **Core Launch (Phase 4)** | Client-side search across verified static/published site records with accessible results & empty state. | — |
| `/privacy` & `/terms` | **Core Launch (Phase 4)** | Branch site data-handling & usage disclosures + links to official IEEE global privacy/terms policies. | — |
| `/events/:slug`, `/news/:slug`, `/projects/:slug` | **Content-Gated Expansion** | Enabled **only** when full-body article/event/project records with unique non-null `slug`s are verified and published. Until then, cards link to anchored sections on `/events`, `/news`, or `/projects` rather than thin stub pages. | — |
| `/partners` | **Deferred Expansion** | Deferred until formal partner display permissions are confirmed by Gilbert; verified ecosystem collaborations are covered within `/about` and `/communities`. | — |
| `*` (`NotFoundPage`) | **Core Launch (Phase 2)** | Useful `404` page with search input and links back to `/` and the 4 primary categories. | Unknown paths & unknown `#hashes` |

---

## 2. Routing, History, Focus & Host Rewrite Specification (`IR-01`, `IR-10`)

1. **Single Semantic Route Contract:**
   - Replace `<button onClick={() => goTo(...)}>` and CSS `.page-*` `display: none` selectors with real `<a href="/...">` (`react-router` v7 `<Link>` / `<NavLink>`).
   - **DOM Order == Visual Order:** Every view renders a single `<h1>` in natural document sequence (eliminating Flexbox `order: 0..5` from `src/App.css:84–89`).
2. **Legacy Hash Compatibility (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`):**
   - On initial entry or `hashchange` at `/`, known legacy hashes redirect via `navigate(targetPath, { replace: true })` so `Back`/`Forward` history is never trapped in a redirect loop. Unknown hashes on `/` either scroll to a matching in-page `id` or surface a non-destructive notice / fallback rather than hiding sections.
3. **Accessible Route Transitions:**
   - On route change: update `document.title` (`<Page Title> | IEEE Univ-Rwanda Student Branch`), move programmatic focus to `<main id="main-content" tabIndex={-1}>` (or `<h1>` wrapper without visible outline clutter on mouse click) so screen-reader and keyboard users start at the new view, and reset scroll position (`window.scrollTo(0, 0)` unless navigating `Back`/`Forward` or targeting a valid `#section-id`).
4. **Deployment Host SPA Rewrites (Mandatory for Deep Links):**
   - Because `BrowserRouter` requires the static host to serve `/index.html` (`HTTP 200`) for client routes (`/about`, `/events`, etc.), Phase 2 will include host rewrite configuration matching Gilbert's chosen deployment target (e.g., `public/_redirects` `/* /index.html 200` for Netlify/Cloudflare Pages, or `vercel.json` `rewrites` for Vercel) and verify deep-link refresh + `404` rendering before release.
5. **State Management Discipline (`IR-10`):**
   - Use local React state (`useState`, `useRef`, `useEffect`) for navigation drawers, search input, hero controls, audience tabs, lightbox, and contact form states. Keep shared navigation definitions and verified content catalogs in plain TypeScript modules (`src/data/`). Do **not** introduce Redux, Zustand, or external state libraries.

---

## 3. Proposed Modular Source Layout (Phase 1–2 Target)

```text
src/
├── GALLERY/                    # Preserved original photographic assets
├── team profile/               # Preserved original files (robot/watermarked files excluded from imports)
├── assets/                     # Preserved starter files
├── components/
│   ├── layout/                 # SkipLink, UtilityNav, MainHeader, NavigationDrawer, SearchDrawer, GlobalFooter, PageShell
│   ├── sections/               # Reusable homepage & interior editorial sections
│   └── ui/                     # Button, CyanDivider, SectionHeading, OverlayCard, CreamCard, OfficerCard, Breadcrumbs, AsyncState
├── data/                       # Single-source-of-truth navigation & verified static content modules
├── hooks/                      # useLegacyHashRedirect, useRouteFocusAndTitle, useScrolledHeader
├── lib/
│   └── supabase.ts             # Public anon client (null when env vars absent)
├── pages/                      # Core launch route components + NotFoundPage
├── services/                   # Explicit 4-state (unconfigured | loading | populated/empty | error) data adapters
├── styles/                     # tokens.css, base.css, layout.css, components.css
├── types/                      # Shared domain & publication-state TypeScript contracts
├── App.tsx
└── main.tsx
```

---

## 4. Supabase Backend, Publication Lifecycle & Security Architecture (`IR-04`, `IR-05`)

### 4.1 Honest Assessment of Checked-In `supabase/schema.sql` (`[SOURCE-OBSERVED]`)
1. **What `supabase/schema.sql` Currently Does:**
   - Enables RLS on `public.contact_messages`, `public.events`, and `public.updates`.
   - Defines `INSERT` policy `"Anyone can submit a contact message"` with `with check (true)` and no `SELECT` policy on `contact_messages`.
   - Defines `SELECT` policies on `events` and `updates` with `using (true)`.
2. **Why This Does NOT Establish Production Security (`[UNVERIFIED-ENV]` + Schema Gaps):**
   - **Unverified Hosted State:** Checked-in SQL does not prove what table grants (`GRANT`), active RLS policies, API settings, or keys are actually deployed in any remote Supabase project.
   - **Unvalidated Public Inserts (`IR-04`):** `with check (true)` combined with unconstrained `text not null` columns permits arbitrary payload sizes, malformed emails, and automated PostgREST spam using the public `anon` key (bypassing any client-only honeypot).
   - **Missing Publication Filter (`IR-05`):** Despite policy names referencing *"published"*, `using (true)` exposes **all** rows in `events` and `updates` (including drafts or retired items if stored there).

### 4.2 Required Phase 5 Staging Architecture (No Live Mutations in Phase 0)
Before live Supabase reads or writes are enabled in production (detailed in [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md) §§3–4):
1. **Publication State & Slugs (`events`, `updates`, future `projects`):**
   - Additive migration adding `publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'archived'))` and backfilled `slug text not null unique`.
   - Replace `using (true)` `SELECT` policies with `using (publication_status = 'published' and published_at <= now())`; restrict write/publish operations to authenticated admin roles enforced in PostgreSQL RLS.
2. **Explicit Runtime Fallback Semantics:**
   - When `supabase === null` (`unconfigured`), render dated static repository records.
   - When `supabase !== null` (`configured`) and a query succeeds with `0` rows, render an **Empty State**—never silently fall back to archived static fixtures!
3. **Server-Enforced Contact Submission Gateway:**
   - Enforce field length & format `CHECK` constraints in PostgreSQL (`name` `2..120`, `email` `5..254`, `message` `10..4000`).
   - Route public inquiries through a rate-limited **Supabase Edge Function** (revoking direct `anon` `INSERT` on `public.contact_messages`) or keep the form disabled in favor of verified institutional email until server rate limiting passes staging tests.
   - Maintain strict external handoff to `https://www.ieee.org/membership/join` for all IEEE account/membership actions (zero local credential collection).

## Phase 2 implementation mapping

The browser router, route titles, description metadata and error routes are in `src/app/routes.tsx`. `src/app/AppLayout.tsx` owns shell composition, temporary menu/search dialog state and route focus. Local content and search results share one catalog in `src/app/content.ts`. Public destinations have usable introductory content or documented activity/IEEE resource material. Individual project details, new legal policies and non-verified records remain content gated. The contact page uses published campus context and official IEEE support while inbox confirmation and Phase 5 controls remain open. Use `public/_redirects` on hosts that honor it, or replicate that fallback in the selected host configuration. See [implementation and QA handoff](PHASE_2_IMPLEMENTATION.md).

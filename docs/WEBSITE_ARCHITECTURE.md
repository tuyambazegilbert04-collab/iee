# IEEE UR-CST Student Branch — Website & Data Architecture (`Phase 0`)

**Status:** Proposed Architecture for Review prior to Phase 1–5 Execution

---

## 1. Routing & Information Architecture

### 1.1 Migration from Broken Hash Toggling to Clean SPA Routing
The existing prototype uses `window.location.hash` (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`) with broken CSS `display: none` selectors in `src/App.css`. We will introduce `react-router-dom` (`BrowserRouter`) with:
1. **Legacy Hash Redirect Hook (`useLegacyHashRedirect`)**: Automatically maps legacy `#about` → `/about`, `#team` → `/leadership`, `#events` → `/events`, `#updates` → `/news`, `#contact` → `/contact` on initial load so existing shared links continue working seamlessly.
2. **Route-Level Code Splitting (`React.lazy` + `Suspense`)**: Keeps the initial `/` bundle fast and lean while loading interior routes on demand.
3. **Scroll & Focus Restoration**: Scrolls to top (or `#anchor` target) and manages document `<title>`, `<meta name="description">`, and canonical tags per route via a lightweight `PageMeta` utility.

### 1.2 Complete Public Route Map

Every proposed route has been audited to ensure **zero empty placeholder pages**:

| Route | Page Component | Purpose & Verified Content Source | Legacy Mapping |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | 12-section institutional homepage modeled directly on `ieee.org` | `#home` |
| `/about` | `AboutPage` | Preserves & elevates full existing UR-CST story, March 10, 2023 inauguration milestone, IEEE Constitution & UR status, Mission, Vision, and 3 Strategic Commitments | `#about` |
| `/leadership` | `LeadershipPage` | Executive Committee & Branch Governance structure using verified officer roles/photos (with stock robot graphics removed and clean institutional fallbacks until missing names/photos are supplied) | `#team` |
| `/membership` | `MembershipPage` | Modeled on `ieee.org/membership/join` (sticky sub-nav, student vs professional pathways, benefits, Rwanda electronic/student membership guidance, clear distinction between local UR-CST SB participation and official `ieee.org` registration) | — |
| `/events` | `EventsPage` | Filterable upcoming & past UR-CST SB + IEEE Region 8 / Global events (Supabase `public.events` + verified branch event records) | `#events` |
| `/events/:slug` | `EventDetailPage` | Dedicated event view: schedule, venue, scope badge (`UR-CST SB` vs `IEEE Global`), photo highlights, registration/inquiry CTA | — |
| `/news` | `NewsPage` | Branch announcements, event recaps (TechX Rwanda 2026, Zipline Muhanga Industrial Visit, IEEE Day), and technical articles (Supabase `public.updates` + verified fallback entries) | `#updates` |
| `/news/:slug` | `NewsDetailPage` | Editorial article layout with breadcrumbs, category kicker, publication date, photography, and related updates | — |
| `/projects` | `ProjectsPage` | Student technical domains, prototyping showcases (IoT & Embedded Systems, AI/Software, Power & Connectivity), and call for student project submissions | — |
| `/projects/:slug` | `ProjectDetailPage` | Detailed technical showcase view with problem statement, engineering approach, and team/domain context | — |
| `/communities` | `CommunitiesPage` | Confirmed technical societies, affinity groups, and IEEE Rwanda Subsection ecosystem collaborations (clearly distinguishing active branch interest groups vs regional chapters) | — |
| `/opportunities` | `OpportunitiesPage` | Verified IEEE student opportunities: IEEEXtreme, IEEE Student Awards, Scholarships & Grants, IEEE Potentials, SIGHT humanitarian funding, Volunteering | — |
| `/resources` | `ResourcesPage` | Curated student engineering & research resources: IEEE Xplore, IEEE Standards, IEEE Spectrum, IEEE Learning Network, Center for Leadership Excellence (CLE), vTools | — |
| `/gallery` | `GalleryPage` | Full 12-photo verified branch archive (`TechX Rwanda 2026`, `Zipline Muhanga Industrial Visit`, `ComSoc & Joint Sessions`, `UR-CST Campus`) with accessible lightbox | — |
| `/partners` | `PartnersPage` | Institutional & ecosystem relationships: University of Rwanda (CST), IEEE Region 8, IEEE Rwanda Subsection, CMU-Africa IEEE SB collaboration, industry hosts (e.g., Zipline Muhanga visit) & partnership inquiry CTA | — |
| `/contact` | `ContactPage` | Supabase-connected contact & membership/event inquiry form (`public.contact_messages`), `ieeeursb@ur.ac.rw`, UR-CST Kigali campus details, and FAQ | `#contact` |
| `/search` | `SearchPage` | Site-wide search across Events, News, Projects, Communities, Opportunities, Resources, and Pages | — |
| `/privacy` | `PrivacyPage` | Branch website data-handling notice (covering `contact_messages` submissions) + official link to IEEE Global Privacy Policy (`ieee.org/security-privacy.html`) | — |
| `/terms` | `TermsPage` | Branch website usage notice, IEEE brand attribution, and link to official IEEE Site Terms & Conditions (`ieee.org/about/help/site-terms-conditions`) | — |

*(Plus a clean `NotFoundPage` `*` route styled in the IEEE design system to guide users back to `/` or `/search`.)*

---

## 2. Homepage 12-Section Blueprint (`/`)

| # | Section | IEEE Reference Pattern | UR-CST Student Branch Adaptation |
| :--- | :--- | :--- | :--- |
| **01** | **Global Utility Navigation** | Screenshot `#02` / `#04` | Official links to `IEEE.org`, `IEEE Xplore®`, `IEEE Standards`, `IEEE Spectrum`, `IEEE Students`, `IEEE Region 8`, and `Join IEEE` with `45°` cyan underline |
| **02** | **Main Institutional Header** | Screenshot `#02` / `#04` | Approved IEEE UR-CST Student Branch lockup, primary navigation, Search overlay trigger, `Join` CTA, and accessible `☰` navigation drawer (transparent over hero → white sticky on scroll) |
| **03** | **Immersive Hero** | Screenshot `#01` / `#02` | Authentic UR-CST branch photography (`TECHX1.jpg`, `INDUSTRIAL VISIT1.jpg`, `START1.jpg`, `START3.jpg`), pause/play `\|\|` toggle, `45°` bottom-right chamfer, and `#131157` + `#FFFFFF` split box: *"Advancing Technology. Empowering Students."* with `Join Our Community` & `Discover Our Activities` CTAs |
| **04** | **Happening Across Our Student Branch** | Screenshot `#01` / `#03` | `#F4F4F5` gray section with top vertical cyan connector & bottom-right `45°` chamfer; 3-column `OverlayFeatureCard` grid featuring upcoming workshops, TechX Rwanda, and industrial visits |
| **05** | **Find Your Path at IEEE** | Screenshot `#03` / `#05` | Interactive vertical tab selector + `45°` cyan line + `#131157` navy panel for 6 audiences: *Students*, *Researchers & Innovators*, *Volunteers*, *Technical Communities*, *Industry Partners*, *Prospective Members* |
| **06** | **Latest Innovations & Technical Tracks** | Screenshot `#06` | Split header (`Latest Innovations` + `EXPLORE MORE →` pill CTA) + `1.5fr 1fr 1fr` asymmetrical `#FEEECC` cream editorial cards highlighting verified branch technical focus areas & activities |
| **07** | **Technical Communities & Ecosystem** | IEEE Editorial Grid | Confirmed technical societies & regional collaborations (Computer Society, ComSoc, IES, WIE, SIGHT, Young Professionals within IEEE Rwanda Subsection / Region 8) with transparent status badges |
| **08** | **Membership & Student Opportunities** | Screenshot `#09` / `#10` | Centered editorial statement + benefits matrix + outlined pill CTAs clearly distinguishing local UR-CST Student Branch participation from official external `ieee.org/membership/join` enrollment |
| **09** | **Leadership & Executive Committee** | Institutional Profile Grid | Verified 6-role Executive Committee (`Chairman`, `Vice Chairman`, `Secretary`, `Webmaster`, `Media Lead`, `Treasurer`) using uniform `4:4.6` cards, zero stock robots, and honest placeholder badges where names/photos await confirmation |
| **10** | **Community Gallery Preview** | Editorial Photo Mosaic | Curated 6-photo preview from `src/GALLERY/` with category tags, accessible lightbox preview, and `VIEW FULL GALLERY` pill CTA |
| **11** | **Institutional Call to Action** | Screenshot `#07` upper | Deep `#131157` indigo-navy banner (*"Engineer the Future at the University of Rwanda"*) with dual CTAs (`Join IEEE as a Student` external + `Connect With Our Branch` `/contact`) |
| **12** | **Global Institutional Footer** | Screenshot `#07` lower | Vertical `#2AB5E8` cyan connector meeting full-width cyan border → `#FFFFFF` multi-column footer with UR-CST SB details, `ieeeursb@ur.ac.rw`, IEEE resources, legal links, and 2026 copyright |

---

## 3. Proposed Frontend Directory Structure

```text
src/
├── assets/                     # Clean SVG brand lockup & institutional graphics (existing files preserved until cleanup approved)
├── GALLERY/                    # Preserved existing 12 branch photos + logo.PNG
├── team profile/               # Preserved existing files (only verified human portraits imported in UI)
├── components/
│   ├── layout/
│   │   ├── GlobalFooter.tsx
│   │   ├── MainHeader.tsx
│   │   ├── NavigationDrawer.tsx
│   │   ├── PageLayout.tsx
│   │   ├── PageMeta.tsx
│   │   ├── SearchOverlay.tsx
│   │   ├── SkipLink.tsx
│   │   └── UtilityNav.tsx
│   ├── sections/
│   │   ├── CommunityGallerySection.tsx
│   │   ├── HappeningSection.tsx
│   │   ├── HeroBanner.tsx
│   │   ├── InstitutionalCtaBanner.tsx
│   │   ├── InnovationsSection.tsx
│   │   ├── LeadershipSection.tsx
│   │   ├── MembershipOverviewSection.tsx
│   │   ├── PathSelectorPanel.tsx
│   │   └── TechnicalCommunitiesSection.tsx
│   └── ui/
│       ├── AsyncState.tsx
│       ├── BrandLockup.tsx
│       ├── Breadcrumbs.tsx
│       ├── Button.tsx
│       ├── CyanDivider.tsx
│       ├── EditorialCreamCard.tsx
│       ├── EventCard.tsx
│       ├── LeadershipCard.tsx
│       ├── LightboxModal.tsx
│       ├── NewsCard.tsx
│       ├── OverlayFeatureCard.tsx
│       ├── ProjectCard.tsx
│       └── SectionHeading.tsx
├── data/                       # Verified, single-source-of-truth branch content & fallback catalogs
│   ├── branchInfo.ts
│   ├── communities.ts
│   ├── events.ts
│   ├── gallery.ts
│   ├── ieeeLinks.ts
│   ├── leadership.ts
│   ├── navigation.ts
│   ├── news.ts
│   ├── opportunities.ts
│   ├── pathways.ts
│   ├── projects.ts
│   └── resources.ts
├── hooks/
│   ├── useLegacyHashRedirect.ts
│   ├── useReducedMotion.ts
│   └── useScrolledHeader.ts
├── lib/
│   └── supabase.ts             # Preserved & strongly typed Supabase client
├── services/
│   ├── contactService.ts       # Validated insert into public.contact_messages
│   ├── eventsService.ts        # Reads public.events with fallback to src/data/events.ts
│   └── newsService.ts          # Reads public.updates with fallback to src/data/news.ts
├── pages/                      # 19 route-level page components + NotFoundPage
├── styles/
│   ├── tokens.css              # Centralized IEEE design tokens
│   ├── base.css                # Reset, typography defaults, accessibility utilities
│   ├── layout.css              # Containers, grids, angular chamfers, section spacing
│   └── components.css          # Scoped/BEM institutional component rules
├── types/
│   └── domain.ts               # Shared TypeScript interfaces for Events, News, Projects, Leadership, etc.
├── App.tsx                     # Router & top-level shell
└── main.tsx                    # Root mount
```

---

## 4. Supabase Backend & Data Integrity Architecture

### 4.1 Assessment of Existing `supabase/schema.sql`
The existing schema defines three tables with Row Level Security (RLS) enabled:
1. `public.contact_messages (id, name, email, message, created_at)` — `INSERT` allowed for `anon`/`authenticated`; `SELECT`/`UPDATE`/`DELETE` restricted (secure!).
2. `public.events (id, title, description, event_date, category, location, created_at)` — Public `SELECT` allowed.
3. `public.updates (id, title, excerpt, category, published_at, created_at)` — Public `SELECT` allowed.

### 4.2 Proposed Non-Destructive Backend Strategy (For Stakeholder Review Before Phase 5)
1. **Zero Destructive Changes:** `contact_messages`, `events`, and `updates` remain 100% backward-compatible.
2. **Graceful Hybrid Service Layer:**
   - `eventsService.ts` and `newsService.ts` query `public.events` and `public.updates` when `supabase !== null`. If Supabase is unconfigured locally or returns zero rows on a fresh instance, the services fall back cleanly to the verified UR-CST records in `src/data/` rather than showing a broken page.
   - `contactService.ts` validates inputs client-side (trimmed non-empty fields, valid email format, message `<= 5000` chars, anti-spam honeypot field ignored before DB insert) and inserts into `public.contact_messages` (with optional inquiry `subject`/category prefixed cleanly into `message` if no schema migration is applied, so it works immediately against the existing table!).
3. **Optional Additive Migration Proposal (`supabase/migrations/20261206_extend_branch_content.sql` — Pending Approval):**
   - Add nullable columns to `public.events` (`slug text unique`, `scope text default 'URSB'`, `status text default 'Planned'`, `event_time text`, `image_url text`, `registration_url text`) and `public.updates` (`slug text unique`, `body text`, `image_url text`).
   - Add `check (char_length(name) <= 200 and char_length(email) <= 320 and char_length(message) <= 5000)` constraint on `public.contact_messages` to harden against oversized payload abuse.
   - Optionally add read-only RLS-protected tables for `public.projects` and `public.leadership_members` if dynamic CMS administration is desired later.
4. **Strict IEEE Authentication Boundary:**
   - The website will **never** implement `/login`, `/register`, or password forms mimicking IEEE accounts. All official IEEE membership/account actions link directly to verified `https://www.ieee.org/membership/join` endpoints with `target="_blank" rel="noopener noreferrer"`.

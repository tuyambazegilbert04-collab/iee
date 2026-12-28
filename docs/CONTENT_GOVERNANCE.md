# IEEE Univ-Rwanda Student Branch — Content, Brand & Data Governance Policy

**Status:** Phase 0 Governance Baseline (Mandatory Pre-Implementation Policy)  
**Decision & Approval Authority:** Gilbert (Project Owner) & Branch Executive Leadership  
**Applies To:** All public routes, static content catalogs (`src/data/`), assets, and future Supabase migrations (`Phase 4`–`Phase 5`).

---

## 1. Working Institutional Identity & Branding Governance (`IR-03`)

### 1.1 Working Display Identity
Until official charter/brand artifacts are confirmed by Gilbert and Branch Leadership, all UI layouts, page titles, and legal notices must use:
- **Proposed Full Display Name:** `IEEE University of Rwanda Student Branch`
- **Proposed Short Display Name:** `IEEE Univ-Rwanda Student Branch`

### 1.2 Logo & University Seal Restrictions
1. **No Unapproved Emblem Modification (`[BRAND-RULE]`):** Per the official [IEEE Identity Guidelines — Student Branch Identifiers](https://enotice.vtools.ieee.org/attachments/download/26853#page=26), the IEEE Master Brand / Student Branch lockup must only appear in approved IEEE Master Brand Blue (`#00629B`), solid black (`#000000`), or solid white (`#FFFFFF`), with required clear space and zero redrawing, recoloring, or custom geometric modification.
2. **Status of `src/GALLERY/logo.PNG`:**
   - The checked-in raster (`1774×887` RGB PNG, `861.1 KB`) combines the circular **University of Rwanda** seal with a vertical bar and custom `"University of Rwanda | IEEE Student Branch"` text on an opaque white background.
   - Because neither documented University of Rwanda seal co-branding permission nor an official IEEE Brand Experience / vTools master vector lockup is currently checked into the repository, `logo.PNG` is **not** assumed to be the officially approved master identifier.
   - *Interim Implementation Rule:* Preserve `src/GALLERY/logo.PNG` untouched on disk. In redesigned views (`Phase 1`–`Phase 3`), render the full/short working branch identity as clean **live HTML text** until Gilbert supplies (a) the approved IEEE Student Branch vector/PNG lockup from `brand-experience.ieee.org` and (b) written confirmation if any University of Rwanda seal is co-displayed.

### 1.3 Pending Institutional Confirmations Register
| Item | Current Status | Owner | Interim Safe Fallback |
| :--- | :--- | :--- | :--- |
| Official IEEE Student Branch Name & OU Code | Unverified in repo (`2023` press coverage vs `2024` IEEE vTools notice cite different establishment stages) | Gilbert / Branch Counselor | Use proposed working name `IEEE Univ-Rwanda Student Branch` without claiming an unverified OU code or charter date. |
| Official IEEE Student Branch Master Lockup | Pending asset delivery | Gilbert | Render live-text institutional typography (`#FFFFFF` over hero, `#00629B` on white). |
| University of Rwanda Seal Co-Branding Permission | Unverified | Gilbert / Univ-Rwanda Administration | Do not deploy custom combined UR-seal lockups until confirmed. |
| Official Branch Mailbox (`ieeeursb@ur.ac.rw`) | Present in `src/App.tsx`; active ownership/routing unverified | Gilbert / Webmaster | Verify active inbox monitoring before treating `mailto:` or notification routing as live support. |

---

## 2. Content Verification & Asset Quarantine Rules (`IR-02`, `IR-03`)

### 2.1 Executive Committee & Leadership Profiles
1. **Strict Prohibition on Stock / Robot / Unverified Portraits:**
   - `src/team profile/secretary.jpeg` (`165×123` 3D robot illustration) -> **QUARANTINED** (preserved on disk; strictly excluded from public rendering).
   - `src/team profile/treasurer (2).jpeg` (`330×220` **Vecteezy-watermarked** cyborg stock image) -> **QUARANTINED** (preserved on disk; strictly excluded from public rendering).
   - `src/team profile/vice chairman.png` (`1254×1254` formal portrait with national flag lapel pin and flag backdrop) -> **HELD PENDING VERIFICATION & CONSENT** (excluded from public officer rendering until Gilbert confirms identity and consent).
   - `chairman.png`, `webmaster.jpeg`, `media lead.jpeg` -> **HELD PENDING OFFICER NAME & CONSENT CONFIRMATION** (authentic student portraits present in repo without names; confirm current term, full name, and publication consent before pairing with names).
2. **Dignified Neutral Placeholder Policy:**
   - Whenever an active officer role lacks a verified portrait, render a clean, uniform neutral silhouette/monogram placeholder (`Official Portrait Pending`).
   - Never invent officer names, academic degrees, departments, biographies, or email addresses.

### 2.2 Technical Communities Taxonomy
Every organizational unit mentioned on `/communities` or `/` must be explicitly categorized into one of four verified tiers so local charter status is never overstated:
1. **Confirmed Univ-Rwanda Student Branch Chapters:** Published *only* after formal IEEE Student Branch Chapter charter confirmation is provided by Gilbert. *(Currently: `0` confirmed in repo — none claimed.)*
2. **Confirmed Univ-Rwanda Student Branch Affinity Groups:** Published *only* after formal Affinity Group confirmation (e.g., WIE Student Branch Affinity Group if chartered). *(Currently: `0` confirmed in repo — none claimed.)*
3. **Global IEEE Technical Societies & Programs:** Official IEEE-wide communities open to student members (e.g., IEEE Computer Society, IEEE Communications Society, IEEE PES, IEEE IES, IEEE SIGHT, IEEE Young Professionals), clearly labeled as **Global IEEE Communities** linking to official `ieee.org` destinations.
4. **IEEE Rwanda Ecosystem & Academic Collaborators:** Documented regional activities visible in verified branch event photography (e.g., IEEE Rwanda Subsection, IEEE Computer Society SYP TechX Rwanda, IEEE ComSoc Rwanda sessions, joint student forums with CMU-Africa IEEE Student Branch), explicitly labeled as **Regional Ecosystem Collaborations**.

### 2.3 Events, News, Projects & Statistics
1. **Temporal Accuracy (`IR-02`):** Today's reference baseline is `December 2026`. Events dated `April 2026` and `May 2026` in `src/App.tsx` must **never** be displayed as `"Registration open"`, `"Planned"`, or `"Save the date"`. Confirmed past events are archived under `Past Events`; unconfirmed placeholder events are omitted from public views until verified.
2. **Zero Authoring Instructions in Public UI:** Internal templates (such as `.event-template` `scope: URSB | IEEE` in `src/App.tsx:124`) belong in `docs/CONTENT_GOVERNANCE.md`, never in public JSX.
3. **Zero Fabricated Metrics:** Never publish invented member counts, workshop counts, grant totals, research paper counts, or corporate sponsorships.

---

## 3. Publication Lifecycle Specification (`IR-05` — Pre-Phase 5 Contract)

Before dynamic Supabase content reads (`events`, `updates`, and any future `projects` table) are enabled in Phase 5, the data layer must enforce a strict publication lifecycle:

### 3.1 Content States
Every managed content record must carry an explicit `publication_status` enum/check constraint:
- `draft` — Work in progress; invisible to `anon` and non-admin roles.
- `published` — Approved for public display (`published_at <= now()`).
- `archived` — Historical/retired content; either excluded from active feeds (`archived` events/news moved to explicit archive queries only if `archive_visible = true`, or hidden completely when retired).

### 3.2 Database & Service Enforcement Rules
1. **Server-Enforced Visibility (PostgreSQL RLS + Table Grants):**
   - Public `anon` role is granted `SELECT` **only** where `publication_status = 'published' and published_at <= now()` (replacing the current `using (true)` policy in `supabase/schema.sql:36–42` that exposes every row indiscriminately and keeping future-dated scheduled items private).
   - `INSERT`, `UPDATE`, `DELETE`, and `publication_status` transitions require an authenticated administrative role verified via server-side RLS policies (`auth.uid()` membership in an authorized `branch_admins` table or Supabase service-role admin workflow)—**never** enforced solely through frontend UI hiding.
2. **Deterministic Slugs:**
   - Detail routes (`/events/:slug`, `/news/:slug`) are enabled **only** for records with a non-null, unique, lowercase URL-safe `slug` (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Legacy rows must be backfilled with deterministic unique slugs before making `slug NOT NULL UNIQUE`.
3. **Explicit State Separation (No Silent Stale Re-Publication):**
   - Frontend services must distinguish four explicit runtime states rather than blindly substituting static fixtures whenever `0` rows return:
     1. **`unconfigured`** (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` absent in dev/static deploy) -> Render curated, dated static branch archive (`src/data/`) clearly marked as static repository content.
     2. **`loading`** -> Accessible skeleton state (`aria-busy="true"`).
     3. **`populated` / `empty` (`supabase` configured & query succeeded with `0` rows)** -> Render an honest institutional **Empty State** (*"No upcoming events are currently scheduled"*)—**never** silently resurrect archived/static fixture events when a live production database intentionally has zero published upcoming events!
     4. **`error` (network/query failure)** -> Render non-alarming error notice with retry action and direct contact fallback.

---

## 4. Contact Submissions Security, Validation & Privacy Policy (`IR-04`)

Live public writes to `public.contact_messages` will **not** be treated as production-ready until the following server-side and operational controls are implemented and verified in staging (`Phase 5`):

### 4.1 Input Validation & Field Length Constraints (Database + Edge/Server Layer)
Client validation provides UX feedback only; PostgreSQL `CHECK` constraints (and/or a Supabase Edge Function gateway) must enforce:
- `name`: Trimmed length `2..120` characters; strip control characters.
- `email`: Trimmed length `5..254` characters (RFC 5321 limit); case-normalized (`citext` or `lower(trim(email))`); format constraint `email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'`.
- `subject` / `inquiry_type` (additive column): Restricted to allowed enum (`general`, `membership`, `events`, `partnership`, `projects`).
- `message`: Trimmed length `10..4000` characters (`char_length(trim(message)) between 10 and 4000`), preventing megabyte payload stuffing permitted by the current unconstrained `text not null` + `with check (true)` schema.

### 4.2 Spam Protection & Rate Limiting
Because a client-side honeypot field can be bypassed by direct PostgREST `POST /rest/v1/contact_messages` calls using the public `anon` key:
1. **Preferred Production Architecture:** Route contact submissions through a **Supabase Edge Function** (`/functions/v1/submit-contact`) rather than granting direct `anon` `INSERT` on `public.contact_messages`:
   - Enforces per-IP and per-email sliding-window rate limiting (e.g., max `3` submissions per IP per `15` minutes, max `10` per `24` hours).
   - Verifies server-side payload schema, origin header, and optional bot-mitigation token if authorized later (without introducing inaccessible CAPTCHAs unless approved).
   - Inserts using server-side credentials while `anon` has **zero direct table privileges** (`REVOKE ALL ON public.contact_messages FROM anon`).
2. **Interim Safe Fallback (`Phase 2`–`Phase 4` before Edge Function deployment):**
   - Keep live DB form submission disabled when server rate-limiting is unverified, and provide a transparent, reliable direct email inquiry channel once Gilbert confirms active ownership of `ieeeursb@ur.ac.rw`.

### 4.3 Access Control, Retention & Privacy Rules
- **Restricted Read Access:** `public.contact_messages` contains PII (`name`, `email`, `message`, submission timestamp). `anon` and standard `authenticated` users must have **zero `SELECT`, `UPDATE`, or `DELETE` privileges**. Only verified Branch Officers (`Chairman`, `Secretary`, `Webmaster`) mapped in an admin policy or Supabase Dashboard with MFA enabled may read inquiries.
- **Data Minimization & Retention:** Collect only name, email, inquiry category, and message (no phone numbers, student IDs, or IEEE account credentials). Retain inquiries for at most **12 months** for branch follow-up, with periodic scheduled purge of resolved messages older than 365 days.
- **User Disclosure:** Display a concise privacy notice directly above the submit button stating what data is stored, who reviews it (IEEE Univ-Rwanda Student Branch Executive Committee), and how to request deletion, linking to `/privacy` and IEEE's global privacy policy.

## Historical frozen specimen and current working identity — December 11, 2026

The exact `visual-specimen-v1.0` public artifact retains its December 6 CST-oriented working text, under its original annotated tag and resolved commit. Restoring that immutable design snapshot neither renames the current application nor verifies an official historical charter/branding permission. Current proposed university-wide identifiers remain centralized in `src/types/governance.ts`. Preserve actual CST campus/event/photo attribution where supported; do not globally reattribute historical records. Neither historic nor current working identifiers establish formal IEEE/University co-branding authorization. See [the preservation reconciliation](PHASE_5_3B_CLOSURE_AND_REMEDIATION.md#historical-artifact-versus-current-institutional-identity).

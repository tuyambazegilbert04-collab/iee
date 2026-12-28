# PHASE 5.1 — MASTER BACKEND ENGINEERING SPECIFICATION (REMEDIATED)

- **Project:** IEEE University of Rwanda Student Branch Digital Platform *(preserving accurate historical Univ-Rwanda provenance where documented)*
- **Repository & Branch:** `/home/gilbert/Documents/Project/iee` · `feat/ieee-redesign` (Baseline commit: `c7a60eb`)
- **Project Owner & Architecture Authority:** Gilbert Tuyambaze (Lead Developer & Web Architect)
- **Engineering Team:** Gilbert Tuyambaze (Approval Authority) · Codex GPT-6.2 Sol (Principal Software Engineer & Independent Architecture Reviewer) · Antigravity Gemini Carbon (Database & Backend Architecture Specialist) · GitHub Copilot (Independent Quality Assurance Engineer)
- **Document Status:** `[PROPOSED-TOKEN]` Remediated Master Backend Requirements & Functional Specification — Addressing Independent Architecture Review [`docs/PHASE_5_ARCHITECTURE_REVIEW.md`](PHASE_5_ARCHITECTURE_REVIEW.md) (`B1`–`B7`, `HP1`–`HP5`, Owner Decisions `Q1`–`Q9`, and University-Wide Institutional Scope)
- **Companion Deliverables:**
  - [`docs/PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md`](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md)
  - [`docs/PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md`](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md)
  - [`docs/PHASE_5_ARCHITECTURE_REMEDIATION.md`](PHASE_5_ARCHITECTURE_REMEDIATION.md)

---

## 1. Executive Architecture Summary, Institutional Scope & Governance Boundary

Phase 0 through Phase 4 established a verified, accessible, static-first React 19 + TypeScript 6 + Vite 8 public website aligned with `Master Visual Specimen v1.0` (`[APPROVED-SPECIMEN]`). Phase 5 specifies the dynamic backend, database authorization, unified media library, native attendance/form engine, Brevo Communication Creation Center (CCC), and unified administration dashboard.

### 1.1 Institutional Scope Correction: IEEE University of Rwanda (Whole-University Platform)

1. **University-Wide Institutional Representation:**
   - The digital platform represents **IEEE University of Rwanda** (`IEEE University of Rwanda Student Branch` / working short identifier `IEEE UR Student Branch`) across the entire University of Rwanda multi-campus / multi-college community—**not** exclusively the College of Science and Technology (Univ-Rwanda).
   - **Historical CST Attribution Preserved:** Checked-in baseline photography (`START3.jpg` Univ-Rwanda monument sign, Nyarugenge campus seminar rooms, `TECHX2.jpg` `IEEE | UR Student Branch` banner, and `START4.jpg` `University of Rwanda IEEE Student Branch` roll-up banner) and Phase 0–4 working strings (`WORKING_BRANCH_IDENTITY` in [`src/types/governance.ts`](../src/types/governance.ts)) retain accurate historical CST campus provenance where applicable without restricting membership, events, projects, forms, or leadership eligibility to a single college.
   - **Strict Prohibition on Invented College Structures (`[BRAND-RULE]` / Governance Rule 6):** Supporting university-wide participation (participants selecting their UR college/campus affiliation in forms, events hosted at Huye, Nyarugenge, Busogo, Remera, Rukara, Nyagatare, Gikondo, or Rusizi campuses, and audience segmentation by campus/academic domain) **never** authorizes inventing unchartered college-level IEEE Student Branches, chapters, or affinity groups. Formal IEEE organizational units (`confirmed_sb_chapter`, `confirmed_affinity_group`) require verified IEEE charter documentation regardless of campus.
   - **Public UI Branding Transition Rule:** Existing Phase 2–4 public display text remains untouched until an authorized frontend update aligns working display constants and official IEEE Brand Experience lockup permissions are confirmed by Gilbert.

### 1.2 Approved Requirements, Established Owner Decisions & Proposed Engineering Contracts

| Requirement / Decision Area | Disposition | Authority / Binding Contract |
| :--- | :--- | :--- |
| **Technology Stack:** React 19/TS/Vite, Supabase PostgreSQL + Auth + RLS + Edge Functions, ImageKit, IEEE Rwanda Flickr, Brevo, Vercel, GitHub | **APPROVED REQUIREMENT** | Phase 5.1 Brief §4; `ADR-001` |
| **Visual Foundation:** All public, form, check-in, email, and `/admin` interfaces use `Master Visual Specimen v1.0` (`Open Sans`, `#00629B`, `#131157`, `#00B5E2`, `#F4F4F5`) | **APPROVED REQUIREMENT** | `AGENTS.md` Rule 14; `docs/VISUAL_APPROVAL.md` (`[APPROVED-SPECIMEN]`) |
| **Canonical 5-State Runtime Contract (`AsyncResourceStatus`):** `'unconfigured' \| 'loading' \| 'empty' \| 'populated' \| 'error'` | **APPROVED REQUIREMENT** *(Canonical Correction)* | `src/types/governance.ts:26–31`; `docs/CONTENT_GOVERNANCE.md` §3.2. Configured `'empty'` (`0` published rows) and `'error'` states **never** resurrect static repository fixtures. |
| **Mandatory Intake Identity & Account-Free Public Access (`Q7` Final):** `full_name` and `email` are mandatory on all participant/institutional form and attendance submissions; anonymous attendance/feedback is prohibited; `phone` is optional by default; public visitors require **no Supabase account** | **APPROVED OWNER DECISION** | Gilbert Final Decision (`PHASE_5_ARCHITECTURE_REVIEW.md` § *Authoritative owner decisions*) |
| **Institution-Owned Email Templates & Unified Brevo Delivery (`Q2`/`Q5` Final):** **Every** authentication email (Supabase Auth invites, recovery, email changes) and application email (confirmations, tests, alerts, reminders, campaigns) uses institution-owned templates delivered through Brevo under one atomic daily quota authority | **APPROVED OWNER DECISION** | Gilbert Final Decision (`B5` Remediation) |
| **ImageKit & Flickr Media Governance (`Q6`/`Q9` Final):** Recycle-bin permanent purge is **manual only**; retain `current + 1 previous` version as pruning target while **preserving all referenced/protected versions**; **168-hour** abandoned-upload threshold; automatic eligible orphan cleanup enabled; retention settings configurable within protection invariants; **URL-based Flickr integration** as initial baseline | **APPROVED OWNER DECISION** | Gilbert Final Decision (`B4` / `HP4` Remediation) |
| **5-Role RBAC + Mandatory `aal2` MFA (`Q3`), 7-Hub `/admin` IA (`Q4`), NiCE Domain Logic Reuse (`Q1`), and Privacy Retention Schedule (`Q8`)** | **APPROVED OWNER DIRECTION** | Gilbert Final Decisions; executable SQL/Edge enforcement contracts (`B1`–`B7`) remain `[PROPOSED-TOKEN]` subject to Codex re-review |

---

## 2. Repository Baseline & Static vs. Dynamic Partition Matrix

*(Preserving the Phase 5.1 repository baseline audit of `c7a60eb` without repetition; updating only scope-affected contracts below.)*

| Website Area / Asset | Disposition | Engineering & Governance Contract |
| :--- | :--- | :--- |
| **Design Tokens, Layout Geometry, Shell & 4-Category Navigation IA** | **REMAIN STATIC IN CODE** | Locked by `Master Visual Specimen v1.0`. |
| **Developer Attribution & Profile** (`src/app/developer.ts`, `DeveloperProfileCard.tsx`, footer credit) | **REMAIN STATIC IN CODE** | Permanent owner-approved attribution (`DECISION_LOG.md`). |
| **Canonical External IEEE Global Links** (`https://www.ieee.org/membership/join`, IEEE global links) | **REMAIN STATIC IN CODE** | Prevents broken or unauthorized credential-collection links (`ADR-007`). |
| **Core Framing Copy + Governed Institutional Blocks** | **STATIC BASELINE + `site_settings` JSON BLOCKS** | Rather than inventing an unbound `institutional_blocks` table (`B2`), structured institutional settings and governed homepage/about/contact blocks live exclusively in `public.site_settings` (`key`, `category`, `value_json`, `is_public`, `publication_status`, `published_at`) validated by per-key JSON schemas. |
| **Leadership, Technical Communities, Events/Sessions, News, Gallery, Projects, Research, Opportunities, Resources** | **DATABASE-DRIVEN (5-STATE ADAPTERS)** | Governed by strict PostgreSQL RLS (`publication_status = 'published' AND published_at IS NOT NULL AND published_at <= now()`) and column-allowlisted views/RPCs (`B1`). |
| **Forms, Contact Inquiries, Event Registrations, Session Attendance & Communication Preferences** | **DATABASE-DRIVEN (EDGE-GATED WRITES)** | Account-free public submission via rate-limited Edge Functions with mandatory `full_name` + `email` (`Q7`) and verified ticket/token identity binding (`B6`). |
| **Site Search** (`/search`, `SearchDrawer`) | **HYBRID (STATIC INDEX + `SECURITY INVOKER` FTS RPC)** | Combines static route summaries with `public.search_published_content(query_text)` running as `SECURITY INVOKER` so base-table RLS and parent-visibility predicates can never be bypassed (`B1`). |

---

## 3. Remediated Dynamic Content Entity Contracts (`B1`, `B2`, University-Wide Scope)

### 3.1 Universal Publication & Visibility Invariants (`B1` Resolution)
Every publicly queryable table (`site_settings`, `leadership_terms`, `officer_profiles`, `technical_communities`, `events`, `news_articles`, `gallery_albums`, `gallery_items`, `projects`, `research_entries`, `opportunities`, `resources`) enforces:
1. **Non-Null Timestamp Constraint on Published Rows:**
   - SQL `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)` on **every** publishable table (including `site_settings` and `gallery_items`). `published_at IS NULL` is **never** permitted for `published` rows.
2. **Time-Dependent RLS Visibility:**
   - Public `anon` `SELECT` policies require `publication_status = 'published' AND published_at <= now()` (with zero `published_at IS NULL OR ...` loophole).
3. **Parent-Visibility Cascading in Child Policies:**
   - `officer_profiles` public visibility requires its parent `leadership_terms` row to satisfy `publication_status = 'published' AND published_at <= now()`.
   - `gallery_items` public visibility requires **both** the item (`publication_status = 'published' AND published_at <= now()`) **and** its parent `gallery_albums` row (`publication_status = 'published' AND published_at <= now()`) plus `media_assets.lifecycle_state = 'active'` and `media_assets.delivery_visibility = 'public'`.
4. **Public Projection Boundary (`R1`):**
   - Editorial views/search use underlying public-column grants plus strict RLS and security_invoker. Media and settings are explicit exceptions: no anonymous base-table grants; fixed-column SECURITY DEFINER RPCs get_public_media(uuid[]) and get_public_settings(text[]) execute under a restricted NOLOGIN projection role. Settings require is_public=true, published status and a non-null past timestamp. Governance/consent/private-delivery fields never enter the projection. D §3.3 defines grants, function ownership and mandatory positive/negative read tests.

### 3.2 Institutional Scope & Entity Refinements
1. **`site_settings` (Single Canonical Store for Settings & Governed Institutional Blocks — `B2`):**
   - Stores both private operational policies (`is_public = false`, e.g., `media_retention_policy`, `brevo_quota_policy`, `data_retention_policy`) and public governed blocks (`is_public = true`, e.g., `branch_identity`, `verified_contact_info`, `homepage_hero_overrides`, `campus_locations`).
   - Uses `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` alongside `key text NOT NULL UNIQUE` so `content_revisions` and `media_references` bind via typed UUID foreign-key/trigger enforcement without text-vs-UUID mismatch (`B2`).
2. **`leadership_terms` & `officer_profiles` (University-Wide Representation):**
   - Adds optional `campus_or_college text NULL` (e.g., `College of Science and Technology (CST)`, `College of Medicine and Health Sciences (CMHS)`, `College of Business and Economics (CBE)`, `College of Agriculture, Animal Sciences and Veterinary Medicine (CAVM)`, `College of Education (CE)`, `College of Arts and Social Sciences (CASS)`) on `officer_profiles` to reflect university-wide student leadership without inventing separate college branches.
   - Public view `public_officer_profiles_v` projects `portrait_media_id` **only** when `portrait_consent_status IN ('historical_owner_authorized', 'verified_consented')` and strips `user_id` and internal consent notes (`B1`).
3. **`technical_communities` (4-Tier Taxonomy Preserved Across UR):**
   - Retains `confirmed_sb_chapter`, `confirmed_affinity_group`, `global_ieee_society`, and `regional_collaboration`. Any future confirmed Student Branch Chapter or Affinity Group belongs to **IEEE University of Rwanda Student Branch** as chartered with IEEE (`charter_verified = true AND charter_reference IS NOT NULL`), never invented per-college chapters.
4. **`events` & `event_sessions` (Multi-Campus UR & Regional Scope):**
   - `event_scope` enum updated to `('IEEE UR SB', 'IEEE Region 8', 'IEEE Global')` with optional `host_campus text NULL` (e.g., `Nyarugenge Campus (CST)`, `Huye Campus`, `Busogo Campus`, `Remera Campus`, `Kigali / Regional`, `Online`) so historical CST activities retain accurate campus attribution while new events span all UR campuses.
   - Detail-page completeness check (`CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120)`) enforced consistently across `events`, `news_articles`, `projects`, and `research_entries` (`B2`).
5. **`research_entries` Non-Null Verification Evidence (`B2`):**
   - `CHECK (entry_type <> 'verified_student_publication' OR (external_url IS NOT NULL AND external_url ~ '^https://(ieeexplore\.ieee\.org|doi\.org)/'))` — eliminates the SQL `NULL` tri-state bypass identified in `B2`.

---

## 4. Remediated ImageKit & IEEE Rwanda Flickr Media Architecture (`B1`, `B4`, `Q6`, `Q9`, `HP4`)

### 4.1 Explicit Provider & Versioning Model (`B4` Resolution)
1. **Immutable Separate-File Versioning Strategy on ImageKit:**
   - Rather than mutating bytes in-place at an unpinned path (where `?v=` query strings would only bust cache to the *latest* overwritten file and destroy historical revision rendering), every upload or replacement creates a **distinct immutable ImageKit file** with its own unique `imagekit_file_id` and versioned path (`/ieee-ur/{folder}/{YYYY}/{asset_uuid}_v{version}.{ext}`).
   - Each `media_asset_versions` row permanently owns one `imagekit_file_id` and `imagekit_file_path`. `media_assets.current_version_id` points to the active version via a composite foreign key `(id, current_version_id) -> media_asset_versions(media_asset_id, id)` (`B2`).
   - Consequently:
     - Historical `content_revisions`, `email_template_versions`, `communication_campaigns`, or `email_outbox_queue` rows that pin a specific `asset_version_id` continue resolving that exact immutable `imagekit_file_path` forever until unreferenced.
     - Version replacement requires **zero** ImageKit `purgeCache` calls (preserving the `500/month` free-tier purge allowance solely for emergency takedowns!).
2. **Public vs. Private Media Delivery Boundary (`B1`, `B4`):**
   - Database RLS on `media_assets` does not protect an open ImageKit CDN URL. Therefore, `media_assets` carries an explicit `delivery_visibility text NOT NULL CHECK (delivery_visibility IN ('public', 'private_restricted'))`:
     - **`public`:** Uploaded with `isPrivateFile = false` on ImageKit **only** when intended for public website display or public email banners; still hidden from public PostgREST catalog enumeration unless referenced by a currently published public owner (`get_public_media()`, `B1`).
     - **`private_restricted`:** Any sensitive document, internal attachment, or unreviewed submission upload is uploaded to ImageKit with **`isPrivateFile = true`** (`/ieee-ur/private/...`). Direct ImageKit CDN requests to private files fail with `HTTP 403` unless accessed via a short-lived (`<= 300s`) signed ImageKit URL generated on-demand by `admin-media-imagekit` after verifying the caller's Supabase role/scope (`B4`)! Named/restricted transformations prevent unauthorized transformation probing.

### 4.2 Authoritative Owner Media Lifecycle & Retention Policy (`Q6` Final)
All retention knobs live in `site_settings['media_retention_policy']` (configurable by `ADMIN` `aal2`), governed by hard database invariants that **configuration can never override**:
1. **Recycle Bin (`trashed`) — Manual Permanent Purge Only:**
   - Moving an asset to the Recycle Bin transitions `lifecycle_state = 'trashed'` (`trashed_at = now()`). **There is NO 14-day or automatic time-based Recycle Bin purge.** Permanent deletion of a trashed asset requires an explicit manual `ADMIN` (`aal2`) purge action, and is rejected if any reference (`media_references`) still exists.
2. **Abandoned Uploads (`168 Hours` Default):**
   - `uploading` reservations expire after **`168 hours` (7 days)** by default (configurable `>= 24h`, replacing the rejected 30-minute draft window). Concurrent in-flight upload byte reservations (`declared_bytes` on `lifecycle_state = 'uploading'`) are counted against the active quota ceiling so parallel uploads cannot overshoot the `3 GB` ImageKit DAM cap (`HP4`).
   - Once past `168 hours`, `worker-maintenance` checks ImageKit by `client_upload_token` / tag, deletes any unfinalized remote file, and marks the row `'abandoned_cleaned'`.
3. **Version Retention (`Current + 1 Previous` Target with Strict Reference Override):**
   - Default target retains the **current version plus 1 immediate previous version** (`retain_previous_versions = 1`, configurable).
   - **Absolute Protection Invariant:** Older versions (`v1..v_{n-2}`) become eligible for automatic pruning **if and only if** `0` rows in `media_references` reference that `asset_version_id` (across live entities, retained `content_revisions`, `email_template_versions`, `communication_campaigns`, and non-terminal `email_outbox_queue` items). `media_references.asset_version_id` uses **`ON DELETE RESTRICT`** (never `ON DELETE SET NULL`, fixing `B4`).
4. **Automatic Eligible Orphan Cleanup (`auto_orphan_cleanup_enabled = true`):**
   - Assets uploaded exclusively as ephemeral draft/revision attachments (`auto_delete_when_unreferenced = true`) whose total reference count drops to `0` (for example, when an unapproved draft or obsolete revision is deleted) automatically enter the fenced deletion pipeline below. Standalone library uploads (`auto_delete_when_unreferenced = false`) remain in `'active'` until an officer archives or trashes them.

### 4.3 Race-Free Two-Phase Deletion Fencing Protocol (`B4` Resolution)
To eliminate the race where an asset is re-attached *after* a worker's pre-flight check while the HTTP `DELETE` to ImageKit is in flight:
1. **Phase A — Synchronous Fence Acquisition (PostgreSQL Transaction):**
   - Every reference/revision/assignment path first locks its concrete owner FOR KEY SHARE, then parent asset FOR UPDATE, then target version FOR UPDATE (D §3.5). Owner deletion obtains the conflicting owner lock and performs protected-record checks/cleanup atomically. Deletion preparation locks parent then version. Bulk mutation pre-locks existing owners and assets in deterministic order; deadlock/serialization failures retry the entire idempotent transaction.
   - `enforce_media_attachment_fence()` **rejects** any new reference attachment if `media_assets.lifecycle_state IN ('trashed', 'pending_remote_delete', 'purged', 'abandoned_cleaned')` OR `media_asset_versions.lifecycle_state IN ('pending_remote_delete', 'purged')`.
   - Conversely, `prepare_media_deletion()` locks the asset/version `FOR UPDATE`, verifies `0` rows exist in `media_references` for that target (and `provider = 'imagekit'`), transitions the **target's** state atomically to **`'pending_remote_delete'`** (an old-version prune fences that version only; whole-asset deletion fences parent/all versions), and inserts a `media_deletion_queue` job **within the same transaction**.
   - Once committed in `'pending_remote_delete'`, **no concurrent transaction can ever re-attach that asset/version**!
2. **Phase B — Leased External I/O & Crash Recovery (`worker-queues`):**
   - Claims `media_deletion_queue` rows using `FOR UPDATE SKIP LOCKED` with a bounded lease (`locked_until = now() + interval '2 minutes'`, `lease_token = gen_random_uuid()`).
   - Calls ImageKit `DELETE /v1/files/{imagekit_file_id}` **outside** any open PostgreSQL transaction.
   - Treats `HTTP 204` and `HTTP 404` (file already deleted on a prior attempt whose DB commit dropped) identically as remote deletion success, then records `status = 'completed'` and `lifecycle_state = 'purged'`.
   - `provider IN ('flickr', 'static_repo')` is blocked by a `CHECK` constraint from ever entering `media_deletion_queue`.

### 4.4 IEEE Rwanda Flickr URL-Based Initial Integration (`Q9` Final, `HP4`)
- **Initial Launch Approach (`URL-Based Ingestion + Verified Provenance`):**
  - Per Gilbert's final decision and Flickr's Pro account requirement for issuing *new* API keys, Phase 5 launches with **URL-based Flickr integration** (`admin-media-flickr` Edge Function) requiring **zero Flickr API key**.
  - Officers paste an official **IEEE Rwanda Flickr** photo URL (`https://www.flickr.com/photos/ieeerwanda/{photo_id}/...`) or set of photo URLs (with optional album grouping metadata).
  - The Edge Function validates strictly that the canonical URL owner path belongs to `/photos/ieeerwanda/` (rejecting arbitrary third-party Flickr accounts), fetches Flickr's keyless public oEmbed endpoint (`https://www.flickr.com/services/oembed/?format=json&url=...`), verifies `author_url` matches IEEE Rwanda, extracts canonical static image dimensions/URLs (`live.staticflickr.com`), records `source_page_url`, `attribution_credit` (`IEEE Rwanda`), and explicit reuse-permission confirmation, and stores `bytes = 0`.
  - **Honest Capability Boundary (`HP4`):** Keyless oEmbed resolves individual photo embeds/metadata reliably; it **does not** enumerate full multi-page Flickr album photo lists automatically. If IEEE Rwanda later supplies an authorized `FLICKR_API_KEY`, optional automated `flickr.photosets.getPhotos` album sync activates behind an explicit feature flag without schema changes.
  - **Broken External CDN Tolerance:** Public `<ImageFrame>` rendering for `provider = 'flickr'` includes a graceful fallback card (`"Photograph hosted on IEEE Rwanda Flickr — view original on Flickr ↗"`) if an external CDN image is ever withdrawn upstream.

---

## 5. Remediated Native Attendance & Identity Assurance Architecture (`B6`, `Q1`, `Q7`)

*(Preserving the §5.1 forensic audit of `Nice_at-main.zip` and Gilbert's confirmed `Q1` reuse authorization.)*

### 5.1 Honest Attendance Identity Assurance & Anti-Impersonation Model (`B6` Resolution)
Self-entering an email address on a shared QR form does **not** prove identity or prevent a remote person from typing a classmate's email and corrupting `event_registrations` conversion metrics. Without requiring visitors to create Supabase accounts (`Q7`), Phase 5 separates **walk-in unverified check-in** from **cryptographically verified registrant check-in** across three explicit assurance modes per `event_session`:

1. **Mode A — Personal Registration Check-In Pass (`checkin_policy = 'registered_ticket_required'` or Verified Registrant Fast-Track in `'hybrid_ticket_and_walkin'`):**
   - When a participant registers for an `event` (and confirms their email if `require_email_confirmation = true`, or receives their registration confirmation email at their inbox), `event_registrations` issues a **unique, non-guessable 256-bit personal check-in capability token** (`checkin_pass_token_hash`, delivered as a personal QR code + 8-character human-readable lookup reference (the short reference is not proof) in their Brevo confirmation email).
   - Scanning the room's session QR (`/attend/:session_token`) lets registrants scan/enter their personal pass (or officers scan the registrant's personal QR pass). Because possession of the inbox-delivered pass proves control of that registration email, **only** pass-verified or officer-verified check-ins set `identity_assurance = 'ticket_verified'` (or `'officer_verified'`) and bind `attendance_records.registration_id`!
2. **Mode B — Account-Free Walk-In QR Check-In (`checkin_policy = 'open_walkin'` or walk-in branch of `'hybrid_ticket_and_walkin'`):**
   - Walk-in attendees without a prior registration ticket submit mandatory `full_name` and `email` (plus optional `phone` and configured session fields).
   - **Impersonation Guard:** If the submitted normalized email matches an existing `confirmed` `event_registrations` row for the parent event, the server **refuses** to silently claim that registration solely from raw email text! Instead, it either:
     - Prompts the attendee to enter the 6-digit one-time verification code or full inbox-delivered personal pass (proving inbox ownership in `<15s` with zero account creation), **OR**
     - Allows an on-site officer to verify and check them in (`identity_assurance = 'officer_verified'`).
   - Pure walk-ins (no matching registration) are recorded with `identity_assurance = 'self_asserted_walkin'` and `registration_id = NULL` (optionally queuing a post-check-in confirmation/verification link). Analytics report `'ticket_verified'` / `'officer_verified'` attendance distinctly from `'self_asserted_walkin'` so assurance is never overstated!
3. **Honest Role of Optional Rotating Projector QR:**
   - `session_qr_tokens` defaults to `static_window` (revocable SHA-256 hashed token bounded by `attendance_opens_at`..`attendance_closes_at`). Optional `rotating_projector` mode (short-lived step codes displayed in the lecture hall) narrows the time window for remote link forwarding in casual sessions, and is explicitly documented as a **forwarding-window reducer, not cryptographic proof of physical presence**.

### 5.2 Canonical Input, Proof Admission and Abuse Controls (`R4`)
- Apply canonical lower(btrim(email)) and validated phone normalization server-side. Mandatory full_name/email and default-optional phone remain Q7 requirements; no visitor Supabase account is required.
- D §5.4 is the binding proof contract: CSPRNG 256-bit personal passes with generation/expiry/revocation, short references as lookup only, HMAC-protected six-digit OTPs, purpose/session/registration-bound challenge flows, atomic single consumption and per-session attendance idempotency. The server derives assurance; public clients cannot assert verification.
- Configurable issue/resend/cumulative verification limits, generic responses and a separate OTP anti-abuse cap apply before every P0 mail reservation. Replacements never reset the cumulative attempt budget. Incorrect attempts commit their rate-limit accounting; a valid challenge's consumption and attendance insertion commit or roll back together.
- Session/QR/registration/challenge locks and revalidation serialize admission with revocation and policy changes. Email-only mode permits shared provided phone numbers; strict mode uses a server-maintained enforce_phone_uniqueness flag in the partial unique index. Switching policy locks and reconciles active rows, rejecting conflicting data without deleting it. Full SQL/API contracts and T-R4 are in D §5.4 / P §4.

---

## 6. Remediated Unified Form Creation Center & PII Lifecycle (`Q7`, `Q8`, `HP1`, `HP3`)

### 6.1 Mandatory Identity & Hardened Schema Validation (`Q7` Final, `HP1`)
1. **Zero Anonymous Intake (`allow_anonymous` Removed):**
   - Per Gilbert's final `Q7` decision, `forms.allow_anonymous` is **removed**. Every form version schema (`contact_inquiry`, `event_registration`, `session_attendance`, `membership_interest`, `volunteer_application`, `project_submission`, `research_contribution`, `event_feedback`, `newsletter_subscription`, `general_institutional`) **must** contain visible, required `full_name` (`short_text`, `2..160` chars) and `email` (`email`, `5..254` chars) fields.
   - Both the form builder UI and a PostgreSQL `BEFORE INSERT OR UPDATE` validation function `public.validate_form_schema_json(schema_json)` reject any draft or published `form_versions` row that omits, hides, or marks optional `full_name` or `email`, violates bounded limits (`<= 12` sections, `<= 40` fields, `<= 50` options/field, `<= 64 KB` schema JSON, `<= 64 KB` submission payload), or defines invalid/cyclic conditional controllers (`HP1`).
2. **University-Wide Affiliation Options:**
   - Starter templates for registration, attendance, membership interest, volunteer, and project forms replace CST-only affiliation assumptions with University of Rwanda college/campus selectors (*UR — CST*, *UR — CMHS*, *UR — CBE*, *UR — CAVM*, *UR — CE*, *UR — CASS*, *Other University / Institution*, *IEEE Professional / Guest*) alongside department/school and year of study.
3. **Token Semantics & Shared-Device Browser Draft Safety (`HP1`):**
   - Public published forms use readable `slug` (`/forms/:slug`). Optional `unlisted_access_token_hash` (`SHA-256`, revocable) gates unlisted internal forms (`visibility = 'unlisted_token'`) so bearer capabilities are never stored in plaintext.
   - **No Silent 7-Day PII Persistence on Shared Devices:** Browser draft recovery defaults to tab-scoped `sessionStorage` (cleared automatically when the tab closes); persistent `localStorage` recovery (`24h` max) activates **only** if the respondent explicitly checks *"Remember my unfinished draft on this personal device"*, and is completely disabled on `/attend/:token` check-in flows.

### 6.2 Comprehensive PII Erasure, Redaction & Backup Re-Application (`Q8` Final, `HP3`)
To ensure retention rules (`12m` post-resolution for `/contact` and unaccepted project/volunteer submissions; `24m` for identifiable registrations, attendance, and feedback; `30d` post-event for dietary/accessibility notes) do not leak mandatory intake PII in secondary JSON columns or audit/backup tables:
1. **Resolution-Anchored Contact Expiry:**
   - `form_submissions` tracks explicit `resolved_at timestamptz NULL`. When `review_status` transitions to `'resolved'`, `'declined'`, or `'spam_quarantined'`, a trigger sets `resolved_at = now()` and computes `retention_expires_at = now() + interval '12 months'` (with an absolute `24-month` fallback ceiling from `submitted_at` if left unresolved).
2. **Cross-Table Deterministic PII Redaction (`public.scrub_expired_pii()`):**
   - At `retention_expires_at`, the maintenance transaction scrubs PII across **every** linked surface:
     - `form_submissions`: `submitter_name = '[REDACTED]'`, `submitter_email = NULL`, `reviewer_notes = NULL`, strips PII keys (`full_name`, `email`, `phone`, `accommodation_note`, `ieee_member_id`, free-text contact fields) from `responses_json` while retaining non-identifying categorical aggregate keys (`campus`, `year_of_study`, `overall_rating`), and sets `anonymized_at = now()`.
     - `attendance_records` & `attendance_corrections`: `full_name = '[REDACTED]'`, `email = NULL`, `phone_normalized = NULL`, `custom_responses_json` PII keys stripped, and `attendance_corrections.before_json` / `after_json` redacted to field-name diff metadata (`{"redacted_fields": ["full_name"]}`) so immutable audit rows never hoard erased PII (`HP3`)!
     - `email_outbox_queue` & `internal_notifications`: `rendered_html` / `rendered_text` bodies purged after `30 days`; `recipient_email` and `recipient_name` scrubbed after `90 days` (retaining only aggregate campaign counters).
     - `content_revisions`: Holds **only** public editorial entity snapshots (`events`, `news`, `projects`, `communities`, `site_settings`) — never `form_submissions` or private PII.
3. **Write-Ahead Off-Site Erasure (`R5`):**
   - D §§6.2–6.4 are the authoritative recovery contract. Erasure prepares an immutable target manifest in SQL, commits, obtains a signed durable receipt for an age-encrypted append-only entry in a separate private GitHub recovery journal, then applies redaction in a second SQL transaction. No remote HTTP occurs inside either transaction. A request is not acknowledged complete until both journal durability and application commit exist. Pending records are quarantined; failures retry idempotently.
   - The manifest covers UUID and legacy bigint keys, raw/quarantined source copies, linked notifications/free text, corrections, proof-bearing mail and other inventoried copies. Identifiers are restricted linkable metadata; no claim of inherent anonymity is made. Automatic retention follows the same protocol.
   - Restore remains isolated until the current independent journal head/chain and custody high-water checkpoint are verified, every authorized intent and applicable retention rule are replayed, and authorization/queue safety tests pass. A ledger from the older DB dump is never substituted. Retain tombstones for the life of every affected restorable backup/export, not merely the regular artifact window.

---

## 7. Remediated Brevo Communication Architecture & CCC (`B5`, `HP2`)

### 7.1 Single Atomic Brevo Quota Authority Across Auth + All App Channels (`B5` Resolution)
1. **Eliminating Direct Unaccounted Supabase Auth SMTP (`B5`):**
   - Configuring Supabase Auth directly against `smtp-relay.brevo.com` is **rejected** because this direct route would bypass the shared reservation boundary; approved institution-owned templates and routing are mandatory regardless of SMTP customization capabilities.
   - Instead, Supabase Auth is configured to use the **Supabase Auth `Send Email` HTTPS Hook** pointing to Edge Function `auth-send-email-hook` (authenticated via standard Webhooks HMAC secret `SEND_EMAIL_HOOK_SECRET`).
   - For each enabled Auth action/notification proven to use the approved delivery path (D §5.3 coverage matrix and G-R3 capability gate):
     1. `auth-send-email-hook` selects the corresponding **institution-owned, approved IEEE University of Rwanda template** (`email_template_versions` in category `'auth_security'`).
     2. Atomically reserves **one P0 unit per actual recipient delivery**, all recipients together (two for secure email change where configured), through reserve_delivery_envelope; this transaction uses the **`P0_CRITICAL`** bucket in `public.email_daily_quota_ledger` (keyed by Brevo's canonical UTC reset day `quota_date_utc = (now() AT TIME ZONE 'UTC')::date`).
     3. Dispatches **immediately** to Brevo `/v3/smtp/email` while the short-lived OTP / `token_hash` is fresh (never parking short-lived Auth tokens in a multi-hour delayed queue where credentials could expire before delivery!), and **never** persists Auth/OTP secrets in rendered bodies, subjects, headers, traces, errors, webhook payloads or database/log fields (recording only scrubbed metadata `template_slug`, `recipient_email_masked`, `provider_message_id`, and `delivery_status`).
2. **Unified Daily Budget & Consistent Allocation (`300 / day` Free Tier, UTC Reset Boundary):**
   - Reconciles all prior `150` vs `140` and UTC vs Kigali discrepancies (`B5`):
     - **Canonical Reset Boundary:** `00:00:00 UTC` (`02:00:00 Africa/Kigali`), with the owner-approved 290 standard ceiling / 300 P0 emergency ceiling. Verify actual account accounting/reset behavior before activation; unresolved prior-day deliveries consume conservative carry-over allowance under D §5.3, not a fresh unaccounted pool.
     - **`P0_CRITICAL` (`50 / day` dedicated floor):** Supabase Auth Hook emails, admin invitations, security/role alerts, critical storage/backup alerts, double-opt-in & check-in verification codes. *(Only `P0` may dip into the final `10-email` `290..300` emergency reserve; if `300/300` is genuinely exhausted upstream, `auth-send-email-hook` returns an explicit typed `503 QUOTA_EXHAUSTED` error surfaced honestly in the admin UI rather than claiming guaranteed delivery).*
     - **`P1_TRANSACTIONAL` (`100 / day` floor; max cumulative `P0+P1 <= 150` reserved):** Contact acknowledgments, 1:1 officer inquiry replies, event registration passes, attendance confirmations, application status decisions.
     - **`P2_SCHEDULED_REMINDER` + `P3_CAMPAIGN_NEWSLETTER` (`140 / day` shared cap):** Pre-event reminders, test emails (`[TEST]` counts against the initiator's rate limit **and** the atomic daily ledger!), and bulk newsletters. Recipients exceeding `140/day` are deterministically scheduled for `06:00 UTC` (`08:00 Africa/Kigali`) on the next UTC day.
   - **Prohibition on Unaccounted Direct Sends:** The Brevo API key is restricted exclusively to the Supabase Edge runtime (`auth-send-email-hook`, immediate attendance-OTP sender and `worker-queues`), all using the internal reserve_delivery_envelope transaction, which alone calls the quota primitive claim_brevo_quota_units which serializes against the `email_daily_quota_ledger` row (`SELECT ... FOR UPDATE`). If a Brevo HTTP call times out with an unknown outcome, the reserved unit remains conservatively counted (`status = 'unknown_pending_reconcile'`) until reconciled via Brevo webhook/message-event lookup rather than double-spending or blindly retrying duplicate sends (`B5`, `HP2`).
3. **Scoped Suppression Separation (`B5`):**
   - `email_suppressions` distinguishes **hard transport blocks** (`hard_bounce`, `spam_complaint`, `manual_block` — suppressed across bulk and automated mail to protect domain reputation) from **marketing opt-out** (`communication_contacts.marketing_consent_status = 'unsubscribed'`). Unsubscribing from newsletters (`P3`) **never** blocks user-initiated `P0` security/auth emails or `P1` registration passes/transactional replies explicitly requested by that person!

### 7.2 Hardened CCC Templates, Sanitization & Declarative Automations (`HP2`)
1. **Context-Aware Interpolation, Final-Output Sanitization & Strict Preview CSP:**
   - Dynamic variables are typed by context: text variables (`{{first_name}}`, `{{event_title}}`) undergo HTML entity escaping; URL variables (`{{action_url}}`, `{{unsubscribe_url}}`, `{{preferences_url}}`) must pass strict `https://` origin allowlist parsing (`new URL(...)`, rejecting `javascript:`, `data:`, `vbscript:`, CRLF header injection) before attribute insertion.
   - Final compiled HTML is sanitized **after** template assembly, stripping `<script>`, `<iframe>`, `<form>`, `<meta http-equiv>`, `@import` external stylesheets, and third-party `<img>` URLs outside the approved ImageKit / institutional domain allowlist.
   - Preview `<iframe sandbox="" referrerPolicy="no-referrer">` injects `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https://ik.imagekit.io https://live.staticflickr.com data:;">` so previewing a draft cannot trigger arbitrary external network beacons (`HP2`).
2. **Unified Automation Contract & Durable Step Execution (`HP2`):**
   - Reconciles M §7.2 and D §2.7 to one exact enum contract:
     - **`trigger_type`:** `'form.submitted'`, `'event_registration.confirmed'`, `'event_registration.waitlisted'`, `'attendance.checked_in'`, `'event.offset_minutes'` *(supports `-1440` for 24h pre-event reminder and `+1440` for 24h post-event feedback request)*, `'submission.status_changed'`, `'system.quota_threshold_crossed'`.
     - **`action_type`:** `'send_approved_template_version'` *(pins explicit `template_version_id`, never an unapproved draft)*, `'notify_admin_role'`, `'route_submission_queue'` *(assigns a submission's triage queue tag/assignee in `form_submissions.assigned_reviewer_id` — **never** mutates `user_role_assignments` RBAC!)*.
   - Delayed steps materialize into `public.automation_executions` with `UNIQUE (workflow_id, correlation_key)` so rescheduling or cancelling an event cancels pending execution rows cleanly and worker retries can never enqueue duplicate emails.

---

## 8. Unified Administration Dashboard & Scope-Aware Permissions (`B3`, `Q3`, `Q4`)

- **7-Hub Navigation Confirmed (`Q4`):** *1. Overview (`/admin`)* · *2. Public Website (`/admin/website`)* · *3. Events, Attendance & Gallery (`/admin/events`)* · *4. Forms & Submissions (`/admin/forms`)* · *5. Communications — CCC (`/admin/communications`)* · *6. People & Access (`/admin/people`)* · *7. Analytics, Audit & Settings (`/admin/system`)*.
- **Deterministic Resource Scoping for `COORDINATOR` & `EDITOR` (`B3`):**
  - `ADMIN`, `APPROVER`, and `VIEWER` hold branch-wide read scope according to their role capabilities.
  - `COORDINATOR`s access only events, sessions, registrations, attendance rosters, and event-linked form submissions where `created_by = auth.uid()` OR an explicit assignment row exists in `public.staff_resource_assignments` (`user_id`, `resource_type`, `resource_id`), preventing cross-event PII browsing (`B3`).
- **Pre-Implementation Visual Gate Preserved:** Zero `/admin` UI implementation occurs until Gilbert approves the Phase 5.3 Dashboard Visual Specimen built strictly on `Master Visual Specimen v1.0`.

---

## 9. Principal Architectural Risks & Remediated Mitigations

| ID | Risk Description | Severity | Remediated Architectural Mitigation |
| :--- | :--- | :--- | :--- |
| **R-01** | **Parallel Auth & Campaign Sends Breaching Brevo 300/day Limit** | **High** | Supabase Auth `Send Email` HTTPS Hook + all Edge senders serialize through `claim_brevo_quota_units()` on `email_daily_quota_ledger` (`UTC` day); `140/day` `P2+P3` spillover cap; honest `503` UI feedback if emergency ceiling hits `300`. |
| **R-02** | **Media Deletion / Attachment Race or Pinned-Version Destruction** | **High** | Immutable separate-file ImageKit versions; `ON DELETE RESTRICT` on `asset_version_id`; transactional `FOR UPDATE` fencing to `'pending_remote_delete'` rejecting concurrent attachments; manual-only Recycle Bin purge; `isPrivateFile` + signed URLs for restricted files. |
| **R-03** | **Supabase 500 MB Limit, Inactivity Pause & Free-Tier Recovery Exposure** | **High** | Zero `bytea` binaries; 30–90d queue HTML scrubbing; age public-key encryption before backup upload, an operations-host watchdog outside Supabase/backup workflow, and a separately durable write-ahead erasure journal replayed during isolated restore (D §§6.2–6.4), and graceful 5-state `'error'` UI if paused. |
| **R-04** | **Registrant Impersonation via Shared QR + Known Email** | **High** | Inbox-delivered `checkin_pass_token_hash` (or 6-digit email verification code / officer verification) required before linking `attendance_records.registration_id` (`ticket_verified` vs `self_asserted_walkin`). |
| **R-05** | **XSS / Network Beacons in CCC Previews or Stale PII in Audit/Backups** | **High** | Post-interpolation HTML/URL sanitization + CSP-locked `<iframe sandbox="">`; resolution-anchored retention scrubbing across JSON/correction snapshots + `pii_erasure_ledger` replay on restore. |

---

## 10. Authoritative Owner Decisions Ledger & Pre-Implementation Verification Prerequisites

All nine product-direction questions (`Q1`–`Q9`) are **closed and established by Gilbert Tuyambaze** (zero unresolved product-direction questions remain):

| ID | Established Owner Decision (Binding) | Pre-Implementation Technical Verification Prerequisite (Phase 5.2–5.7 Gate) |
| :--- | :--- | :--- |
| **`Q1`** | Selective domain-logic reuse from `Nice_at-main.zip` (`b06abef5...`) authorized (zero NiCE data, credentials, or branding). | Record signed provenance note in `docs/DECISION_LOG.md` prior to Phase 5.4 code commit. |
| **`Q2`** | Official branch `Reply-To` mailbox and Brevo verified sender domain/templates required for all Auth + app mail. | Verify live inbox monitoring + Brevo `SPF`/`DKIM`/`DMARC` DNS authentication & Supabase `Send Email` Hook availability on staging project. |
| **`Q3`** | 5-role RBAC (`ADMIN`, `APPROVER`, `EDITOR`, `COORDINATOR`, `VIEWER`) with mandatory TOTP MFA (`aal2`) for `ADMIN` & `APPROVER`. | Execute negative SQL RLS tests proving `aal1` rejection, scoped `COORDINATOR` isolation, and last-admin deletion/deactivation lock. |
| **`Q4`** | 7-hub `/admin` IA approved across whole-university **IEEE University of Rwanda** scope (preserving historical CST attribution). | Obtain Gilbert's sign-off on Phase 5.3 static visual specimen before building `/admin` React views. |
| **`Q5`** | Brevo `300/day` UTC budget (`290` standard ceiling: `50` `P0`, `100` `P1`, `140` `P2+P3` auto-spillover; `10` `P0`-only emergency reserve). | Load-test concurrent `claim_brevo_quota_units()` calls and timeout reconciliation in staging. |
| **`Q6`** | Manual-only Recycle Bin purge; `current + 1` version target (protected/referenced versions always preserved); `168h` abandoned upload window; auto eligible orphan cleanup enabled; configurable settings. | Verify ImageKit `isPrivateFile` + signed URL delivery and post-preflight attachment rejection under concurrent locking. |
| **`Q7`** | Mandatory `full_name` + `email` on all intake; zero anonymous attendance/feedback; `phone` optional by default; zero visitor Supabase account required. | Verify schema validator rejects forms missing mandatory `full_name`/`email` and rejects unverified registration claiming. |
| **`Q8`** | Retention: `12m` post-resolution (`/contact` & unaccepted submissions), `24m` (registrations/attendance/feedback before PII redaction), `30d` post-event (accommodation notes). | Rehearse `scrub_expired_pii()` across JSON/corrections and `pii_erasure_ledger` replay after clean DB restore. |
| **`Q9`** | Keyless URL-based IEEE Rwanda Flickr photo integration as initial baseline (optional API key album sync later). | Confirm Vercel plan institutional eligibility (`Hobby` vs `Pro`/Nonprofit terms) and Flickr oEmbed owner-URL validation in staging. |


### Direct remediation authority and verification boundary — 2026-12-07

GPT authored the targeted R1–R5 corrections at Gilbert’s direction. D §§3.3/3.5/5.3/5.4/6.2–6.4 and P §4 define the normative contracts/tests; no SQL or provider operation has been executed. The 45-table public model, four canonical archive tables plus explicitly retained transitional originals, Q1–Q9, university-wide IEEE University of Rwanda scope, ImageKit/Flickr split, Brevo-only institution-owned mail, NiCE adaptation and administration visual/permission gates remain preserved. Antigravity’s targeted independent verification and Gilbert’s authorization are required before Phase 5.2; this authoring work is not independent approval.

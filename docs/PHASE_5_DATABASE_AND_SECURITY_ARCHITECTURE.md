# PHASE 5.1 — DATABASE, AUTHORIZATION & SECURITY ARCHITECTURE (REMEDIATED)

- **Project:** IEEE University of Rwanda Student Branch Digital Platform *(preserving historical Univ-Rwanda provenance)*
- **Repository & Branch:** `/home/gilbert/Documents/Project/iee` · `feat/ieee-redesign` (Baseline commit: `c7a60eb`)
- **Document Status:** `[PROPOSED-TOKEN]` Remediated PostgreSQL Schema, Referential Integrity, Executable RLS/MFA Contracts, Edge Function Boundaries, Quota/Deletion Fencing & Safe Migration/Recovery Architecture — Addressing [`docs/PHASE_5_ARCHITECTURE_REVIEW.md`](PHASE_5_ARCHITECTURE_REVIEW.md) (`B1`–`B7`, `HP1`–`HP5`)
- **Companion Deliverables:**
  - [`docs/PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md`](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md)
  - [`docs/PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md`](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md)
  - [`docs/PHASE_5_ARCHITECTURE_REMEDIATION.md`](PHASE_5_ARCHITECTURE_REMEDIATION.md)

---

## 1. Audit of Existing `supabase/schema.sql` & Collision-Safe Migration Strategy (`B7`)

### 1.1 Forensic Audit & Safe Cutover Disposition (`[SOURCE-OBSERVED]` → `[PROPOSED-TOKEN]`)

| Legacy Object (`supabase/schema.sql`) | Observed Definition | Defects (`IR-04`, `IR-05`, `B7`) | Collision-Safe Migration Disposition (`B7` Resolution) |
| :--- | :--- | :--- | :--- |
| `public.contact_messages` | `id bigint`, unconstrained `name`, `email`, `message`, `created_at`; RLS `INSERT with check (true)`. | Unbounded payload stuffing, bypassable client honeypot, disconnected from Unified Form Engine. | **Step 1 (`0001`):** `REVOKE ALL FROM anon, authenticated`, `DROP POLICY`, preserve **100% of rows** verbatim into `legacy_archive.contact_messages_raw` with SHA-256 row checksums, record mapping in `legacy_archive.id_mappings`, backfill classified rows into `public.form_submissions`, and rename/retire `public.contact_messages` only after count + checksum reconciliation passes. |
| `public.events` | `id bigint`, `title`, `description`, `event_date date`, `category`, `location`, `created_at`; RLS `SELECT using (true)`. | **Name & PK Type Collision (`B7`):** Existing `public.events` uses `bigint`, which would collide if a new UUID `public.events` table were created before renaming! Also exposes drafts via `using (true)`. | **Step 1 (`0001`, BEFORE creating UUID `public.events`):** `REVOKE ALL FROM anon, authenticated`, `DROP POLICY`, copy **100% of rows** into `legacy_archive.events_raw`, and move/rename it to `legacy_archive.events_v0_table` using separate `SET SCHEMA` and `RENAME` statements (only when `id` column data_type is `bigint`). **Step 2 (`0004`):** Create UUID-keyed `public.events`, backfill mapped rows via `legacy_archive.id_mappings` (`legacy_table = 'events'`, `legacy_bigint_id -> new_uuid`) with `publication_status = 'draft'` until verified. |
| `public.updates` | `id bigint`, `title`, `excerpt`, `category`, `published_at date`, `created_at`; RLS `SELECT using (true)`. | Exposes unpublished/future rows; lacks `slug`, `timestamptz`, and revision tracking. | **Step 1 (`0001`):** `REVOKE ALL`, `DROP POLICY`, copy **100% of rows** into `legacy_archive.updates_raw`, map via `legacy_archive.id_mappings` into `public.news_articles` (`publication_status = 'draft'`), and move/rename `public.updates` to `legacy_archive.updates_v0_table` after count/checksum verification. |

### 1.2 Exact Reconciled Schema Inventory (`45` Public Tables Across 7 Domains + `legacy_archive`)
Per GPT's table-enumeration audit, all domain headings, ER relationships, and numbered table specifications below match **one exact `45`-table inventory** in `public` (plus `4` restricted preservation tables in `legacy_archive`), with zero phantom tables (`institutional_blocks` and `communication_preferences` are consolidated into `site_settings.value_json` and `communication_contacts.topic_preferences`, fixing `B2`):

| Domain | Exact Table Count (`public`) | Exact Table Names |
| :--- | :---: | :--- |
| **A. Identity, Scoped Access & Leadership** | **6** | `user_profiles`, `user_role_assignments`, `staff_resource_assignments`, `admin_invitations`, `leadership_terms`, `officer_profiles` |
| **B. Institutional Content & Revisions** | **8** | `site_settings`, `technical_communities`, `news_articles`, `projects`, `research_entries`, `opportunities`, `resources`, `content_revisions` |
| **C. Unified Media Library & Gallery** | **5** | `media_assets`, `media_asset_versions`, `media_references`, `gallery_albums`, `gallery_items` |
| **D. Events, Sessions, Registrations & Attendance** | **7** | `events`, `event_sessions`, `session_qr_tokens`, `event_registrations`, `attendance_email_challenges`, `attendance_records`, `attendance_corrections` |
| **E. Unified Form Creation Center** | **3** | `forms`, `form_versions`, `form_submissions` |
| **F. Communications (CCC), Automations & Inbox** | **8** | `communication_contacts`, `email_suppressions`, `email_templates`, `email_template_versions`, `communication_campaigns`, `automation_workflows`, `automation_executions`, `internal_notifications` |
| **G. Quotas, Queues, Rate Limits, Erasure & Audit** | **8** | `email_daily_quota_ledger`, `email_outbox_queue`, `media_deletion_queue`, `api_rate_limits`, `provider_quota_snapshots`, `external_api_cache`, `pii_erasure_ledger`, `audit_activity_logs` |

**Canonical Count Verification (`45` `public` tables):**
`6 (A) + 8 (B) + 5 (C) + 7 (D) + 3 (E) + 8 (F) + 8 (G: email_daily_quota_ledger, email_outbox_queue, media_deletion_queue, api_rate_limits, provider_quota_snapshots, external_api_cache, pii_erasure_ledger, audit_activity_logs) = 45 public tables` (+ `4` `legacy_archive` preservation tables: `contact_messages_raw`, `events_raw`, `updates_raw`, `id_mappings`).

---

## 2. Normalized PostgreSQL Schema & Referential Integrity (`B1`, `B2`, `B4`, `B5`, `B6`)

```mermaid
erDiagram
    AUTH_USERS ||--o| USER_PROFILES : "1:1"
    USER_PROFILES ||--o| USER_ROLE_ASSIGNMENTS : "role"
    USER_PROFILES ||--o{ STAFF_RESOURCE_ASSIGNMENTS : "scoped access"
    LEADERSHIP_TERMS ||--o{ OFFICER_PROFILES : "contains"
    MEDIA_ASSETS ||--o{ MEDIA_ASSET_VERSIONS : "versions"
    MEDIA_ASSETS ||--o{ MEDIA_REFERENCES : "referenced by"
    MEDIA_ASSET_VERSIONS ||--o{ MEDIA_REFERENCES : "pins version"
    MEDIA_ASSETS ||--o{ MEDIA_DELETION_QUEUE : "fenced cleanup"
    GALLERY_ALBUMS ||--o{ GALLERY_ITEMS : "contains"
    MEDIA_ASSETS ||--o{ GALLERY_ITEMS : "displays"
    EVENTS ||--o{ EVENT_SESSIONS : "schedules"
    EVENTS ||--o{ EVENT_REGISTRATIONS : "registers"
    EVENT_SESSIONS ||--o{ SESSION_QR_TOKENS : "authorizes"
    EVENT_SESSIONS ||--o{ ATTENDANCE_RECORDS : "records"
    EVENT_REGISTRATIONS ||--o{ ATTENDANCE_RECORDS : "verified pass link"
    ATTENDANCE_RECORDS ||--o{ ATTENDANCE_CORRECTIONS : "audits"
    FORMS ||--o{ FORM_VERSIONS : "snapshots"
    FORM_VERSIONS ||--o{ FORM_SUBMISSIONS : "validates"
    FORM_SUBMISSIONS ||--o| EVENT_REGISTRATIONS : "creates"
    COMMUNICATION_CONTACTS ||--o{ EMAIL_OUTBOX_QUEUE : "receives"
    EMAIL_TEMPLATES ||--o{ EMAIL_TEMPLATE_VERSIONS : "versions"
    EMAIL_TEMPLATE_VERSIONS ||--o{ COMMUNICATION_CAMPAIGNS : "renders"
    AUTOMATION_WORKFLOWS ||--o{ AUTOMATION_EXECUTIONS : "schedules"
    COMMUNICATION_CAMPAIGNS ||--o{ EMAIL_OUTBOX_QUEUE : "enqueues"
```

### 2.1 Shared PostgreSQL Enums & Canonical Normalizers
```sql
CREATE TYPE public.publication_status AS ENUM ('draft', 'in_review', 'approved', 'published', 'archived');
CREATE TYPE public.admin_role AS ENUM ('ADMIN', 'APPROVER', 'EDITOR', 'COORDINATOR', 'VIEWER');
CREATE TYPE public.community_tier AS ENUM ('confirmed_sb_chapter', 'confirmed_affinity_group', 'global_ieee_society', 'regional_collaboration');
CREATE TYPE public.event_scope AS ENUM ('IEEE UR SB', 'IEEE Region 8', 'IEEE Global');
CREATE TYPE public.media_provider AS ENUM ('imagekit', 'flickr', 'static_repo');
CREATE TYPE public.media_lifecycle AS ENUM ('uploading', 'active', 'archived', 'trashed', 'pending_remote_delete', 'purged', 'abandoned_cleaned');
CREATE TYPE public.email_priority AS ENUM ('P0_CRITICAL', 'P1_TRANSACTIONAL', 'P2_SCHEDULED_REMINDER', 'P3_CAMPAIGN_NEWSLETTER');
```
- **Canonical Email Constraint Macro (applied to every email column — `B6`):**
  `CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 5 AND 254 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$')` *(stores clean `text` rather than whitespace-retaining `citext`)*.

### 2.2 Domain A — Identity, Scoped Access & Leadership (`6` tables)

1. **`public.user_profiles`**
   - `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
   - `email text NOT NULL UNIQUE` *(canonical trimmed lowercase check)*
   - `full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 160)`
   - `campus_or_college text NULL` *(University of Rwanda college/campus)*
   - `academic_department text NULL`, `ieee_member_number text NULL`
   - `avatar_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE SET NULL`
   - `is_active boolean NOT NULL DEFAULT true`
   - `onboarding_state text NOT NULL DEFAULT 'pending' CHECK (onboarding_state IN ('pending', 'completed', 'skipped'))`
   - `last_seen_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

2. **`public.user_role_assignments`**
   - `user_id uuid PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE`
   - `role public.admin_role NOT NULL`
   - `assigned_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`
   - `assigned_reason text NULL`, `assigned_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
   - **Complete Last-Admin Lock (`B3`):** Trigger `enforce_last_active_admin_guard()` runs `BEFORE UPDATE OR DELETE` on **both** `public.user_role_assignments` **and** `public.user_profiles` (covering `DELETE FROM auth.users` cascade, `DELETE FROM user_profiles`, `user_profiles.is_active = false`, and `role` demotion!) under `pg_advisory_xact_lock(94112822)`. If the transaction leaves `< 1` row where `user_profiles.is_active = true AND user_role_assignments.role = 'ADMIN'`, it aborts with `LAST_ACTIVE_ADMIN_PROTECTED` (unless explicit superuser bootstrap flag `app.allow_bootstrap_reset = 'on'` is set during clean test teardown). Also rejects `user_id = auth.uid()` self-role edits.

3. **`public.staff_resource_assignments`** *(Deterministic Scoped Authorization for `COORDINATOR` / `EDITOR` — `B3`)*
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE`
   - `resource_type text NOT NULL CHECK (resource_type IN ('event', 'event_session', 'form'))`
   - `resource_id uuid NOT NULL` *(validated by `BEFORE INSERT OR UPDATE` trigger locking the concrete target FOR KEY SHARE and confirming it exists in `events`, `event_sessions`, or `forms` under §3.5, and cleaned by `AFTER DELETE` trigger on those 3 tables)*
   - `assigned_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `UNIQUE (user_id, resource_type, resource_id)`

4. **`public.admin_invitations`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `email text NOT NULL` *(canonical trimmed lowercase check)*
   - `invitee_name text NULL`, `assigned_role public.admin_role NOT NULL`
   - `token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$')`
   - `invited_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT`
   - `expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')`
   - `claiming_started_at timestamptz NULL`, `accepted_at timestamptz NULL`, `accepted_user_id uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `revoked_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`
   - *Partial Unique Index:* `UNIQUE (email) WHERE accepted_at IS NULL AND revoked_at IS NULL` *(expired unaccepted invites are atomically marked `revoked_at = now()` when an `ADMIN` issues a replacement invite — `B3`)*.

5. **`public.leadership_terms`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
   - `label text NOT NULL`, `term_start date NULL`, `term_end date NULL`
   - `is_current boolean NOT NULL DEFAULT false`, `is_historical_baseline boolean NOT NULL DEFAULT false`, `governance_note text NULL`
   - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
   - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)` *(`B1`)*
   - `UNIQUE (is_current) WHERE is_current = true`
   - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

6. **`public.officer_profiles`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `term_id uuid NOT NULL REFERENCES public.leadership_terms(id) ON DELETE RESTRICT`
   - `user_id uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`
   - `role_title text NOT NULL CHECK (char_length(btrim(role_title)) BETWEEN 2 AND 100)`
   - `role_group text NOT NULL DEFAULT 'executive' CHECK (role_group IN ('executive', 'counselor_advisor', 'committee_lead'))`
   - `display_order smallint NOT NULL DEFAULT 0`
   - `full_name text NULL CHECK (full_name IS NULL OR char_length(btrim(full_name)) BETWEEN 2 AND 140)`
   - `campus_or_college text NULL`, `academic_department text NULL`, `public_email text NULL`
   - `responsibility_summary text NOT NULL CHECK (char_length(btrim(responsibility_summary)) BETWEEN 5 AND 300)`
   - `portrait_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
   - `portrait_consent_status text NOT NULL DEFAULT 'missing' CHECK (portrait_consent_status IN ('missing', 'historical_owner_authorized', 'verified_consented'))`
   - `consent_evidence_note text NULL`, `consent_verified_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `consent_verified_at timestamptz NULL`
   - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
   - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)` *(`B1`)*
   - `CHECK (publication_status <> 'published' OR portrait_media_id IS NULL OR portrait_consent_status IN ('historical_owner_authorized', 'verified_consented'))`
   - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

### 2.3 Domain B — Institutional Content & Revision Engine (`8` tables)

7. **`public.site_settings`** *(Canonical Storage for System Settings & Governed Institutional Blocks — `B2`)*
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` *(UUID PK resolves `content_revisions` / `media_references` UUID ownership — `B2`!)*
   - `key text NOT NULL UNIQUE CHECK (key ~ '^[a-z0-9_]{3,64}$')`
   - `category text NOT NULL CHECK (category IN ('identity', 'contact', 'homepage_blocks', 'institutional_blocks', 'media_quota', 'email_quota', 'retention', 'integrations'))`
   - `value_json jsonb NOT NULL`
   - `is_public boolean NOT NULL DEFAULT false`
   - `current_revision integer NOT NULL DEFAULT 1`
   - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
   - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)` *(`B1`)*
   - `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_at timestamptz NOT NULL DEFAULT now()`

8. **`public.technical_communities`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
   - `name text NOT NULL`, `short_name text NULL`, `affiliation_tier public.community_tier NOT NULL`, `tier_badge_label text NOT NULL`
   - `summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 15 AND 500)`, `body_md text NULL`
   - `external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://')`, `cta_label text NOT NULL DEFAULT 'Explore Community'`
   - `charter_verified boolean NOT NULL DEFAULT false`, `charter_date date NULL`, `charter_reference text NULL`
   - `cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
   - `display_order smallint NOT NULL DEFAULT 0`, `current_revision integer NOT NULL DEFAULT 1`
   - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
   - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
   - `CHECK (publication_status <> 'published' OR affiliation_tier NOT IN ('confirmed_sb_chapter', 'confirmed_affinity_group') OR (charter_verified = true AND btrim(coalesce(charter_reference, '')) <> ''))`
   - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(name,'') || ' ' || coalesce(summary,''))) STORED`
   - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

9. **`public.news_articles`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
   - `title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 180)`
   - `excerpt text NOT NULL CHECK (char_length(btrim(excerpt)) BETWEEN 15 AND 450)`, `body_md text NULL`
   - `has_detail_page boolean NOT NULL DEFAULT false`, `category text NOT NULL`
   - `date_precision text NOT NULL DEFAULT 'exact' CHECK (date_precision IN ('exact', 'month_year', 'undated_archive'))`, `activity_date date NULL`
   - `cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
   - `related_event_id uuid NULL REFERENCES public.events(id) ON DELETE SET NULL` *(`B2` explicit FK)*
   - `related_album_id uuid NULL REFERENCES public.gallery_albums(id) ON DELETE SET NULL` *(`B2` explicit FK)*
   - `author_label text NULL`, `is_featured boolean NOT NULL DEFAULT false`, `current_revision integer NOT NULL DEFAULT 1`
   - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`, `archived_at timestamptz NULL`
   - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
   - `CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120)`
   - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(excerpt,'') || ' ' || coalesce(body_md,''))) STORED`
   - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

10. **`public.projects`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `title text NOT NULL`, `summary text NOT NULL`, `body_md text NULL`, `has_detail_page boolean NOT NULL DEFAULT false`
    - `technical_domain text NOT NULL`, `project_stage text NOT NULL CHECK (project_stage IN ('concept', 'prototype', 'completed', 'deployed'))`
    - `host_campus_or_college text NULL` *(University of Rwanda college/campus)*
    - `team_members_json jsonb NOT NULL DEFAULT '[]'::jsonb`, `team_consent_confirmed boolean NOT NULL DEFAULT false`
    - `repository_url text NULL CHECK (repository_url IS NULL OR repository_url ~ '^https://')`
    - `demo_url text NULL CHECK (demo_url IS NULL OR demo_url ~ '^https://')`
    - `cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `source_submission_id uuid NULL REFERENCES public.form_submissions(id) ON DELETE SET NULL` *(`B2` explicit FK)*
    - `is_featured_home boolean NOT NULL DEFAULT false`, `current_revision integer NOT NULL DEFAULT 1`
    - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
    - `CHECK (publication_status <> 'published' OR team_consent_confirmed = true)`
    - `CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120)` *(`B2`)*
    - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' || coalesce(technical_domain,''))) STORED`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

11. **`public.research_entries`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `title text NOT NULL`, `entry_type text NOT NULL CHECK (entry_type IN ('reading_guide', 'standards_brief', 'verified_student_publication'))`
    - `summary text NOT NULL`, `body_md text NULL`, `has_detail_page boolean NOT NULL DEFAULT false`
    - `external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://')`
    - `ieee_society_tag text NULL`, `source_submission_id uuid NULL REFERENCES public.form_submissions(id) ON DELETE SET NULL` *(`B2` explicit FK)*
    - `current_revision integer NOT NULL DEFAULT 1`, `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
    - `CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120)` *(`B2`)*
    - **`CHECK (entry_type <> 'verified_student_publication' OR (external_url IS NOT NULL AND external_url ~ '^https://(ieeexplore\.ieee\.org|doi\.org)/'))`** *(Rejects `NULL` URL on verified publications — `B2`!)*
    - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,''))) STORED`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

12. **`public.opportunities`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `name text NOT NULL`, `category text NOT NULL`, `summary text NOT NULL`, `external_url text NOT NULL CHECK (external_url ~ '^https://')`
    - `eligibility_note text NULL`, `deadline_at timestamptz NULL`, `display_order smallint NOT NULL DEFAULT 0`
    - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
    - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(name,'') || ' ' || coalesce(summary,''))) STORED`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

13. **`public.resources`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`, `anchor_id text NOT NULL UNIQUE`
    - `title text NOT NULL`, `category text NOT NULL`, `summary text NOT NULL`
    - `external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://')`
    - `media_asset_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `display_order smallint NOT NULL DEFAULT 0`, `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
    - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,''))) STORED`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

14. **`public.content_revisions`** *(Trigger-Validated Editorial Revision Ledger — `B2`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `entity_type text NOT NULL CHECK (entity_type IN ('event', 'news_article', 'project', 'research_entry', 'technical_community', 'site_setting', 'gallery_album'))`
    - `entity_id uuid NOT NULL`
    - `revision_number integer NOT NULL CHECK (revision_number > 0)`
    - `status_at_snapshot public.publication_status NOT NULL`, `snapshot_json jsonb NOT NULL`, `change_note text NULL`
    - `is_protected_milestone boolean NOT NULL DEFAULT false`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (entity_type, entity_id, revision_number)`
    - **Validated Polymorphic Ownership Contract (`B2`):** `BEFORE INSERT OR UPDATE` trigger `validate_content_revision_owner()` first locks the concrete owner FOR KEY SHARE under §3.5, then verifies `entity_id` exists in the exact table mapped by `entity_type` (all 7 tables have UUID PKs, including `site_settings.id`), and `AFTER DELETE` triggers on those 7 tables clean up unreferenced draft revisions or block deletion while protected milestone revisions are retained.

### 2.4 Domain C — Unified Media Library: ImageKit + Flickr (`5` tables)

15. **`public.media_assets`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `provider public.media_provider NOT NULL`
    - `lifecycle_state public.media_lifecycle NOT NULL DEFAULT 'uploading'`
    - `delivery_visibility text NOT NULL DEFAULT 'public' CHECK (delivery_visibility IN ('public', 'private_restricted'))` *(`B4`)*
    - `category_folder text NOT NULL CHECK (category_folder IN ('events', 'news', 'gallery', 'portraits', 'projects', 'communications', 'documents', 'brand'))`
    - `title text NOT NULL`, `alt_text text NOT NULL DEFAULT ''`, `caption text NULL`
    - `mime_type text NOT NULL`, `width integer NULL CHECK (width > 0)`, `height integer NULL CHECK (height > 0)`, `focal_point text NOT NULL DEFAULT 'center 50%'`
    - `declared_bytes bigint NOT NULL DEFAULT 0 CHECK (declared_bytes >= 0)` *(counts in-flight `uploading` reservations against 3 GB cap — `HP4`)*
    - `bytes bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0)` *(`0` for `flickr` and `static_repo`)*
    - `content_sha256 text NULL`
    - `current_version_id uuid NULL`
    - `flickr_photo_id text NULL UNIQUE`, `flickr_photoset_id text NULL`, `flickr_static_url text NULL`, `source_page_url text NULL`, `attribution_credit text NULL`, `license_note text NULL`
    - `static_asset_key text NULL UNIQUE`
    - `auto_delete_when_unreferenced boolean NOT NULL DEFAULT false`
    - `pending_upload_expires_at timestamptz NULL` *(default `now() + interval '168 hours'` per `Q6`!)*
    - `trashed_at timestamptz NULL`, `trashed_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL` *(NO `purge_after` auto-expiry column — Recycle Bin purge is manual-only per `Q6`!)*
    - `uploaded_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - **Composite Ownership FK (`B2`):** `FOREIGN KEY (id, current_version_id) REFERENCES public.media_asset_versions(media_asset_id, id) DEFERRABLE INITIALLY DEFERRED` *(guarantees `current_version_id` belongs to **this** `media_assets` row!)*.

16. **`public.media_asset_versions`** *(Immutable Separate-File ImageKit Versions — `B4`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE`
    - `version_number integer NOT NULL CHECK (version_number > 0)`
    - `imagekit_file_id text NOT NULL UNIQUE`, `imagekit_file_path text NOT NULL UNIQUE`
    - `is_private_file boolean NOT NULL DEFAULT false`
    - `bytes bigint NOT NULL CHECK (bytes >= 0)`, `width integer NULL`, `height integer NULL`, `content_sha256 text NULL`
    - `lifecycle_state text NOT NULL DEFAULT 'active' CHECK (lifecycle_state IN ('active', 'obsolete_retained', 'pending_remote_delete', 'purged'))`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (media_asset_id, version_number)`
    - `UNIQUE (media_asset_id, id)` *(target key for composite FKs in `media_assets` and `media_references` — `B2`!)*

17. **`public.media_references`** *(Validated, Version-Pinning Polymorphic Reference Graph — `B1`, `B2`, `B4`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `asset_version_id uuid NULL`
    - `owner_type text NOT NULL CHECK (owner_type IN ('event', 'news_article', 'gallery_album', 'gallery_item', 'officer_profile', 'project', 'technical_community', 'resource', 'site_setting', 'content_revision', 'email_template_version', 'communication_campaign', 'email_outbox_item'))` *(aligned across M & D, including queued email items — `B2`, `B4`!)*
    - `owner_id uuid NOT NULL`
    - `reference_role text NOT NULL CHECK (reference_role IN ('cover', 'inline_body', 'portrait', 'gallery_photo', 'attachment', 'template_banner', 'brand_lockup'))`
    - `is_protected boolean NOT NULL DEFAULT false`
    - `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (media_asset_id, owner_type, owner_id, reference_role)`
    - **Cross-Asset Version Integrity (`B2`, `B4`):** `FOREIGN KEY (media_asset_id, asset_version_id) REFERENCES public.media_asset_versions(media_asset_id, id) ON DELETE RESTRICT` *(replaces `ON DELETE SET NULL` so a pinned version can **never** be deleted or cross-linked to a different asset!)*.
    - **Validated Owner & Fencing Triggers (`B2`, `B4`):**
      1. `BEFORE INSERT OR UPDATE` trigger `validate_and_fence_media_reference()` first locks the concrete owner FOR KEY SHARE (§3.5), then `media_assets` and `media_asset_versions` in that order FOR UPDATE, rejects attachment if `lifecycle_state IN ('uploading', 'trashed', 'pending_remote_delete', 'purged', 'abandoned_cleaned')`, and verifies `(owner_type, owner_id)` exists in the corresponding owner table!
      2. Bidirectional sync triggers on every content/template/campaign/outbox table automatically insert/update/delete `media_references` whenever `cover_media_id`, `portrait_media_id`, `media_asset_id`, or body/template media arrays change or when an owner row is deleted.

18. **`public.gallery_albums`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `title text NOT NULL`, `summary text NOT NULL`, `category text NOT NULL`
    - `event_id uuid NULL` *(FK to `public.events(id) ON DELETE SET NULL` added after `events` creation — `B2`)*
    - `flickr_album_url text NULL CHECK (flickr_album_url IS NULL OR flickr_album_url ~ '^https://www\.flickr\.com/photos/ieeerwanda/')`
    - `cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `captured_date date NULL`, `date_precision text NOT NULL DEFAULT 'undated' CHECK (date_precision IN ('exact', 'month_year', 'undated'))`
    - `display_order smallint NOT NULL DEFAULT 0`, `current_revision integer NOT NULL DEFAULT 1`
    - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)` *(`B1`)*
    - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

19. **`public.gallery_items`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `album_id uuid NOT NULL REFERENCES public.gallery_albums(id) ON DELETE CASCADE`
    - `media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `caption text NOT NULL CHECK (char_length(btrim(caption)) BETWEEN 5 AND 400)`
    - `photographer_credit text NULL`, `display_order smallint NOT NULL DEFAULT 0`, `is_featured_home boolean NOT NULL DEFAULT false`
    - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`
    - **`published_at timestamptz NULL`** *(added explicitly to resolve `B1`!)*
    - **`CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`** *(`B1`)*
    - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (album_id, media_asset_id)`

### 2.5 Domain D — Events, Sessions, Registrations & Verified Attendance (`7` tables)

20. **`public.events`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 4 AND 180)`, `summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 15 AND 500)`
    - `body_md text NULL`, `has_detail_page boolean NOT NULL DEFAULT false`
    - `category text NOT NULL`, `scope public.event_scope NOT NULL DEFAULT 'IEEE UR SB'`, `host_campus text NULL`
    - `temporal_kind text NOT NULL DEFAULT 'scheduled' CHECK (temporal_kind IN ('scheduled', 'documented_undated_archive'))`
    - `starts_at timestamptz NULL`, `ends_at timestamptz NULL`, `timezone text NOT NULL DEFAULT 'Africa/Kigali'`
    - `venue_name text NOT NULL`, `venue_address text NULL`, `format text NOT NULL DEFAULT 'in_person' CHECK (format IN ('in_person', 'online', 'hybrid'))`, `online_url text NULL`
    - `cover_media_id uuid NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT`
    - `gallery_album_id uuid NULL REFERENCES public.gallery_albums(id) ON DELETE SET NULL`
    - `registration_mode text NOT NULL DEFAULT 'none' CHECK (registration_mode IN ('none', 'internal_form', 'external_link'))`
    - `registration_form_id uuid NULL REFERENCES public.forms(id) ON DELETE RESTRICT` *(`B2` explicit FK)*
    - `external_registration_url text NULL CHECK (external_registration_url IS NULL OR external_registration_url ~ '^https://')`
    - `capacity integer NULL CHECK (capacity IS NULL OR capacity > 0)`, `waitlist_enabled boolean NOT NULL DEFAULT false`
    - `is_featured_home boolean NOT NULL DEFAULT false`, `current_revision integer NOT NULL DEFAULT 1`
    - `publication_status public.publication_status NOT NULL DEFAULT 'draft'`, `published_at timestamptz NULL`, `archived_at timestamptz NULL`
    - `CHECK (publication_status <> 'published' OR published_at IS NOT NULL)`
    - `CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120)` *(`B2`)*
    - `CHECK (temporal_kind = 'documented_undated_archive' OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at > starts_at))`
    - `CHECK (temporal_kind <> 'documented_undated_archive' OR registration_mode = 'none')`
    - `CHECK ((registration_mode <> 'internal_form' OR registration_form_id IS NOT NULL) AND (registration_mode <> 'external_link' OR external_registration_url IS NOT NULL))` *(`B2`)*
    - `search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' || coalesce(venue_name,''))) STORED`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

21. **`public.event_sessions`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `event_id uuid NULL REFERENCES public.events(id) ON DELETE RESTRICT`
    - `title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180)`, `description text NOT NULL DEFAULT ''`
    - `session_type text NOT NULL CHECK (session_type IN ('WORKSHOP', 'SEMINAR', 'SYMPOSIUM', 'INDUSTRIAL_VISIT', 'CAMPUS_FORUM', 'GENERAL_MEETING', 'STUDY_GROUP', 'COMPETITION', 'WEBINAR', 'OTHER'))`
    - `checkin_status text NOT NULL DEFAULT 'draft' CHECK (checkin_status IN ('draft', 'scheduled', 'open', 'closed', 'archived'))`
    - `location text NOT NULL CHECK (char_length(btrim(location)) BETWEEN 2 AND 300)`, `host_campus text NULL`
    - `session_date date NOT NULL`, `start_time time NOT NULL`, `end_time time NOT NULL CHECK (end_time > start_time)`
    - `attendance_opens_at timestamptz NOT NULL`, `attendance_closes_at timestamptz NOT NULL CHECK (attendance_closes_at > attendance_opens_at)`
    - `attendance_override_until timestamptz NULL`
    - `checkin_policy text NOT NULL DEFAULT 'hybrid_ticket_and_walkin' CHECK (checkin_policy IN ('open_walkin', 'hybrid_ticket_and_walkin', 'registered_ticket_required'))` *(`B6`)*
    - `duplicate_policy text NOT NULL DEFAULT 'prevent_by_email' CHECK (duplicate_policy IN ('prevent_by_email', 'prevent_by_email_and_phone'))`
    - `checkin_form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE RESTRICT` *(`B2` explicit non-null FK to published attendance form)*
    - `send_confirmation_email boolean NOT NULL DEFAULT true`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - `CHECK (checkin_policy <> 'registered_ticket_required' OR event_id IS NOT NULL)` *(`B2`/`B6`)*
    - `UNIQUE (id, event_id)` *(supports composite same-event registration FK in `attendance_records` — `B2`!)*

22. **`public.session_qr_tokens`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE CASCADE`
    - `token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$')`, `token_prefix text NOT NULL`
    - `token_mode text NOT NULL DEFAULT 'static_window' CHECK (token_mode IN ('static_window', 'rotating_projector'))`
    - `rotation_interval_seconds smallint NULL CHECK (rotation_interval_seconds IS NULL OR rotation_interval_seconds BETWEEN 30 AND 600)`
    - `rotation_secret_encrypted text NULL`
    - `expires_at timestamptz NOT NULL`, `revoked_at timestamptz NULL`, `revoked_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `revoke_reason text NULL`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

23. **`public.event_registrations`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT`
    - `submission_id uuid NOT NULL UNIQUE REFERENCES public.form_submissions(id) ON DELETE RESTRICT` *(`B2` explicit FK)*
    - `email text NULL` *(canonical trimmed lowercase check when `anonymized_at IS NULL`; nulled on 24m PII erasure — `HP3`)*
    - `full_name text NOT NULL` *(`'[REDACTED]'` after `anonymized_at`)*
    - `campus_or_college text NULL`
    - `registration_status text NOT NULL DEFAULT 'confirmed' CHECK (registration_status IN ('confirmed', 'waitlisted', 'cancelled', 'declined'))`
    - `ticket_reference text NOT NULL UNIQUE`
    - **`checkin_pass_token_hash text NOT NULL UNIQUE CHECK (checkin_pass_token_hash ~ '^[a-f0-9]{64}$')`, `pass_generation bigint NOT NULL DEFAULT 1`, `pass_issued_at timestamptz NOT NULL DEFAULT now()`, `pass_expires_at timestamptz NOT NULL`, `pass_revoked_at timestamptz NULL`** *(personal inbox-delivered capability token proving registrant identity at check-in — `B6`!)*
    - `accommodation_note_redacted_at timestamptz NULL`, `anonymized_at timestamptz NULL`
    - `registered_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - `CHECK (anonymized_at IS NOT NULL OR email IS NOT NULL)`
    - `UNIQUE (event_id, email) WHERE registration_status IN ('confirmed', 'waitlisted') AND anonymized_at IS NULL`
    - **`UNIQUE (event_id, id)`** *(composite key target guaranteeing `attendance_records` can only link a registration belonging to the **same** `event_id` — `B2`!)*

24. **`public.attendance_email_challenges`** *(Short-Lived 6-Digit OTP When a Walk-In Enters a Registered Email Without Their Pass — `B6`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE CASCADE`
    - `registration_id uuid NOT NULL REFERENCES public.event_registrations(id) ON DELETE CASCADE`
    - `code_hash text NOT NULL CHECK (code_hash ~ '^[a-f0-9]{64}$')` *(HMAC-SHA256, not an unkeyed six-digit hash; §5.4)*, `key_version text NOT NULL`, `purpose text NOT NULL DEFAULT 'attendance_checkin' CHECK (purpose = 'attendance_checkin')`
    - `generation bigint NOT NULL`, `superseded_at timestamptz NULL`, `delivery_key text NOT NULL UNIQUE`, `flow_token_hash text NOT NULL` *(binds the public challenge flow without exposing registration identity)*
    - `attempt_count smallint NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 5)`
    - `expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes')`, `consumed_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

25. **`public.attendance_records`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE RESTRICT`
    - `event_id uuid NULL` *(denormalized from `event_sessions.event_id` via trigger for composite same-event FK enforcement — `B2`!)*
    - `registration_id uuid NULL`
    - `submission_id uuid NULL UNIQUE REFERENCES public.form_submissions(id) ON DELETE RESTRICT` *(`B2` explicit FK)*
    - `qr_token_id uuid NULL REFERENCES public.session_qr_tokens(id) ON DELETE SET NULL`
    - `full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 180)`
    - `email text NULL` *(canonical trimmed lowercase check when `anonymized_at IS NULL`)*
    - `enforce_phone_uniqueness boolean NOT NULL DEFAULT false` *(server-maintained from the locked session, not client-writable; §5.4)*
    - `phone_normalized text NULL CHECK (phone_normalized IS NULL OR phone_normalized ~ '^\+?[0-9]{7,18}$')`
    - `participant_type text NOT NULL`, `campus_or_college text NULL`, `academic_department text NULL`, `academic_program text NULL`, `year_of_study text NULL`
    - `key_takeaway text NULL`, `feedback text NULL`, `custom_responses_json jsonb NULL`
    - `identity_assurance text NOT NULL CHECK (identity_assurance IN ('ticket_verified', 'email_otp_verified', 'officer_verified', 'self_asserted_walkin'))` *(`B6`)*
    - `attendance_status text NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present', 'excused', 'voided'))`
    - `checkin_source text NOT NULL CHECK (checkin_source IN ('public_qr', 'officer_manual'))`
    - `recorded_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`
    - `idempotency_key uuid NULL`, `checked_in_at timestamptz NOT NULL DEFAULT now()`, `anonymized_at timestamptz NULL`
    - **Same-Event Registration Integrity (`B2`):**
      - `FOREIGN KEY (session_id, event_id) REFERENCES public.event_sessions(id, event_id)`
      - `FOREIGN KEY (event_id, registration_id) REFERENCES public.event_registrations(event_id, id)`
      - `CHECK (registration_id IS NULL OR (event_id IS NOT NULL AND identity_assurance IN ('ticket_verified', 'email_otp_verified', 'officer_verified')))` *(forbids cross-event registration linking AND forbids unverified raw-email impersonation from claiming a registration — `B2`, `B6`!)*
    - **Canonical Email + Phone Duplicate Enforcement (`B6`):**
      - `CREATE UNIQUE INDEX attendance_unique_active_email_idx ON public.attendance_records (session_id, email) WHERE attendance_status = 'present' AND anonymized_at IS NULL;`
      - `CREATE UNIQUE INDEX attendance_unique_active_phone_idx ON public.attendance_records (session_id, phone_normalized) WHERE attendance_status = 'present' AND enforce_phone_uniqueness AND phone_normalized IS NOT NULL AND anonymized_at IS NULL;` *(the predicate now actually represents the session policy; §5.4)*
      - `CREATE UNIQUE INDEX attendance_idempotency_idx ON public.attendance_records (session_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`

26. **`public.attendance_corrections`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `attendance_id uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT`
    - `actor_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT`
    - `correction_type text NOT NULL CHECK (correction_type IN ('manual_insert', 'field_edit', 'status_void', 'status_restore', 'retention_redaction'))`
    - `reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 10 AND 500)`
    - `before_json jsonb NULL`, `after_json jsonb NOT NULL`, `pii_redacted_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

### 2.6 Domain E — Unified Form Creation Center (`3` tables)

27. **`public.forms`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`
    - `visibility_mode text NOT NULL DEFAULT 'public_slug' CHECK (visibility_mode IN ('public_slug', 'unlisted_token'))`
    - `unlisted_access_token_hash text NULL UNIQUE CHECK (unlisted_access_token_hash IS NULL OR unlisted_access_token_hash ~ '^[a-f0-9]{64}$')` *(bearer capabilities hashed, never plaintext — `HP1`)*
    - `title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180)`, `description text NULL`
    - `form_purpose text NOT NULL CHECK (form_purpose IN ('contact_inquiry', 'event_registration', 'session_attendance', 'membership_interest', 'volunteer_application', 'project_submission', 'research_contribution', 'event_feedback', 'newsletter_subscription', 'general_institutional'))`
    - `status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'archived'))`
    - `draft_schema_json jsonb NOT NULL` *(validated by `public.validate_form_schema_json(draft_schema_json)` enforcing mandatory visible/required `full_name` + `email`, zero `allow_anonymous`, bounded sizes — `Q7`, `HP1`)*
    - `draft_revision integer NOT NULL DEFAULT 1 CHECK (draft_revision > 0)`
    - `published_version integer NULL` *(nullable until first publish so composite FK to `form_versions` is 100% enforceable — `B2`!)*
    - `duplicate_policy text NOT NULL DEFAULT 'one_per_email' CHECK (duplicate_policy IN ('one_per_email', 'allow_multiple'))`
    - `max_submissions integer NULL CHECK (max_submissions IS NULL OR max_submissions > 0)`
    - `response_opens_at timestamptz NULL`, `response_closes_at timestamptz NULL`, `response_override_until timestamptz NULL`
    - `retention_days integer NOT NULL DEFAULT 730 CHECK (retention_days BETWEEN 30 AND 3650)`
    - `confirmation_template_id uuid NULL REFERENCES public.email_templates(id) ON DELETE SET NULL` *(`B2` explicit FK)*
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`
    - `published_at timestamptz NULL`, `archived_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - **Published Version Integrity (`B2`, `HP1`):**
      - `CHECK (status <> 'published' OR (published_version IS NOT NULL AND published_at IS NOT NULL))`
      - `FOREIGN KEY (id, published_version) REFERENCES public.form_versions(form_id, version) DEFERRABLE INITIALLY DEFERRED`

28. **`public.form_versions`** *(Immutable Published Snapshots — `HP1`)*
    - `form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE`
    - `version integer NOT NULL CHECK (version > 0)`
    - `schema_json jsonb NOT NULL CHECK (public.validate_form_schema_json(schema_json))`
    - `privacy_notice_text text NOT NULL CHECK (char_length(btrim(privacy_notice_text)) BETWEEN 20 AND 1000)`
    - `published_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `published_at timestamptz NOT NULL DEFAULT now()`
    - `PRIMARY KEY (form_id, version)`
    - *Immutability Trigger:* Rejects `UPDATE` or `DELETE` on `form_versions` once published (unless parent `forms` row has `0` submissions and is deleted).

29. **`public.form_submissions`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `form_id uuid NOT NULL`, `form_version integer NOT NULL`
    - `submitter_email text NULL` *(non-null canonical trimmed lowercase check when `anonymized_at IS NULL` — mandatory per `Q7`!)*
    - `submitter_name text NOT NULL` *(`2..160` chars; becomes `'[REDACTED]'` on `anonymized_at` — mandatory per `Q7`!)*
    - `campus_or_college text NULL`, `inquiry_category text NULL`
    - `responses_json jsonb NOT NULL CHECK (pg_column_size(responses_json) <= 65536)`
    - `privacy_classification text NOT NULL DEFAULT 'confidential_pii' CHECK (privacy_classification IN ('confidential_pii', 'event_logistics', 'public_candidate', 'member_directory'))`
    - `review_status text NOT NULL DEFAULT 'received' CHECK (review_status IN ('received', 'under_review', 'accepted', 'waitlisted', 'declined', 'resolved', 'spam_quarantined'))`
    - `assigned_reviewer_id uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL` *(non-RBAC triage routing target — `HP2`)*
    - `reviewer_notes text NULL`, `reviewed_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `reviewed_at timestamptz NULL`
    - **`resolved_at timestamptz NULL`** *(set automatically when `review_status IN ('resolved', 'declined', 'spam_quarantined')` to anchor 12-month post-resolution expiry — `HP3`!)*
    - `idempotency_key uuid NULL`, `retention_expires_at timestamptz NOT NULL`, `anonymized_at timestamptz NULL`, `submitted_at timestamptz NOT NULL DEFAULT now()`
    - `CHECK (anonymized_at IS NOT NULL OR (submitter_email IS NOT NULL AND char_length(btrim(submitter_name)) >= 2))` *(`Q7`)*
    - `FOREIGN KEY (form_id, form_version) REFERENCES public.form_versions(form_id, version) ON DELETE RESTRICT`
    - `CREATE UNIQUE INDEX form_submissions_idempotency_idx ON public.form_submissions (form_id, idempotency_key) WHERE idempotency_key IS NOT NULL;`

### 2.7 Domain F — Communications (CCC), Automations & Notifications (`8` tables)

30. **`public.communication_contacts`** *(Consolidates Contact Preferences JSON — `B2`, `HP1`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `email text NOT NULL UNIQUE` *(canonical trimmed lowercase check)*
    - `full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 160)`
    - `campus_or_college text NULL`
    - `marketing_consent_status text NOT NULL DEFAULT 'none' CHECK (marketing_consent_status IN ('none', 'pending_double_opt_in', 'opted_in', 'unsubscribed'))`
    - `topic_preferences jsonb NOT NULL DEFAULT '{"events":true,"news":true,"opportunities":true}'::jsonb CHECK (jsonb_typeof(topic_preferences) = 'object')`
    - `double_opt_in_token_hash text NULL UNIQUE`, `double_opt_in_expires_at timestamptz NULL` *(24h expiry for opt-in confirmation)*
    - `preference_token_hash text NOT NULL UNIQUE CHECK (preference_token_hash ~ '^[a-f0-9]{64}$')` *(long-lived non-expiring unsubscribe/preferences capability rotated only on explicit token compromise so historical email footer unsubscribe links never break — `HP1`!)*
    - `consent_source text NULL`, `consent_recorded_at timestamptz NULL`, `last_engaged_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`

31. **`public.email_suppressions`** *(Hard Transport Blocks Only — Separated from Marketing Opt-Out per `B5`)*
    - `email text PRIMARY KEY` *(canonical trimmed lowercase check)*
    - `reason text NOT NULL CHECK (reason IN ('hard_bounce', 'spam_complaint', 'manual_block'))`
    - `provider_event_id text NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

32. **`public.email_templates`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `slug text NOT NULL UNIQUE`
    - `name text NOT NULL`
    - `category text NOT NULL CHECK (category IN ('auth_security', 'system_alert', 'form_acknowledgment', 'event_lifecycle', 'application_decision', 'newsletter_campaign'))` *(includes `'auth_security'` for Supabase Auth Hook templates — `B5`!)*
    - `editor_mode text NOT NULL CHECK (editor_mode IN ('visual_blocks', 'custom_html'))`
    - `draft_blocks_json jsonb NULL`, `draft_html text NULL`, `draft_subject text NOT NULL`
    - `approved_version integer NULL`
    - `status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'archived'))`
    - `created_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
    - **Approved Version Ownership FK (`B2`):** `FOREIGN KEY (id, approved_version) REFERENCES public.email_template_versions(template_id, version) DEFERRABLE INITIALLY DEFERRED`

33. **`public.email_template_versions`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `template_id uuid NOT NULL REFERENCES public.email_templates(id) ON DELETE CASCADE`
    - `version integer NOT NULL CHECK (version > 0)`
    - `subject_template text NOT NULL`, `compiled_sanitized_html text NOT NULL`, `plain_text_template text NOT NULL`
    - `variables_schema jsonb NOT NULL DEFAULT '[]'::jsonb`
    - `approved_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT`, `approved_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (template_id, version)`

34. **`public.communication_campaigns`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `title text NOT NULL`
    - `campaign_kind text NOT NULL CHECK (campaign_kind IN ('direct_1to1', 'segment_batch', 'scheduled_newsletter'))`
    - `template_version_id uuid NOT NULL REFERENCES public.email_template_versions(id) ON DELETE RESTRICT`
    - `segment_filter_json jsonb NOT NULL`, `priority_tier public.email_priority NOT NULL DEFAULT 'P3_CAMPAIGN_NEWSLETTER'`
    - `status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'scheduled', 'sending', 'paused_quota', 'completed', 'cancelled'))`
    - `scheduled_for timestamptz NULL`, `total_recipients integer NOT NULL DEFAULT 0`, `sent_count integer NOT NULL DEFAULT 0`, `delivered_count integer NOT NULL DEFAULT 0`, `failed_count integer NOT NULL DEFAULT 0`
    - `related_submission_id uuid NULL REFERENCES public.form_submissions(id) ON DELETE SET NULL`
    - `created_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT`, `approved_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `completed_at timestamptz NULL`

35. **`public.automation_workflows`** *(Unified Enum Contract Matching M §7.2 — `HP2`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `name text NOT NULL`, `is_enabled boolean NOT NULL DEFAULT false`
    - `trigger_type text NOT NULL CHECK (trigger_type IN ('form.submitted', 'event_registration.confirmed', 'event_registration.waitlisted', 'attendance.checked_in', 'event.offset_minutes', 'submission.status_changed', 'system.quota_threshold_crossed'))`
    - `conditions_json jsonb NOT NULL DEFAULT '{}'::jsonb`
    - `offset_minutes integer NOT NULL DEFAULT 0 CHECK (offset_minutes BETWEEN -43200 AND 43200)` *(supports negative pre-event offsets like `-1440` and positive post-event offsets like `+1440` — `HP2`)*
    - `action_type text NOT NULL CHECK (action_type IN ('send_approved_template_version', 'notify_admin_role', 'route_submission_queue'))`
    - `template_version_id uuid NULL REFERENCES public.email_template_versions(id) ON DELETE RESTRICT` *(pins immutable approved version — `HP2`!)*
    - `target_role public.admin_role NULL`, `route_reviewer_id uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`
    - `CHECK (action_type <> 'send_approved_template_version' OR template_version_id IS NOT NULL)`
    - `updated_by uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `updated_at timestamptz NOT NULL DEFAULT now()`

36. **`public.automation_executions`** *(Durable Deduplicated Step Execution Ledger — `HP2`)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `workflow_id uuid NOT NULL REFERENCES public.automation_workflows(id) ON DELETE CASCADE`
    - `correlation_key text NOT NULL` *(e.g., `'event_reminder:' || event_id || ':' || registration_id`)*
    - `due_at timestamptz NOT NULL`, `status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'processing', 'completed', 'cancelled', 'failed'))`
    - `outbox_item_id uuid NULL`, `last_error text NULL`, `executed_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`
    - `UNIQUE (workflow_id, correlation_key)`

37. **`public.internal_notifications`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `recipient_user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE`
    - `dedupe_key text NULL UNIQUE`
    - `severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical'))`
    - `category text NOT NULL`, `title text NOT NULL`, `body text NOT NULL`, `action_href text NULL`
    - `read_at timestamptz NULL`, `expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days')`, `created_at timestamptz NOT NULL DEFAULT now()`

### 2.8 Domain G — Atomic Quota Ledger, Queues, Rate Limits, Erasure & Audit (`8` tables)

38. **`public.email_daily_quota_ledger`** *(Single Atomic Account-Wide Brevo Budget Authority — `B5`)*
    - `quota_date_utc date PRIMARY KEY DEFAULT ((now() AT TIME ZONE 'UTC')::date)`
    - `provider_daily_limit smallint NOT NULL DEFAULT 300 CHECK (provider_daily_limit > 0)`
    - `standard_ceiling smallint NOT NULL DEFAULT 290 CHECK (standard_ceiling <= provider_daily_limit)`
    - `p0_reserved smallint NOT NULL DEFAULT 50`, `p1_reserved smallint NOT NULL DEFAULT 100`, `p2_p3_cap smallint NOT NULL DEFAULT 140`
    - `p0_claimed smallint NOT NULL DEFAULT 0 CHECK (p0_claimed >= 0)`
    - `p1_claimed smallint NOT NULL DEFAULT 0 CHECK (p1_claimed >= 0)`
    - `p2_p3_claimed smallint NOT NULL DEFAULT 0 CHECK (p2_p3_claimed >= 0)`
    - `unknown_in_flight smallint NOT NULL DEFAULT 0 CHECK (unknown_in_flight >= 0)`
    - `CHECK (p0_claimed + p1_claimed + p2_p3_claimed <= provider_daily_limit)`
    - `updated_at timestamptz NOT NULL DEFAULT now()`
    - **Internal Atomic Reservation Primitive (`public.claim_brevo_quota_units`, called only inside §5.3 `reserve_delivery_envelope`):** Locks `WHERE quota_date_utc = (now() AT TIME ZONE 'UTC')::date FOR UPDATE` (inserting today's row `ON CONFLICT DO NOTHING` first). Enforces:
      - `P2`/`P3` allowed only while `p2_p3_claimed + count <= p2_p3_cap` AND `(total_claimed + count) <= (standard_ceiling - greatest(0, p0_reserved - p0_claimed) - greatest(0, p1_reserved - p1_claimed))`.
      - `P1` allowed only while `(total_claimed + count) <= (standard_ceiling - greatest(0, p0_reserved - p0_claimed))`.
      - `P0` (including `auth-send-email-hook`) allowed up to `provider_daily_limit` (`300`).

39. **`public.email_outbox_queue`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `quota_date_claimed date NULL REFERENCES public.email_daily_quota_ledger(quota_date_utc)`; each row is one recipient-delivery reservation, never a whole multi-recipient hook (§5.3).
    - `envelope_key text NOT NULL`, `recipient_ordinal smallint NOT NULL CHECK (recipient_ordinal > 0)`, `provider_action text NULL`, `reservation_state text NOT NULL CHECK (reservation_state IN ('reserved','sending','accepted','unknown','proven_not_sent','expired'))`
    - `credential_class text NOT NULL DEFAULT 'none' CHECK (credential_class IN ('none','auth','attendance_otp','registration_pass'))`, `credential_payload_ciphertext text NULL`, `credential_key_version text NULL` *(Auth/OTP never persist credentials, including as ciphertext; registration-pass queued payload may use short-lived AEAD ciphertext with key held only in Edge secrets)*
    - `channel_kind text NOT NULL DEFAULT 'app_outbox' CHECK (channel_kind IN ('auth_hook_audit', 'test_preview', 'app_outbox'))`
    - `campaign_id uuid NULL REFERENCES public.communication_campaigns(id) ON DELETE SET NULL`
    - `automation_execution_id uuid NULL REFERENCES public.automation_executions(id) ON DELETE SET NULL`
    - `template_version_id uuid NOT NULL REFERENCES public.email_template_versions(id) ON DELETE RESTRICT`
    - `priority_tier public.email_priority NOT NULL`
    - `recipient_email text NULL` *(scrubbed after 90d; masked immediately for `auth_hook_audit`)*, `recipient_name text NULL`
    - `subject text NOT NULL`, `rendered_html text NULL` *(ALWAYS `NULL` for `auth_hook_audit` so raw Auth secrets/links are never persisted in logs — `B5`!; scrubbed after 30d for app mail — `HP3`)*, `rendered_text text NULL`
    - `reply_to_email text NULL`, `headers_json jsonb NOT NULL DEFAULT '{}'::jsonb`
    - `idempotency_key text NOT NULL UNIQUE` *(keyed event/action/recipient identity; reservation and retry semantics in §5.3)*
    - `queue_status text NOT NULL DEFAULT 'queued' CHECK (queue_status IN ('queued', 'processing', 'unknown_pending_reconcile', 'accepted_by_provider', 'delivered', 'soft_bounced', 'hard_bounced', 'suppressed_skipped', 'expired_skipped', 'failed_retryable', 'dead_letter'))`
    - `expires_at timestamptz NULL` *(prevents stale time-sensitive messages from sending after expiry — `B5`)*
    - `provider_message_id text NULL`, `lease_token uuid NULL`, `locked_until timestamptz NULL`
    - `attempt_count smallint NOT NULL DEFAULT 0`, `max_attempts smallint NOT NULL DEFAULT 5`, `scheduled_for timestamptz NOT NULL DEFAULT now()`, `next_attempt_at timestamptz NOT NULL DEFAULT now()`
    - `last_error text NULL`, `sent_at timestamptz NULL`, `pii_scrubbed_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

40. **`public.media_deletion_queue`**
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
    - `media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE`
    - `asset_version_id uuid NOT NULL REFERENCES public.media_asset_versions(id) ON DELETE CASCADE`
    - `imagekit_file_id text NOT NULL UNIQUE`, `imagekit_file_path text NOT NULL`
    - `reason text NOT NULL CHECK (reason IN ('manual_trash_purge', 'auto_unreferenced_orphan', 'obsolete_version_prune', 'abandoned_upload_168h'))`
    - `status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed_retryable', 'dead_letter'))`
    - `lease_token uuid NULL`, `locked_until timestamptz NULL`, `attempt_count smallint NOT NULL DEFAULT 0`, `next_attempt_at timestamptz NOT NULL DEFAULT now()`
    - `last_error text NULL`, `completed_at timestamptz NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

41. **`public.api_rate_limits`**
    - `scope_key text NOT NULL`, `client_hash text NOT NULL`, `window_started_at timestamptz NOT NULL DEFAULT now()`, `hit_count integer NOT NULL DEFAULT 1`, `PRIMARY KEY (scope_key, client_hash)`

42. **`public.provider_quota_snapshots`**
    - `provider text PRIMARY KEY CHECK (provider IN ('supabase', 'imagekit', 'brevo', 'flickr', 'backups'))`
    - `metrics_json jsonb NOT NULL`, `allowance_json jsonb NOT NULL`, `sync_status text NOT NULL CHECK (sync_status IN ('ok', 'degraded', 'unconfigured'))`, `last_error text NULL`, `last_synced_at timestamptz NOT NULL DEFAULT now()`

43. **`public.external_api_cache`**
    - `cache_key text PRIMARY KEY`, `provider text NOT NULL`, `payload_json jsonb NOT NULL`, `expires_at timestamptz NOT NULL`, `updated_at timestamptz NOT NULL DEFAULT now()`

44. **`public.pii_erasure_ledger`** *(Write-Ahead Erasure Operations and Off-Site Receipts — §6.3)*
    - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()` *(operation ID, stable across retries)*
    - `target_manifest jsonb NOT NULL` *(bounded allowlisted array of schema/table/primary-key/field-mask targets, policy cutoff and dependent-record IDs; no names, email values, bodies or tokens)*
    - `manifest_sha256 text NOT NULL`, `policy_version text NOT NULL`, `effective_before timestamptz NOT NULL`
    - `erasure_reason text NOT NULL CHECK (erasure_reason IN ('retention_expiry','subject_erasure_request'))`
    - `state text NOT NULL CHECK (state IN ('prepared','journaled','applied'))`, `journal_sequence bigint NULL`, `journal_commit_sha text NULL`, `journal_receipt_signature text NULL`
    - `prepared_at timestamptz NOT NULL DEFAULT now()`, `journaled_at timestamptz NULL`, `applied_at timestamptz NULL`
    - `CHECK (state = 'prepared' OR (journal_sequence IS NOT NULL AND journal_commit_sha IS NOT NULL AND journal_receipt_signature IS NOT NULL))`
    - `UNIQUE (journal_sequence)`; mutation/reading is restricted to privacy/recovery service identities. A manifest becomes immutable on preparation; re-planning uses a new operation ID. UUID/legacy keys are sensitive linkable metadata and are access-restricted, not claimed inherently anonymous.

45. **`public.audit_activity_logs`**
    - `id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
    - `actor_user_id uuid NULL REFERENCES public.user_profiles(id) ON DELETE SET NULL`, `actor_role public.admin_role NULL`, `actor_display_name text NOT NULL`
    - `action text NOT NULL`, `target_type text NOT NULL`, `target_id text NULL`, `target_label text NULL`, `summary text NOT NULL`
    - `metadata_json jsonb NOT NULL DEFAULT '{}'::jsonb` *(zero tokens, passwords, raw form PII, or email bodies)*
    - `ip_hash text NULL`, `created_at timestamptz NOT NULL DEFAULT now()`

---

## 3. Executable RBAC, MFA (`aal2`), Scoped Assignments & Invitation Atomicity (`B3`)

### 3.1 Trusted Security Helper Functions (Non-Bypassable Contracts)
Except the restricted public projection functions in §3.3, authorization helper functions are owned by `postgres` (`SECURITY DEFINER`), pinned to `SET search_path = public, pg_temp`, `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC`, and granted `EXECUTE` strictly to `authenticated` (public EXECUTE exceptions are only the fixed-projection RPCs in §3.3):

1. **`public.current_active_role() RETURNS public.admin_role`:**
   - Queries `SELECT ura.role FROM public.user_role_assignments ura JOIN public.user_profiles up ON up.id = ura.user_id WHERE ura.user_id = auth.uid() AND up.is_active = true`. Returns `NULL` immediately if `auth.uid()` is null, unprovisioned, or `is_active = false` *(stale JWTs of deactivated officers fail closed immediately!)*.
2. **`public.is_mfa_aal2() RETURNS boolean`:**
   - Returns `coalesce((auth.jwt() ->> 'aal') = 'aal2', false)`.
3. **`public.has_admin_permission(p_perm text) RETURNS boolean`:**
   - Deterministically maps `current_active_role()` to capabilities (`content.edit`, `content.publish`, `leadership.manage`, `media.upload`, `media.purge`, `events.manage`, `attendance.checkin`, `attendance.override`, `forms.manage`, `contact.view_pii`, `exports.csv`, `communications.draft`, `communications.approve_send`, `team.manage`, `system.manage`), **and** enforces `AND public.is_mfa_aal2()` inside the helper itself for all sensitive capabilities (`content.publish`, `leadership.manage`, `media.purge`, `contact.view_pii`, `exports.csv`, `communications.approve_send`, `team.manage`, `system.manage`).
4. **`public.can_access_scoped_resource(p_resource_type text, p_resource_id uuid, p_creator_id uuid) RETURNS boolean`:**
   - Returns `true` for `ADMIN`, `APPROVER`, and read-only `VIEWER`; for `COORDINATOR` / `EDITOR`, requires `p_creator_id = auth.uid() OR EXISTS (SELECT 1 FROM public.staff_resource_assignments sra WHERE sra.user_id = auth.uid() AND sra.resource_type = p_resource_type AND sra.resource_id = p_resource_id)` (`B3`).

### 3.2 Single-Policy Transition Protection (Preventing Permissive `OR` Leakage — `B3`)
Because PostgreSQL combines multiple `PERMISSIVE` policies on the same table and command with `OR`, defining one permissive `UPDATE` policy for `EDITOR` and a second permissive `UPDATE` policy for `APPROVER` would allow an `EDITOR` to set `publication_status = 'published'`!
- **Mandatory Single-Policy Pattern on Publishable Editorial Content Tables:** Media/settings public reads instead follow §3.3; do not install generic anonymous SELECT policies/grants on those base tables.
  - **`SELECT` Policy (`anon`):**
    `USING (publication_status = 'published' AND published_at <= now())` *(plus parent-published `EXISTS` check on `officer_profiles` and `gallery_items` — `B1`)*.
  - **`SELECT` Policy (`authenticated`):**
    `USING ((publication_status = 'published' AND published_at <= now()) OR public.current_active_role() IS NOT NULL)` *(the public branch also includes the same parent-visibility predicates; authenticated nonstaff retain public browsing)*
  - **`INSERT` Policy (`authenticated`):**
    `WITH CHECK ((publication_status IN ('draft', 'in_review') AND published_at IS NULL AND approved_by IS NULL AND public.has_admin_permission('content.edit')) OR (publication_status IN ('approved', 'published', 'archived') AND public.has_admin_permission('content.publish')))`
  - **Single Consolidated `UPDATE` Policy (`authenticated`) + Transition Trigger:**
    - `USING`: `(public.has_admin_permission('content.publish')) OR (public.has_admin_permission('content.edit') AND publication_status IN ('draft', 'in_review'))` *(an `EDITOR` cannot even mutate an already `published` live row directly; edits to published items save to a revision/draft workflow or require `APPROVER`/`ADMIN` `aal2`!)*.
    - `WITH CHECK`: `(publication_status IN ('draft', 'in_review') AND public.has_admin_permission('content.edit')) OR (publication_status IN ('approved', 'published', 'archived') AND public.has_admin_permission('content.publish'))`
    - **Actor & Privilege Column Trigger (`enforce_editorial_audit_columns()`):** Always overwrites `created_by` (on insert), `updated_by := auth.uid()`, and sets `approved_by := auth.uid()` on transition to `'approved'`/`'published'` server-side so callers cannot forge actor IDs (`B3`).
- **Non-User-Writable Privilege Columns:** `authenticated` has **zero** `INSERT`/`UPDATE`/`DELETE` grant on `user_role_assignments`, `staff_resource_assignments`, `admin_invitations`, or `user_profiles.is_active`; officers can `UPDATE` only their own non-privilege profile columns (`GRANT UPDATE (full_name, campus_or_college, academic_department, avatar_media_id, onboarding_state) ON public.user_profiles TO authenticated` with `USING (id = auth.uid() AND public.current_active_role() IS NOT NULL)`).

### 3.3 Public Projection Privileges and Authorization (`R1`)

**Binding boundary:** media and settings use narrow, fixed-column **SECURITY DEFINER RPCs**, not security-invoker views over revoked tables. `public_media_assets_v` is withdrawn from the proposed API. Other public editorial views/search remain security-invoker and require underlying column SELECT grants plus strict RLS. No anonymous grant is made on media/settings base tables. These are unexecuted SQL design patterns; migrations and positive/negative tests remain gated.

- A migration-owned `projection_owner` role is `NOLOGIN NOINHERIT NOBYPASSRLS`; API roles cannot assume it. It owns only the two projection RPCs and their visibility helper. Grant it schema USAGE and only the columns used by the fixed queries below and the owner predicate; add SELECT-only RLS policies `TO projection_owner USING (true)` on those specific tables. It has no mutation privileges, Auth/PII-table grants or arbitrary SQL entry point. Hosted role-creation/ownership privileges must be verified before provisioning; do not silently substitute a broadly exposed privileged function.
- Revoke function EXECUTE from PUBLIC before granting named API functions. Pin `search_path = ''`, qualify every object and enable row_security. The visibility helper is executable only by projection_owner, not directly by clients. Default privileges must not expose later functions.

```sql
-- Representative grants: repeat the SELECT-only policy for every explicitly
-- enumerated source table used by the projections/predicate; never grant ALL TABLES.
REVOKE SELECT ON public.media_assets, public.media_asset_versions,
  public.media_references, public.site_settings FROM anon;
-- Audit/revoke any older column grants as well: table REVOKE does not remove them.
GRANT USAGE ON SCHEMA public TO projection_owner;
GRANT SELECT (id, provider, title, alt_text, caption, width, height,
  lifecycle_state, delivery_visibility, current_version_id, flickr_static_url,
  static_asset_key, mime_type, focal_point, source_page_url, attribution_credit) ON public.media_assets TO projection_owner;
GRANT SELECT (id, media_asset_id, imagekit_file_path, is_private_file,
  lifecycle_state) ON public.media_asset_versions TO projection_owner;
GRANT SELECT (key, id, value_json, is_public, publication_status, published_at)
  ON public.site_settings TO projection_owner;
CREATE POLICY projection_media_read ON public.media_assets
  FOR SELECT TO projection_owner USING (true);
-- Equivalent policies/column grants are required on media_asset_versions,
-- site_settings, media_references and the predicate's explicit public owner tables.

CREATE FUNCTION public.get_public_settings(p_keys text[])
RETURNS TABLE (key text, value_json jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' SET row_security = on
AS $$
  SELECT ss.key, ss.value_json FROM public.site_settings ss
  WHERE cardinality(p_keys) BETWEEN 1 AND 50 AND ss.key = ANY(p_keys)
    AND ss.is_public = true AND ss.publication_status = 'published'
    AND ss.published_at IS NOT NULL AND ss.published_at <= now()
$$;

CREATE FUNCTION public.get_public_media(p_ids uuid[])
RETURNS TABLE (id uuid, provider public.media_provider, title text,
  alt_text text, caption text, width integer, height integer, public_delivery_path text,
  mime_type text, focal_point text, source_page_url text, attribution_credit text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' SET row_security = on
AS $$
  SELECT ma.id, ma.provider, ma.title, ma.alt_text, ma.caption, ma.width, ma.height,
    CASE ma.provider WHEN 'imagekit' THEN mv.imagekit_file_path
      WHEN 'flickr' THEN ma.flickr_static_url ELSE ma.static_asset_key END,
    ma.mime_type, ma.focal_point, ma.source_page_url, ma.attribution_credit
  FROM public.media_assets ma
  LEFT JOIN public.media_asset_versions mv
    ON (mv.media_asset_id, mv.id) = (ma.id, ma.current_version_id)
  WHERE cardinality(p_ids) BETWEEN 1 AND 50 AND ma.id = ANY(p_ids)
    AND public.is_publicly_visible_media(ma.id)
    AND (ma.provider <> 'imagekit' OR
      (mv.lifecycle_state = 'active' AND mv.is_private_file = false))
$$;
ALTER FUNCTION public.get_public_media(uuid[]) OWNER TO projection_owner;
ALTER FUNCTION public.get_public_settings(text[]) OWNER TO projection_owner;
REVOKE ALL ON FUNCTION public.get_public_media(uuid[]),
  public.get_public_settings(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_media(uuid[]),
  public.get_public_settings(text[]) TO anon, authenticated;
```

The media RPC preserves Flickr attribution/source URLs and only returns this fixed public projection; it never returns upload tokens, private delivery paths, consent notes or internal owner metadata. Public settings are per-key schema-validated so public JSON cannot contain private operational settings. Missing/ineligible requested IDs are omitted without existence diagnostics.

`is_publicly_visible_media(uuid)` is a schema-qualified, fixed-query boolean helper, owned by projection_owner with empty search_path, whose query is `SELECT EXISTS (SELECT 1 FROM public.media_assets ma WHERE <predicate below>)`. It uses only these enumerated relationships/columns, with matching SELECT grants/RLS to that role; the role cannot be assumed by anon/authenticated. Its EXECUTE is revoked from PUBLIC and granted only to projection_owner. Private templates, revisions and queued emails are never public owners:

```sql
ma.id = p_media_id
AND ma.lifecycle_state = 'active'
AND ma.delivery_visibility = 'public'
AND (
  EXISTS (SELECT 1 FROM public.events e WHERE e.cover_media_id = ma.id AND e.publication_status = 'published' AND e.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.news_articles n WHERE n.cover_media_id = ma.id AND n.publication_status = 'published' AND n.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.gallery_items gi JOIN public.gallery_albums ga ON ga.id = gi.album_id
             WHERE gi.media_asset_id = ma.id AND gi.publication_status = 'published' AND gi.published_at <= now()
               AND ga.publication_status = 'published' AND ga.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.gallery_albums ga WHERE ga.cover_media_id = ma.id AND ga.publication_status = 'published' AND ga.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.officer_profiles op JOIN public.leadership_terms lt ON lt.id = op.term_id
             WHERE op.portrait_media_id = ma.id AND op.portrait_consent_status IN ('historical_owner_authorized', 'verified_consented')
               AND op.publication_status = 'published' AND op.published_at <= now()
               AND lt.publication_status = 'published' AND lt.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.projects p WHERE p.cover_media_id = ma.id AND p.publication_status = 'published' AND p.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.technical_communities tc WHERE tc.cover_media_id = ma.id AND tc.publication_status = 'published' AND tc.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.resources r WHERE r.media_asset_id = ma.id AND r.publication_status = 'published' AND r.published_at <= now())
  OR EXISTS (SELECT 1 FROM public.media_references mr JOIN public.site_settings ss ON ss.id = mr.owner_id
             WHERE mr.media_asset_id = ma.id AND mr.owner_type = 'site_setting' AND ss.is_public = true AND ss.publication_status = 'published' AND ss.published_at <= now())
)
```

**R1 acceptance:** `T-R1` must positively retrieve eligible media/settings through RPC while direct base-table reads fail, and prove is_public=false, null/future timestamps, draft parents, private files, revision/template-only references and internal columns never leak. An API that rejects every request fails this test.

### 3.4 Idempotent Two-Phase Invitation Acceptance & Initial Admin Bootstrap (`B3`)
Because `supabase.auth.admin.createUser()` (GoTrue HTTP API) and application SQL writes cannot share one distributed XA transaction automatically:
1. **Email-Bound Claim Lease (`admin-auth-invitations`):**
   - Locks `admin_invitations WHERE token_hash = $1 FOR UPDATE`. Rejects if `revoked_at IS NOT NULL`, `accepted_at IS NOT NULL`, or `expires_at <= now()`. Sets `claiming_started_at = now()`.
   - Calls `supabase.auth.admin.createUser({ email: invite.email, email_confirm: true, password })` using **exclusively** `invite.email` from the locked DB row (ignoring any client-supplied email string so an invite token can never be bound to a different email!).
   - If `createUser` returns `"User already registered"` from a prior partial attempt whose network connection dropped before step 3, looks up the existing `auth.users` row matching `invite.email` (only while `invite.accepted_at IS NULL AND invite.claiming_started_at IS NOT NULL`) and reconciles idempotently.
   - Calls SQL RPC `public.finalize_admin_invitation(p_invite_id, p_auth_user_id, p_full_name)` which atomically upserts `user_profiles`, inserts `user_role_assignments`, marks `accepted_at = now(), accepted_user_id = p_auth_user_id`, and writes `audit_activity_logs`.
2. **Initial Bootstrap & Break-Glass Recovery (`B3`):**
   - One-time CLI bootstrap script (`scripts/bootstrap-initial-admin.mjs`, run locally against staging/production service credentials by Gilbert, never exposed as a public endpoint) creates the initial `ADMIN` account only when `SELECT count(*) FROM public.user_role_assignments WHERE role = 'ADMIN'` equals `0`, requiring immediate TOTP MFA enrollment on first login.

---

### 3.5 Concurrent Ownership and Version-Scoped Fences (`R2`)

The ownership trigger contract is FK-equivalent only with locks, not an existence SELECT alone:

1. Every reference/revision/assignment insert or owner-key update locks its **concrete owner row FOR KEY SHARE before asset/version locks**. The owner mapping is a hardcoded CASE over the existing enumerated tables; reject unknown types, missing rows and caller-supplied table/column identifiers. Primary keys are immutable. A representative VOLATILE PL/pgSQL fragment is:

```sql
CASE p_owner_type
  WHEN 'event' THEN
    PERFORM 1 FROM public.events WHERE id = p_owner_id FOR KEY SHARE;
  WHEN 'site_setting' THEN
    PERFORM 1 FROM public.site_settings WHERE id = p_owner_id FOR KEY SHARE;
  -- Explicit branches for every permitted owner type; no caller-driven EXECUTE.
  ELSE RAISE EXCEPTION 'UNSUPPORTED_OWNER' USING ERRCODE = '23503';
END CASE;
IF NOT FOUND THEN
  RAISE EXCEPTION 'OWNER_NOT_FOUND' USING ERRCODE = '23503';
END IF;
-- Only after owner admission: lock parent asset, then version, then mutate graph.
```

2. Owner deletion obtains the conflicting owner-row lock before cleanup. A BEFORE DELETE guard rejects protected retained revisions; AFTER DELETE removes only the exact owner's references/assignments and eligible revisions in the **same transaction**. Cleanup executes a fresh query after lock acquisition under READ COMMITTED; serialization/deadlock errors at stronger isolation abort/retry the whole operation. No remote I/O occurs within it. Thus reference-first makes delete wait and then clean up the committed reference; delete-first makes later owner admission fail. Do not use STABLE helpers/cached snapshots for these mutation checks.
3. Direct owner media fields, body media arrays, revision snapshots and template/outbox references synchronize atomically; failure rolls back both owner and graph changes. New owners are inserted and synchronized in one transaction; their UUID cannot be attached by another transaction until committed. Callers cannot set created_by on update or forge graph/lifecycle/assurance fields. Relationship-bearing bulk/create/delete operations use scoped RPC transactions which pre-lock existing owners (both old and new when changing ownership) sorted by fixed table rank/UUID, then assets by UUID, then versions by UUID. Row triggers remain the defense on every permitted direct write. Retry deadlocks/serialization failures from a bounded retry loop with the same operation idempotency key.
4. Version pruning locks parent then target version, verifies the target is neither current nor within the configured previous-version target and has zero pinned references. It fences and later purges **only that version**. Parent lifecycle/current pointer and other versions remain active. Whole-asset deletion fences the parent and every version only after zero total references and eligible manual/orphan authorization are confirmed. Any reference (protected or otherwise) prevents its target's deletion; all immutable owners must pin an exact version. Reclaim quota only after remote success/reconciliation. Flickr/static_repo never enter remote deletion.

**R2 acceptance:** `T-R2` uses two independent connections and barriers to exercise owner-delete versus insert/update of each graph type in both interleavings, direct cover/body changes, protected deletion and rollback. No orphan may commit. `T-R2-V` prunes unreferenced v1 while referenced current v3 stays public, then pauses whole-asset deletion after fence commit and proves attachment is rejected. No additional registry table is introduced.

## 4. Module → Permission → Scope → Boundary → Acceptance Traceability Matrix

| Dashboard / Public Module | Required Capability (& MFA) | Resource Scope | Execution Boundary (PostgREST vs. Edge / RPC) | Acceptance Test ID |
| :--- | :--- | :--- | :--- | :--- |
| **Public Content & Search** (`/`, interior pages, `/search`) | `anon` (account-free) | `published` + `published_at <= now()` + published parent | Allowlisted editorial invoker views/search with column grants; media/settings via §3.3 fixed-projection RPCs | `T-RLS-01`, `T-RLS-02` |
| **Public Forms & `/contact`** | `anon` (mandatory `full_name` + `email`) | Published `form_versions` within active Kigali window | `get_public_form()` RPC (read) + `public-form-submit` Edge Function (write) | `T-FORM-01`..`04` |
| **Session Check-In (`/attend/:token`)** | `anon` (+ inbox pass/OTP to link registration) | Active unrevoked `session_qr_tokens` + open Kigali window | `public-attendance-checkin` Edge Function -> `admit_session_attendance()` SQL transaction | `T-ATT-01`..`05` |
| **Editorial Drafting** (`news`, `events`, `projects`, `communities`) | `content.edit` (`EDITOR+`) | Draft/in-review rows (`published` rows read-only to `EDITOR`) | Authenticated PostgREST + `enforce_editorial_audit_columns` trigger | `T-RBAC-01` |
| **Content Publishing & Archiving** | `content.publish` (`APPROVER`/`ADMIN` + **`aal2`**) | Branch-wide | Authenticated PostgREST single `UPDATE` policy + revision snapshot trigger | `T-RBAC-02` |
| **Leadership & Charter Verification** | `leadership.manage` (`ADMIN` + **`aal2`**) | Branch-wide | Authenticated PostgREST + consent/charter `CHECK` constraints | `T-GOV-01`, `T-GOV-02` |
| **Session Ops & Manual Check-In** | `attendance.checkin` (`COORDINATOR+`) | Assigned or own `event`/`event_session` (`staff_resource_assignments`) | Authenticated RPCs (`create_qr_token`, `record_manual_attendance`) | `T-RBAC-03`, `T-ATT-04` |
| **Window Override & Corrections** | `attendance.override` (`APPROVER`/`ADMIN` + **`aal2`**) | Branch-wide | Authenticated RPC `apply_attendance_correction()` (requires `reason` `10..500` chars) | `T-ATT-05` |
| **Media Upload, Replace & Flickr URL** | `media.upload` (`EDITOR+`) | Branch-wide | `admin-media-imagekit` (signed upload/private URL) & `admin-media-flickr` (URL/oEmbed) | `T-MED-01`..`03` |
| **Manual Recycle-Bin Purge** | `media.purge` (`ADMIN` + **`aal2`**) | `trashed` ImageKit assets with `0` references | `prepare_media_deletion()` fenced SQL RPC -> `worker-queues` | `T-MED-04`, `T-MED-05` |
| **Contact PII Triage & CSV Export** | `contact.view_pii` / `exports.csv` (`APPROVER`/`ADMIN` + **`aal2`**) | Branch-wide | Scoped RLS `SELECT` + Edge/RPC formula-escaped CSV export with mandatory audit log | `T-SEC-01`, `T-SEC-02` |
| **CCC Templates, Campaigns & Auth Hook** | `communications.draft` (`EDITOR+`); `communications.approve_send` (`APPROVER`/`ADMIN` + **`aal2`**) | Branch-wide (`claim_brevo_quota_units` UTC ledger) | `auth-send-email-hook` + `admin-communications` + `worker-queues` + `brevo-webhook` | `T-CCC-01`..`05` |
| **Team Invitations, Roles & Quotas** | `team.manage` / `system.manage` (`ADMIN` + **`aal2`**) | Branch-wide (last-admin + anti-self trigger) | `admin-auth-invitations` Edge Function + `update_staff_role()` RPC | `T-RBAC-04`, `T-RBAC-05` |

---

## 5. Remediated Edge Function & Operational Queue Contracts (`B4`, `B5`, `B6`)

### 5.1 Consolidated Edge Function Inventory (`11` Functions)
1. **`auth-send-email-hook`** *(NEW — `B5`)*: Receives HMAC-verified Supabase Auth `Send Email` Hook events, renders institution-owned approved `'auth_security'` template versions, atomically reserves one P0 unit **per actual recipient delivery** (including both secure email-change recipients) under §5.3 from `email_daily_quota_ledger`, dispatches immediately via Brevo HTTP API without storing raw Auth tokens/HTML in DB logs, and surfaces honest `503` quota-exhaustion errors if `300/300` is reached.
2. **`public-form-submit`**: Enforces mandatory `full_name` + canonical `lower(btrim(email))`, `<= 64 KB` size, hashed-IP rate limiting, immutable `form_versions` validation, hidden-field rejection, atomic capacity/waitlist locking, and `checkin_pass_token_hash` issuance on `event_registrations`.
3. **`public-attendance-checkin`**: Coordinates QR verification, `admit_session_attendance()` locking, inbox-delivered pass / 6-digit `attendance_email_challenges` OTP verification before linking any existing `event_registrations` row (`B6`), and email + normalized phone duplicate prevention.
4. **`public-preferences`**: Handles non-expiring `preference_token_hash` topic updates & RFC 8058 one-click marketing unsubscribes (`marketing_consent_status = 'unsubscribed'`) without blocking `P0`/`P1` requested security/transactional mail (`B5`, `HP1`).
5. **`admin-auth-invitations`**: Email-bound two-phase idempotent invitation creation, expiry replacement, and acceptance (`B3`).
6. **`admin-media-imagekit`**: Quota reservation (`declared_bytes` + active bytes `<= 3 GB`), immutable separate-file version creation, `isPrivateFile = true` upload + short-lived (`300s`) signed URL generation for `private_restricted` assets (`B4`).
7. **`admin-media-flickr`**: Keyless URL-based IEEE Rwanda Flickr `/photos/ieeerwanda/` owner validation + public oEmbed ingestion (`bytes = 0`), with feature-flagged API-key album sync slot (`Q9`, `HP4`).
8. **`admin-communications`**: Post-interpolation HTML + URL allowlist sanitizer, `[TEST]` dispatch (counted against `email_daily_quota_ledger`!), dynamic University-wide segment evaluation, and `140/day` `P2+P3` UTC multi-day spillover scheduling.
9. **`brevo-webhook`**: Signed event processor updating delivery counters, reconciling `unknown_pending_reconcile` timeouts, and inserting `hard_bounce` / `spam_complaint` into `email_suppressions`.
10. **`worker-queues`** *(single canonical queue worker name across M, D & P)*: Drains eligible non-Auth/non-OTP `email_outbox_queue` rows via §5.3 envelope reservations (the only caller of `claim_brevo_quota_units()`), executes `automation_executions`, and processes fenced `media_deletion_queue` leases (`pending_remote_delete` -> ImageKit `DELETE` -> `purged`).
11. **`worker-maintenance`** *(single canonical maintenance worker name across M, D & P)*: Sweeps `168-hour` abandoned ImageKit uploads (`Q6`, **never** auto-purging Recycle Bin `trashed` items!), runs `scrub_expired_pii()` across JSON/corrections/queues recording `pii_erasure_ledger` tombstones (`HP3`), prunes `audit_activity_logs` (`>365d`) and `api_rate_limits` (`>48h`), syncs provider quotas + secondary backup freshness alerts; erasure uses §6.3 write-ahead journaling before redaction, and primary monitoring remains external under §6.4.

### 5.2 Race-Free Two-Phase Media Deletion Fencing Sequence (`B4` Remediated)

This sequence is **whole-asset deletion only**. Version-only pruning uses §3.5: fence/purge only the eligible old version, leaving the parent and referenced current version active. Whole-asset zero-reference checks include all versions and direct synchronized owner fields; protected assets and automatic Recycle Bin purge are excluded.
```mermaid
sequenceDiagram
    participant Actor as Officer (Manual Purge) / Orphan Trigger
    participant PG as PostgreSQL (Row Lock Fence)
    participant Concurrent as Concurrent Editor Attachment
    participant Worker as Edge worker-queues
    participant IK as ImageKit API

    Actor->>PG: BEGIN; SELECT media_assets, media_asset_versions FOR UPDATE
    PG->>PG: Verify provider='imagekit' AND COUNT(media_references)=0
    PG->>PG: UPDATE lifecycle_state = 'pending_remote_delete'
    PG->>PG: INSERT INTO media_deletion_queue (status='queued')
    Actor->>PG: COMMIT (Fence is now durably closed!)
    Concurrent->>PG: INSERT INTO media_references (asset_id / version_id)
    PG-->>Concurrent: REJECTED by validate_and_fence_media_reference() ('pending_remote_delete')
    Worker->>PG: Claim lease (FOR UPDATE SKIP LOCKED, locked_until=now()+2m)
    Worker->>IK: DELETE /v1/files/{imagekit_file_id} (outside DB tx)
    IK-->>Worker: 204 No Content (or 404 Not Found -> idempotent crash recovery)
    Worker->>PG: UPDATE media_deletion_queue='completed', lifecycle_state='purged'
```

---

### 5.3 Auth Coverage, Recipient Reservations and Secret Handling (`R3`)

**No hardcoded one-email-per-hook assumption.** Every approved mail action expands to a deterministic list of recipient deliveries before quota reservation. Each recipient is a distinct outbox/reservation row; one recipient unit permits one provider submission only, including tests and OTPs. M §7.1's 300/290/50/100/140 owner budgets remain unchanged.

| Auth/application action | Institution-owned template and expected delivery contract |
|---|---|
| Account confirmation, invite, recovery, magic-link/email OTP, reauthentication (when enabled) | Explicit approved auth template per provider action; normally one recipient, verified from the supported Hook payload/configuration |
| Secure email change | Old-address and new-address templates with their **respective** tokens; reserve both deliveries atomically before sending either. A configuration requiring one recipient instead reserves one. Never reuse the wrong token or silently downgrade secure change. |
| Password/email/phone change, MFA-factor and linked-identity security notifications | Inventory every enabled notification and prove its institution-owned Brevo route. Do **not** assume Send Email Hook covers notifications merely because it covers recovery. Unsupported built-in notification paths must be disabled only after an equivalent approved Brevo notification path is proven; required notifications remain an activation blocker until that route exists. |
| Attendance verification, registration passes, confirmations, tests, alerts, campaigns | Approved application templates; OTP is P0, passes/confirmations P1, tests count within P2/P3. No external monitor or dashboard send may bypass the same ledger. |

**Internal API:** `reserve_delivery_envelope(envelope_key, validated_action, approved_template_version, recipient_keys[], priority, expires_at)` is executable only by trusted server identities. Browser input cannot choose recipients, auth action, priority or assurance. It returns reserved delivery IDs/lease, existing accepted status, `PENDING_RECONCILIATION`, `EXPIRED`, or `QUOTA_EXHAUSTED`. It returns no secrets. Provider-event IDs and recipient keys are keyed hashes; no token/OTP enters a DB key or error message in plaintext.

1. Verify the Hook signature, timestamp (bounded replay window) and action against the configured allowlist **before** invoking any reservation. Replayed/retried logical events use the same keyed envelope/recipient idempotency keys; if provider request IDs change, deduplicate by an HMAC of the stable action/user/recipient/token-purpose fingerprint. Keys/secrets are versioned in Edge secrets, never VITE variables.
2. One short SQL transaction locks a delivery-envelope advisory key, reads/locks any existing recipient rows, inserts absent reservation rows, then locks today's ledger row. Reserve the whole unsent recipient set atomically or roll back all new reservations on insufficient budget. Uniqueness of idempotency_key is the final duplicate barrier. Recipient order and lock order are deterministic. Only this transaction calls claim_brevo_quota_units; a retry of the same accepted/reserved delivery never increments its counter again.
3. Commit before Brevo HTTP. Immediately recheck lease, expiry and dispatch-day validity. Hook/Auth and OTP deliveries render in memory and dispatch promptly; they are never handed to the normal delayed outbox worker. Accepted retries return success without resending; expired/uncertain delivery returns a typed bounded failure. A timeout stays conservatively charged and blocks blind resend until verified provider idempotency or reconciliation establishes the outcome. Missing provider capabilities fail closed, not a fabricated exactly-once guarantee.
4. `unknown_in_flight` is a subset of claimed units, not an extra independent allowance. At UTC rollover, serialize ledger initialization and carry/debit all unresolved prior-day recipient units into the new day's available allowance until the actual provider charge day is established. A dispatch with an old reservation must revalidate the current day before HTTP. Test in-flight calls across midnight; resetting a counter while old calls are unresolved is forbidden. Seed actual account usage at activation and pause on unexplained provider-account drift; unaccounted manual SMTP/API/campaign sends are prohibited.
5. Auth/OTP audit rows store only template/version, action, keyed recipient fingerprint, outcome, timestamp and provider message ID. `recipient_email`, `recipient_name`, `rendered_html`, `rendered_text` and credential ciphertext are NULL for those classes. Subjects/headers are non-secret fixed metadata or omitted; raw requests, URLs, credentials, provider bodies/errors, traces and webhook payloads are never logged. Failures are mapped to fixed error codes. Provider-returned data is allowlisted before storage. Generic workers exclude auth_hook_audit and in-memory OTP rows.

```sql
-- Additional outbox invariant; do not rely only on a nullable HTML convention.
CHECK (credential_class = 'none' OR (rendered_html IS NULL AND rendered_text IS NULL));
CHECK (credential_class NOT IN ('auth','attendance_otp') OR
  (recipient_email IS NULL AND recipient_name IS NULL AND rendered_html IS NULL
   AND rendered_text IS NULL AND credential_payload_ciphertext IS NULL));
-- Envelope rows, daily counter updates and lease creation COMMIT together.
-- Their write RPCs: REVOKE EXECUTE FROM PUBLIC, anon, authenticated;
-- grant only the trusted sending service identity. No HTTP occurs in that transaction.
```

Registration passes awaiting P1 dispatch may have an AEAD-encrypted delivery payload, purpose-bound to outbox row/generation/expiry, with a separate versioned Edge key. Decrypt/render only during dispatch; remove ciphertext on success/expiry. Never persist proof-bearing rendered bodies or allow ordinary staff to read ciphertext. Authentication/OTP secrets have no such persisted-payload exception.

**Provider gates (not assumptions):** capture supported Hook action/notification payloads, signature/retry/error behavior, secure email-change token mapping, project-level configurability, Brevo recipient accounting/reset behavior and idempotency/reconciliation support. Use official documentation evidence where available and staging evidence where it is not. A missing capability blocks the affected live flow; it does not permit generic templates, another email provider or an SMTP bypass. Required executable cases: `T-R3` in P §4.

### 5.4 Account-Free Attendance Proof and Abuse Contract (`R4`)

Full name and canonical email remain mandatory; phone remains optional in the default mode. A room QR authorizes the check-in flow, not registration ownership. Proofs are bound to purpose, canonical registration identity, parent event/session and generation. The server derives identity_assurance; clients cannot submit that flag or lifecycle/redaction metadata.

- **Personal pass:** generate 32 random bytes using the runtime CSPRNG and store SHA-256 only. Set pass_expires_at to the earlier of event end +24h and issuance +90d; issue a fresh approved-template pass if needed for a later event. Require confirmed registration, matching event/session, current generation, no revocation and valid time. Rotation increments generation and invalidates the previous hash; cancellation/revocation is checked on every admission under lock. The 8-character ticket reference is a lookup aid **only**, never sufficient proof. A reusable event pass may admit once to each eligible session; per-session unique attendance prevents replay from creating another record.
- **OTP:** unbiased CSPRNG six-digit generation (preserve leading zeroes). Store HMAC-SHA256 under a versioned server pepper over `purpose|challenge_id|session_id|registration_id|generation|code`; never an unkeyed six-digit hash. The pepper is not in DB dumps. Compare in constant time in the trusted runtime. Challenge lifetime is 10 minutes; newer successful issuance supersedes the previous challenge. An opaque 256-bit flow capability is returned to the browser; its hash binds verification, without exposing a registration ID or whether that email exists.
- **Bounded configurable safety defaults:** issue at most once per 60s and 3 times/15m per canonical email+session; at most 20 issues/15m per IP and 10/day per email. Verify at most 5 attempts/15m per email+session across **all replacement challenges** and 60 attempts/15m per IP, as well as the per-challenge 5-attempt maximum. Failed/expired/unknown flow attempts consume rate-limit budget. HMAC-keyed scope counters in api_rate_limits are updated atomically; resending never resets the cumulative budget. A separate configurable attendance-OTP daily anti-abuse cap (initial proposal 30/day) is checked before P0 reservation; changing it must preserve Q5's account budget. Tune event/NAT limits only through audited settings, with officer verification available when a legitimate participant is throttled.
- **Issue API:** `POST public-attendance-checkin/challenges` accepts room token, full_name/email and request idempotency key. Validate the active room/window, payload and abuse budgets before mail creation. In a short transaction lock session → QR token → registration → challenge/counter scopes in a consistent order, invalidate old generations and reserve P0 mail via §5.3. Commit, then render/send the institution-owned OTP in memory. Return the same bounded `202` shape/flow capability for unknown, throttled, suppressed and known addresses; provide no account-enumeration diagnostics. No sending on exhausted quota; never fall back to another provider.
- **Verify/admit API:** `POST public-attendance-checkin/admit` accepts flow capability/code or personal pass plus form responses and idempotency key. Validate HMAC outside a transaction only as a candidate check. A single admission transaction re-locks the session, QR token, registration, challenge and relevant abuse counters, rechecks the candidate's HMAC/generation/expiry and all window/revocation/status constraints, commits denied verification attempts/cumulative rate counters without raising a transaction-rolling exception, and returns a generic denial; for a valid proof it atomically marks the correct challenge consumed **and** inserts attendance/form answers/confirmation outbox. An attendance-write failure rolls back consumption and attendance together, but never refunds an already committed invalid-attempt budget. A correct verification is not reported successful before that commit. Concurrent verification has exactly one winner; a retry returns the prior non-secret idempotent result, never another attendance row. Runtime-to-SQL verified-proof assertions are internal and purpose-bound; no public RPC accepts a caller-provided `email_otp_verified` boolean.

```sql
-- Conditional phone semantics, replacing the unconditional phone index.
CREATE UNIQUE INDEX attendance_unique_active_phone_idx
  ON public.attendance_records (session_id, phone_normalized)
  WHERE attendance_status = 'present' AND enforce_phone_uniqueness
    AND phone_normalized IS NOT NULL AND anonymized_at IS NULL;
CHECK (NOT enforce_phone_uniqueness OR anonymized_at IS NOT NULL
       OR phone_normalized IS NOT NULL);
```

The server-controlled enforce_phone_uniqueness flag is copied from the **locked** session. A policy change locks the session and updates all active flags in the same transaction; switching to strict mode fails if existing phone duplicates cannot satisfy the new rule, without deleting records. Clients cannot alter that flag. In email-only mode distinct participants can share a provided phone; strict mode enforces both canonical email and phone uniqueness. Required executable cases: `T-R4` in P §4.

## 6. Safe Legacy Cutover, Encrypted Off-Site Backup & Restore Rehearsal (`B7`, `HP3`, `HP5`)

### 6.1 Restartable Expand → Preserve → Backfill → Reconcile → Cutover Plan (`B7`)
1. **`0001_preserve_and_quarantine_legacy.sql`:**
   - Creates `SCHEMA IF NOT EXISTS legacy_archive` (`REVOKE ALL ON SCHEMA legacy_archive FROM anon, authenticated`).
   - If `public.contact_messages`, `public.events` (where `id` is `bigint`), or `public.updates` exist:
     - Revokes all `anon`/`authenticated` table privileges and drops permissive policies immediately.
     - Copies **every single row verbatim** (zero filtering of "fixtures" vs "real" data!) into `legacy_archive.contact_messages_raw`, `legacy_archive.events_raw`, and `legacy_archive.updates_raw` along with `preserved_at` and per-row SHA-256 payload digest.
     - Renames `bigint` `public.events` → `legacy_archive.events_v0_table`, `public.updates` → `legacy_archive.updates_v0_table`, and `public.contact_messages` → `legacy_archive.contact_messages_v0_table` **only after** `ASSERT (raw_count = source_count)` succeeds inside the transaction—eliminating the `public.events` naming/type collision before UUID tables are created!
2. **`0002`–`0008` (Expand New Schema, Constraints, Views & RLS):** Creates the 45 normalized `public` tables, composite FKs, triggers, editorial `security_invoker` views with column grants, media/settings projection RPCs (§3.3), and single-policy RLS contracts.
3. **`0009_classified_backfill_and_reconciliation.sql`:**
   - Classifies `legacy_archive.*_raw` rows transparently (`classification IN ('known_dev_fixture', 'migrated_record')`) in `legacy_archive.id_mappings` (`legacy_table`, `legacy_bigint_id`, `classification`, `target_table`, `target_uuid`), backfilling `migrated_record` rows as `publication_status = 'draft'` (requiring officer review before going public) while keeping 100% of raw rows intact in `legacy_archive`.

### 6.2 Encrypted Backup and Clean Restore Contract (`R5`)

- Keep daily age X25519-encrypted pg_dump plus mandatory pre-migration snapshots. **RPO 24h/RTO 2h are targets to rehearse**, not guarantees from GitHub/Supabase cron. Use a privileged, restricted export identity so required rows/RLS/functions/grants and Auth dependencies are included; migration/bootstrap credentials and Edge decryption/signing keys are never in artifacts or logs. Hosted Auth export/restore permissions and target-version compatibility are explicit staging gates; use supported provider tooling where required rather than assuming pg_restore can overwrite managed schemas safely.
- Encrypt on the ephemeral runner with the institution's public recovery key before uploading private Actions artifacts (14-day configured retention). Offline private recovery keys remain with Gilbert/institutional custodians. Pin trusted backup workflow dependencies and branches, restrict environment secrets and artifact download, disable execution for untrusted PR code, verify artifact digest/decryption in rehearsal, and alert on size/usage exceeding the real account allowance. Compressed-size and minute budgets are planning estimates, not measured entitlements. Current account/plan quotas must be documented before enabling schedules.
- The database dump includes public, legacy_archive and required Auth dependencies plus a provider media/secret-name inventory. ImageKit original files, static files and encryption keys are not recovered by pg_dump; verify their separate inventory/custody and restore assumptions. No remote media mutation occurs during restore reconciliation without separate approval.
- A database dump is **not** the authoritative latest erasure journal. Recovery uses the independently durable journal in §6.3, with checkpoint verification, replay of every applicable erasure intent and current retention evaluation before any public/staff read or queue dispatch.

### 6.3 Write-Ahead Off-Site Erasure and Fail-Closed Recovery (`R5`)

**Chosen durable boundary:** a separate institution-controlled **private GitHub recovery-journal repository**, not the application repo, stores append-only age-encrypted erasure manifests and a signed sequence/hash-chain head. This uses the existing GitHub provider; no new public tables or application backend is introduced. A narrowly installed server-side GitHub App may append to that repository only. Recovery private keys remain offline; signing/verification keys are versioned separately from DB dumps. Repository write privileges, immutable-entry enforcement, conditional head updates, retention/storage and recovery-read access must pass `G-R5-JOURNAL` before live erasure is enabled. No GitHub write is executed during this architecture phase.

**Three bounded steps; no HTTP inside a database transaction:**

1. `prepare_pii_erasure(operation_id, server_authorized_scope)` locks affected rows, expands the complete allowlisted target manifest and stores an immutable `prepared` ledger row. Scope includes base submissions/registrations/attendance/contacts, correction JSON, reviewer notes, linked notifications/free text, proof payloads and mail logs, related consent-bearing content as applicable, and **all raw and retained legacy copies** via id_mappings/legacy bigint keys. Client-supplied table names, raw SQL, masks and actor identities are rejected. Pending targets are quarantined from ordinary staff/public reads and dispatch; data is not yet reported erased. Commit.
2. Outside SQL, append the encrypted manifest under its operation ID; sign its digest, sequence, predecessor hash and policy version. Advance the journal head by compare-and-swap against the previously read immutable Git commit/head. A conflict reloads and retries; an existing identical operation returns its original receipt, while a different digest is rejected. The GitHub acknowledgement plus verified signed head/entry is the durable receipt. A timeout is reconciled by operation ID before proceeding. Authoritative intents cannot be canceled after durable append; an interrupted operation is completed/replayed conservatively.
3. `apply_journaled_erasure(operation_id, verified_receipt)` is a server-only transaction: verify manifest digest/receipt, acquire the same target locks, redact **all** listed copies atomically, scrub eligible free-text/JSON values using per-schema allowlists (drop unrestricted free text rather than attempting unreliable name detection), and mark `applied`. No unjournaled deletion is allowed. Crash before append leaves a quarantined pending operation; crash after append allows deterministic application or restore replay. Acknowledged completion requires both the durable journal and SQL commit. Automatic retention uses the same protocol, including short-lived PII queues.

The four canonical legacy preservation tables remain contact_messages_raw, events_raw, updates_raw and id_mappings. Up to three moved originals (contact_messages_v0_table, events_v0_table, updates_v0_table) are **additional transitional retained objects**, never silently dropped to meet a count. Initially preserve every row and its digest; once retention/verified erasure applies, redact/remove sensitive copies under the journaled workflow and retain non-PII reconciliation evidence. Apply masks to legacy payload JSON, original columns and sensitive derived digests as necessary. The manifest supports schema-qualified **allowlisted** table identities and primary-key objects for both UUID and bigint rows; it no longer assumes every erasure key is UUID. Replays use fixed table/column mappings, not interpolated client SQL. Preserve the separate authorization for any retirement of originals.

**Recovery state machine:**

- Restore into an isolated instance with application API grants/traffic, workers and scheduled jobs disabled. Verify backup integrity and provider-compatible restore procedure.
- Fetch and verify the **current off-site signed head** and complete journal chain, independent of the restored dump. Compare against the recovery custody/watchdog high-water checkpoint. A stale/rolled-back head, gap, invalid signature, unavailable current source or missing keys keeps recovery quarantined; an older ledger from the dump is never substituted.
- Replay every authoritative intent, even if its old DB operation was only prepared/journaled, using deterministic masks and policy cutoff. Re-evaluate retention at recovery time, reconcile legacy mappings and scrub linked copies; block reopening on any unknown target/schema/policy version. Late retries re-read the journal until a stable verified head is obtained. Pause new erasure intake during final cutover, or prove no intents advanced beyond the replayed head.
- Reconcile safe media inventory, invalidate/reconcile pre-restore proofs, leases and uncertain delivery jobs (never blindly resend restored Auth/OTP or accepted mail), run the negative/positive authorization suite, and require the custodian's recorded release checkpoint before reopening. Keep journal entries/checkpoints until **every** backup/export they may affect has expired or been explicitly retired, including on-demand snapshots; artifact expiry alone does not authorize tombstone deletion.

### 6.4 Independent Operational Monitoring (`R5`)

The primary watchdog does **not** run in Supabase or in the backup GitHub Actions workflow. Contract an institution-controlled always-on **operations host timer** (hourly) running a read-only health probe against GitHub backup/journal receipt metadata and Supabase reachability. It keeps a signed/verified highest-seen journal checkpoint in separate recovery custody. This is an operations tool, not a new website server or paid application provider. `G-R5-MONITOR` must demonstrate a maintained host, independent scheduler/credentials, operator coverage and a working **non-email** critical host/on-call alarm; if these cannot be provisioned, live activation stays blocked rather than claiming independent monitoring exists.

- Backup heartbeat means a verified encrypted artifact/manifest was actually uploaded, not merely a started workflow. Probe failure, missing artifact, unexpected journal rollback, overdue operation or age >36h causes nonzero health status, a durable local incident and the independent non-email alarm on the next hourly check. Report the actual last-success age, without implying 24h RPO is guaranteed. Monitor the watchdog's own pulse through the institution's operator runbook, independent of both Supabase and the backup workflow.
- Supabase-side banners/cron are secondary only. When the DB/ledger is down the monitor **must not** bypass reservations and send directly via Brevo. Persist/defer the institutional P0 alert until the shared ledger is available; the non-email alarm is the immediate failure path. No platform-generated alternative email provider is introduced.
- Test DB paused/unreachable, backup workflow disabled, GitHub API unavailable, journal inaccessible/rolled back and monitor restart. The failure must remain observable without Supabase or the backup scheduler. Operator provisioning and account/API capabilities are explicit technical verification gates, not assertions of present infrastructure.

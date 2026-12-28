-- Phase 5.2B: approved schema only; no seed, API grants, provider or feature activation.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL timezone = 'UTC';

CREATE TABLE public.leadership_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  label text NOT NULL,
  term_start date NULL,
  term_end date NULL,
  is_current boolean NOT NULL DEFAULT false,
  is_historical_baseline boolean NOT NULL DEFAULT false,
  governance_note text NULL,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.leadership_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leadership_terms FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.leadership_terms FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.officer_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_id uuid NOT NULL,
  user_id uuid NULL,
  role_title text NOT NULL CHECK (char_length(btrim(role_title)) BETWEEN 2 AND 100),
  role_group text NOT NULL DEFAULT 'executive' CHECK (role_group IN ('executive', 'counselor_advisor', 'committee_lead')),
  display_order smallint NOT NULL DEFAULT 0,
  full_name text NULL CHECK (full_name IS NULL OR char_length(btrim(full_name)) BETWEEN 2 AND 140),
  campus_or_college text NULL,
  academic_department text NULL,
  public_email text NULL,
  responsibility_summary text NOT NULL CHECK (char_length(btrim(responsibility_summary)) BETWEEN 5 AND 300),
  portrait_media_id uuid NULL,
  portrait_consent_status text NOT NULL DEFAULT 'missing' CHECK (portrait_consent_status IN ('missing', 'historical_owner_authorized', 'verified_consented')),
  consent_evidence_note text NULL,
  consent_verified_by uuid NULL,
  consent_verified_at timestamptz NULL,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (publication_status <> 'published' OR portrait_media_id IS NULL OR portrait_consent_status IN ('historical_owner_authorized', 'verified_consented')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (public_email IS NULL OR (public_email=lower(btrim(public_email)) AND public_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'))
);
ALTER TABLE public.officer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.officer_profiles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.officer_profiles FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE CHECK (key ~ '^[a-z0-9_]{3,64}$'),
  category text NOT NULL CHECK (category IN ('identity', 'contact', 'homepage_blocks', 'institutional_blocks', 'media_quota', 'email_quota', 'retention', 'integrations')),
  value_json jsonb NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  updated_by uuid NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_settings FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.technical_communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL,
  short_name text NULL,
  affiliation_tier public.community_tier NOT NULL,
  tier_badge_label text NOT NULL,
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 15 AND 500),
  body_md text NULL,
  external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://'),
  cta_label text NOT NULL DEFAULT 'Explore Community',
  charter_verified boolean NOT NULL DEFAULT false,
  charter_date date NULL,
  charter_reference text NULL,
  cover_media_id uuid NULL,
  display_order smallint NOT NULL DEFAULT 0,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (publication_status <> 'published' OR affiliation_tier NOT IN ('confirmed_sb_chapter', 'confirmed_affinity_group') OR (charter_verified = true AND btrim(coalesce(charter_reference, '')) <> '')),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(name,'') || ' ' || coalesce(summary,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.technical_communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technical_communities FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.technical_communities FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.gallery_albums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL,
  summary text NOT NULL,
  category text NOT NULL,
  event_id uuid NULL,
  flickr_album_url text NULL CHECK (flickr_album_url IS NULL OR flickr_album_url ~ '^https://www\.flickr\.com/photos/ieeerwanda/'),
  cover_media_id uuid NULL,
  captured_date date NULL,
  date_precision text NOT NULL DEFAULT 'undated' CHECK (date_precision IN ('exact', 'month_year', 'undated')),
  display_order smallint NOT NULL DEFAULT 0,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gallery_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_albums FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.gallery_albums FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 4 AND 180),
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 15 AND 500),
  body_md text NULL,
  has_detail_page boolean NOT NULL DEFAULT false,
  category text NOT NULL,
  scope public.event_scope NOT NULL DEFAULT 'IEEE UR SB',
  host_campus text NULL,
  temporal_kind text NOT NULL DEFAULT 'scheduled' CHECK (temporal_kind IN ('scheduled', 'documented_undated_archive')),
  starts_at timestamptz NULL,
  ends_at timestamptz NULL,
  timezone text NOT NULL DEFAULT 'Africa/Kigali',
  venue_name text NOT NULL,
  venue_address text NULL,
  format text NOT NULL DEFAULT 'in_person' CHECK (format IN ('in_person', 'online', 'hybrid')),
  online_url text NULL,
  cover_media_id uuid NULL,
  gallery_album_id uuid NULL,
  registration_mode text NOT NULL DEFAULT 'none' CHECK (registration_mode IN ('none', 'internal_form', 'external_link')),
  registration_form_id uuid NULL,
  external_registration_url text NULL CHECK (external_registration_url IS NULL OR external_registration_url ~ '^https://'),
  capacity integer NULL CHECK (capacity IS NULL OR capacity > 0),
  waitlist_enabled boolean NOT NULL DEFAULT false,
  is_featured_home boolean NOT NULL DEFAULT false,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  archived_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120),
  CHECK (temporal_kind = 'documented_undated_archive' OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at > starts_at)),
  CHECK (temporal_kind <> 'documented_undated_archive' OR registration_mode = 'none'),
  CHECK ((registration_mode <> 'internal_form' OR registration_form_id IS NOT NULL) AND (registration_mode <> 'external_link' OR external_registration_url IS NOT NULL)),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' || coalesce(venue_name,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.events FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.event_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180),
  description text NOT NULL DEFAULT '',
  session_type text NOT NULL CHECK (session_type IN ('WORKSHOP', 'SEMINAR', 'SYMPOSIUM', 'INDUSTRIAL_VISIT', 'CAMPUS_FORUM', 'GENERAL_MEETING', 'STUDY_GROUP', 'COMPETITION', 'WEBINAR', 'OTHER')),
  checkin_status text NOT NULL DEFAULT 'draft' CHECK (checkin_status IN ('draft', 'scheduled', 'open', 'closed', 'archived')),
  location text NOT NULL CHECK (char_length(btrim(location)) BETWEEN 2 AND 300),
  host_campus text NULL,
  session_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  attendance_opens_at timestamptz NOT NULL,
  attendance_closes_at timestamptz NOT NULL CHECK (attendance_closes_at > attendance_opens_at),
  attendance_override_until timestamptz NULL,
  checkin_policy text NOT NULL DEFAULT 'hybrid_ticket_and_walkin' CHECK (checkin_policy IN ('open_walkin', 'hybrid_ticket_and_walkin', 'registered_ticket_required')),
  duplicate_policy text NOT NULL DEFAULT 'prevent_by_email' CHECK (duplicate_policy IN ('prevent_by_email', 'prevent_by_email_and_phone')),
  checkin_form_id uuid NOT NULL,
  send_confirmation_email boolean NOT NULL DEFAULT true,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (checkin_policy <> 'registered_ticket_required' OR event_id IS NOT NULL),
  UNIQUE (id, event_id)
);
ALTER TABLE public.event_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_sessions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.news_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 180),
  excerpt text NOT NULL CHECK (char_length(btrim(excerpt)) BETWEEN 15 AND 450),
  body_md text NULL,
  has_detail_page boolean NOT NULL DEFAULT false,
  category text NOT NULL,
  date_precision text NOT NULL DEFAULT 'exact' CHECK (date_precision IN ('exact', 'month_year', 'undated_archive')),
  activity_date date NULL,
  cover_media_id uuid NULL,
  related_event_id uuid NULL,
  related_album_id uuid NULL,
  author_label text NULL,
  is_featured boolean NOT NULL DEFAULT false,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  archived_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(excerpt,'') || ' ' || coalesce(body_md,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_articles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.news_articles FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL,
  summary text NOT NULL,
  body_md text NULL,
  has_detail_page boolean NOT NULL DEFAULT false,
  technical_domain text NOT NULL,
  project_stage text NOT NULL CHECK (project_stage IN ('concept', 'prototype', 'completed', 'deployed')),
  host_campus_or_college text NULL,
  team_members_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  team_consent_confirmed boolean NOT NULL DEFAULT false,
  repository_url text NULL CHECK (repository_url IS NULL OR repository_url ~ '^https://'),
  demo_url text NULL CHECK (demo_url IS NULL OR demo_url ~ '^https://'),
  cover_media_id uuid NULL,
  source_submission_id uuid NULL,
  is_featured_home boolean NOT NULL DEFAULT false,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (publication_status <> 'published' OR team_consent_confirmed = true),
  CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,'') || ' ' || coalesce(technical_domain,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.projects FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.research_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('reading_guide', 'standards_brief', 'verified_student_publication')),
  summary text NOT NULL,
  body_md text NULL,
  has_detail_page boolean NOT NULL DEFAULT false,
  external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://'),
  ieee_society_tag text NULL,
  source_submission_id uuid NULL,
  current_revision integer NOT NULL DEFAULT 1,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  CHECK (NOT has_detail_page OR char_length(btrim(coalesce(body_md, ''))) >= 120),
  CHECK (entry_type <> 'verified_student_publication' OR (external_url IS NOT NULL AND external_url ~ '^https://(ieeexplore\.ieee\.org|doi\.org)/')),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.research_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_entries FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_entries FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL,
  category text NOT NULL,
  summary text NOT NULL,
  external_url text NOT NULL CHECK (external_url ~ '^https://'),
  eligibility_note text NULL,
  deadline_at timestamptz NULL,
  display_order smallint NOT NULL DEFAULT 0,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(name,'') || ' ' || coalesce(summary,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.opportunities FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  anchor_id text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL,
  summary text NOT NULL,
  external_url text NULL CHECK (external_url IS NULL OR external_url ~ '^https://'),
  media_asset_id uuid NULL,
  display_order smallint NOT NULL DEFAULT 0,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(summary,''))) STORED,
  created_by uuid NULL,
  updated_by uuid NULL,
  approved_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.resources FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.gallery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id uuid NOT NULL,
  media_asset_id uuid NOT NULL,
  caption text NOT NULL CHECK (char_length(btrim(caption)) BETWEEN 5 AND 400),
  photographer_credit text NULL,
  display_order smallint NOT NULL DEFAULT 0,
  is_featured_home boolean NOT NULL DEFAULT false,
  publication_status public.publication_status NOT NULL DEFAULT 'draft',
  published_at timestamptz NULL,
  CHECK (publication_status <> 'published' OR published_at IS NOT NULL),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (album_id, media_asset_id)
);
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.gallery_items FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.content_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('event', 'news_article', 'project', 'research_entry', 'technical_community', 'site_setting', 'gallery_album')),
  entity_id uuid NOT NULL,
  revision_number integer NOT NULL CHECK (revision_number > 0),
  status_at_snapshot public.publication_status NOT NULL,
  snapshot_json jsonb NOT NULL,
  change_note text NULL,
  is_protected_milestone boolean NOT NULL DEFAULT false,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, revision_number)
);
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_revisions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

ALTER TABLE public.officer_profiles ADD FOREIGN KEY (term_id) REFERENCES public.leadership_terms(id) ON DELETE RESTRICT;
ALTER TABLE public.officer_profiles ADD FOREIGN KEY (user_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.officer_profiles ADD FOREIGN KEY (portrait_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.officer_profiles ADD FOREIGN KEY (consent_verified_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.site_settings ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.technical_communities ADD FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.technical_communities ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.technical_communities ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.technical_communities ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.gallery_albums ADD FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.gallery_albums ADD FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.events ADD FOREIGN KEY (gallery_album_id) REFERENCES public.gallery_albums(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD FOREIGN KEY (registration_form_id) REFERENCES public.forms(id) ON DELETE RESTRICT;
ALTER TABLE public.events ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.events ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.event_sessions ADD FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE RESTRICT;
ALTER TABLE public.event_sessions ADD FOREIGN KEY (checkin_form_id) REFERENCES public.forms(id) ON DELETE RESTRICT;
ALTER TABLE public.event_sessions ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.news_articles ADD FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.news_articles ADD FOREIGN KEY (related_event_id) REFERENCES public.events(id) ON DELETE SET NULL;
ALTER TABLE public.news_articles ADD FOREIGN KEY (related_album_id) REFERENCES public.gallery_albums(id) ON DELETE SET NULL;
ALTER TABLE public.news_articles ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.news_articles ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.news_articles ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.projects ADD FOREIGN KEY (cover_media_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.projects ADD FOREIGN KEY (source_submission_id) REFERENCES public.form_submissions(id) ON DELETE SET NULL;
ALTER TABLE public.projects ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.projects ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.projects ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.research_entries ADD FOREIGN KEY (source_submission_id) REFERENCES public.form_submissions(id) ON DELETE SET NULL;
ALTER TABLE public.research_entries ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.research_entries ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.research_entries ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.opportunities ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.opportunities ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.opportunities ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.resources ADD FOREIGN KEY (media_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.resources ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.resources ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.resources ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.gallery_items ADD FOREIGN KEY (album_id) REFERENCES public.gallery_albums(id) ON DELETE CASCADE;
ALTER TABLE public.gallery_items ADD FOREIGN KEY (media_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;
ALTER TABLE public.content_revisions ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX leadership_single_current_idx ON public.leadership_terms(is_current) WHERE is_current;

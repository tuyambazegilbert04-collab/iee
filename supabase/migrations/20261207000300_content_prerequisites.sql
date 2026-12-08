-- Phase 5.2B: approved schema only; no seed, API grants, provider or feature activation.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL timezone = 'UTC';

-- DB-side structural subset of the approved NiCE form contract. No submission API.
CREATE FUNCTION public.validate_form_schema_json(doc jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE f jsonb; p jsonb; opt jsonb; s jsonb;
BEGIN
  IF doc IS NULL OR jsonb_typeof(doc)<>'object' OR octet_length(doc::text)>65536
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(doc) k WHERE k NOT IN ('version','fields','sections'))
    OR jsonb_typeof(doc->'version') IS DISTINCT FROM 'number'
    OR coalesce(doc->>'version','') !~ '^[1-9][0-9]{0,6}$'
    OR (doc->>'version')::integer>1000000 OR jsonb_typeof(doc->'fields') IS DISTINCT FROM 'array'
    THEN RETURN false; END IF;
  IF jsonb_array_length(doc->'fields') NOT BETWEEN 2 AND 40 THEN RETURN false; END IF;
  IF doc ? 'sections' THEN
    IF jsonb_typeof(doc->'sections')<>'array' THEN RETURN false; END IF;
    IF jsonb_array_length(doc->'sections')>12 THEN RETURN false; END IF;
    FOR s IN SELECT value FROM jsonb_array_elements(doc->'sections') LOOP
      IF jsonb_typeof(s)<>'object' OR coalesce(s->>'id','') !~ '^[a-z0-9][a-z0-9_-]{1,63}$'
        OR char_length(btrim(coalesce(s->>'label',''))) NOT BETWEEN 1 AND 100
        OR jsonb_typeof(s->'order') IS DISTINCT FROM 'number' OR coalesce(s->>'order','') !~ '^[0-9]{1,3}$' OR (s->>'order')::integer>100 THEN RETURN false; END IF;
    END LOOP;
    IF (SELECT count(*)<>count(DISTINCT value->>'id') OR count(*)<>count(DISTINCT value->>'order') FROM jsonb_array_elements(doc->'sections')) THEN RETURN false; END IF;
  END IF;
  IF (SELECT count(*)<>count(DISTINCT value->>'id') OR count(*)<>count(DISTINCT value->>'order') FROM jsonb_array_elements(doc->'fields')) THEN RETURN false; END IF;
  FOR f IN SELECT value FROM jsonb_array_elements(doc->'fields') LOOP
    IF jsonb_typeof(f)<>'object' OR coalesce(f->>'id','') !~ '^[a-z0-9][a-z0-9_-]{1,63}$'
      OR coalesce(f->>'type','') NOT IN ('SHORT_TEXT','LONG_TEXT','EMAIL','PHONE','NUMBER','SELECT','RADIO','CHECKBOX','DATE','CONSENT')
      OR char_length(btrim(coalesce(f->>'label',''))) NOT BETWEEN 1 AND 120
      OR jsonb_typeof(f->'required') IS DISTINCT FROM 'boolean' OR jsonb_typeof(f->'visible') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(f->'order') IS DISTINCT FROM 'number' OR coalesce(f->>'order','') !~ '^[0-9]{1,4}$' OR (f->>'order')::integer>1000 THEN RETURN false; END IF;
    IF f ? 'sectionId' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(doc->'sections','[]')) v WHERE v->>'id'=f->>'sectionId') THEN RETURN false; END IF;
    IF f ? 'options' THEN
      IF jsonb_typeof(f->'options')<>'array' THEN RETURN false; END IF;
      IF jsonb_array_length(f->'options')>50 THEN RETURN false; END IF;
      FOR opt IN SELECT value FROM jsonb_array_elements(f->'options') LOOP
        IF jsonb_typeof(opt)<>'string' OR char_length(btrim(opt#>>'{}')) NOT BETWEEN 1 AND 120 THEN RETURN false; END IF;
      END LOOP;
      IF (SELECT count(*)<>count(DISTINCT lower(btrim(value#>>'{}'))) FROM jsonb_array_elements(f->'options')) THEN RETURN false; END IF;
    END IF;
    IF f->>'type' IN ('SELECT','RADIO','CHECKBOX') AND coalesce(jsonb_array_length(f->'options'),0)=0 THEN RETURN false; END IF;
    IF f ? 'validation' THEN
      IF jsonb_typeof(f->'validation')<>'object' THEN RETURN false; END IF;
      IF EXISTS(SELECT 1 FROM jsonb_each(f->'validation') v WHERE v.key NOT IN ('minLength','maxLength','min','max') OR jsonb_typeof(v.value)<>'number') THEN RETURN false; END IF;
      IF coalesce((f#>>'{validation,minLength}')::numeric,0)<0 OR coalesce((f#>>'{validation,maxLength}')::numeric,6000)>6000
        OR coalesce((f#>>'{validation,minLength}')::numeric,0)>coalesce((f#>>'{validation,maxLength}')::numeric,6000)
        OR (f#>>'{validation,min}')::numeric>(f#>>'{validation,max}')::numeric THEN RETURN false; END IF;
    END IF;
    IF f->>'id' IN ('full_name','email') THEN
      IF (f->>'id'='full_name' AND (coalesce((f#>>'{validation,minLength}')::numeric,2)<2 OR coalesce((f#>>'{validation,maxLength}')::numeric,160)>160))
        OR (f->>'id'='email' AND (coalesce((f#>>'{validation,minLength}')::numeric,5)<5 OR coalesce((f#>>'{validation,maxLength}')::numeric,254)>254))
        OR f->'required'<>'true' OR f->'visible'<>'true' OR f ? 'condition'
        OR (f->>'id'='full_name' AND f->>'type'<>'SHORT_TEXT') OR (f->>'id'='email' AND f->>'type'<>'EMAIL') THEN RETURN false; END IF;
    END IF;
    IF f ? 'condition' THEN
      IF jsonb_typeof(f->'condition')<>'object' OR coalesce(f#>>'{condition,operator}','') NOT IN ('equals','includes') THEN RETURN false; END IF;
      SELECT value INTO p FROM jsonb_array_elements(doc->'fields') WHERE value->>'id'=f#>>'{condition,fieldId}';
      IF p IS NULL OR p->>'id'=f->>'id' OR p ? 'condition' OR p->'visible'<>'true'
        OR p->>'type' NOT IN ('SELECT','RADIO','CHECKBOX')
        OR (f#>>'{condition,operator}'='includes' AND p->>'type'<>'CHECKBOX')
        OR NOT coalesce(p->'options' ? (f#>>'{condition,value}'),false) THEN RETURN false; END IF;
    END IF;
  END LOOP;
  RETURN EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fields') identity_field WHERE identity_field->>'id'='full_name')
    AND EXISTS(SELECT 1 FROM jsonb_array_elements(doc->'fields') identity_field WHERE identity_field->>'id'='email');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.validate_form_schema_json(jsonb) FROM PUBLIC,anon,authenticated,service_role,projection_owner;

CREATE TABLE public.user_profiles (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 160),
  campus_or_college text NULL,
  academic_department text NULL,
  ieee_member_number text NULL,
  avatar_media_id uuid NULL,
  is_active boolean NOT NULL DEFAULT true,
  onboarding_state text NOT NULL DEFAULT 'pending' CHECK (onboarding_state IN ('pending', 'completed', 'skipped')),
  last_seen_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
);
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_profiles FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider public.media_provider NOT NULL,
  lifecycle_state public.media_lifecycle NOT NULL DEFAULT 'uploading',
  delivery_visibility text NOT NULL DEFAULT 'public' CHECK (delivery_visibility IN ('public', 'private_restricted')),
  category_folder text NOT NULL CHECK (category_folder IN ('events', 'news', 'gallery', 'portraits', 'projects', 'communications', 'documents', 'brand')),
  title text NOT NULL,
  alt_text text NOT NULL DEFAULT '',
  caption text NULL,
  mime_type text NOT NULL,
  width integer NULL CHECK (width > 0),
  height integer NULL CHECK (height > 0),
  focal_point text NOT NULL DEFAULT 'center 50%',
  declared_bytes bigint NOT NULL DEFAULT 0 CHECK (declared_bytes >= 0),
  bytes bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0),
  content_sha256 text NULL,
  current_version_id uuid NULL,
  flickr_photo_id text NULL UNIQUE,
  flickr_photoset_id text NULL,
  flickr_static_url text NULL,
  source_page_url text NULL,
  attribution_credit text NULL,
  license_note text NULL,
  static_asset_key text NULL UNIQUE,
  auto_delete_when_unreferenced boolean NOT NULL DEFAULT false,
  pending_upload_expires_at timestamptz NULL DEFAULT (now() + interval '168 hours'),
  trashed_at timestamptz NULL,
  trashed_by uuid NULL,
  uploaded_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_assets FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.media_asset_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id uuid NOT NULL,
  version_number integer NOT NULL CHECK (version_number > 0),
  imagekit_file_id text NOT NULL UNIQUE,
  imagekit_file_path text NOT NULL UNIQUE,
  is_private_file boolean NOT NULL DEFAULT false,
  bytes bigint NOT NULL CHECK (bytes >= 0),
  width integer NULL,
  height integer NULL,
  content_sha256 text NULL,
  lifecycle_state text NOT NULL DEFAULT 'active' CHECK (lifecycle_state IN ('active', 'obsolete_retained', 'pending_remote_delete', 'purged')),
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (media_asset_id, version_number),
  UNIQUE (media_asset_id, id)
);
ALTER TABLE public.media_asset_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_asset_versions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_asset_versions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('auth_security', 'system_alert', 'form_acknowledgment', 'event_lifecycle', 'application_decision', 'newsletter_campaign')),
  editor_mode text NOT NULL CHECK (editor_mode IN ('visual_blocks', 'custom_html')),
  draft_blocks_json jsonb NULL,
  draft_html text NULL,
  draft_subject text NOT NULL,
  approved_version integer NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'archived')),
  created_by uuid NULL,
  updated_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_templates FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.email_template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  subject_template text NOT NULL,
  compiled_sanitized_html text NOT NULL,
  plain_text_template text NOT NULL,
  variables_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (template_id, version)
);
ALTER TABLE public.email_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_template_versions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_template_versions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  visibility_mode text NOT NULL DEFAULT 'public_slug' CHECK (visibility_mode IN ('public_slug', 'unlisted_token')),
  unlisted_access_token_hash text NULL UNIQUE CHECK (unlisted_access_token_hash IS NULL OR unlisted_access_token_hash ~ '^[a-f0-9]{64}$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180),
  description text NULL,
  form_purpose text NOT NULL CHECK (form_purpose IN ('contact_inquiry', 'event_registration', 'session_attendance', 'membership_interest', 'volunteer_application', 'project_submission', 'research_contribution', 'event_feedback', 'newsletter_subscription', 'general_institutional')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'archived')),
  draft_schema_json jsonb NOT NULL,
  draft_revision integer NOT NULL DEFAULT 1 CHECK (draft_revision > 0),
  published_version integer NULL,
  duplicate_policy text NOT NULL DEFAULT 'one_per_email' CHECK (duplicate_policy IN ('one_per_email', 'allow_multiple')),
  max_submissions integer NULL CHECK (max_submissions IS NULL OR max_submissions > 0),
  response_opens_at timestamptz NULL,
  response_closes_at timestamptz NULL,
  response_override_until timestamptz NULL,
  retention_days integer NOT NULL DEFAULT 730 CHECK (retention_days BETWEEN 30 AND 3650),
  confirmation_template_id uuid NULL,
  created_by uuid NULL,
  updated_by uuid NULL,
  published_at timestamptz NULL,
  archived_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'published' OR (published_version IS NOT NULL AND published_at IS NOT NULL)),
  CHECK (public.validate_form_schema_json(draft_schema_json))
);
ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forms FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.forms FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.form_versions (
  form_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  schema_json jsonb NOT NULL CHECK (public.validate_form_schema_json(schema_json)),
  privacy_notice_text text NOT NULL CHECK (char_length(btrim(privacy_notice_text)) BETWEEN 20 AND 1000),
  published_by uuid NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (form_id, version)
);
ALTER TABLE public.form_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_versions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.form_versions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

CREATE TABLE public.form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL,
  form_version integer NOT NULL,
  submitter_email text NULL,
  submitter_name text NOT NULL,
  campus_or_college text NULL,
  inquiry_category text NULL,
  responses_json jsonb NOT NULL CHECK (pg_column_size(responses_json) <= 65536),
  privacy_classification text NOT NULL DEFAULT 'confidential_pii' CHECK (privacy_classification IN ('confidential_pii', 'event_logistics', 'public_candidate', 'member_directory')),
  review_status text NOT NULL DEFAULT 'received' CHECK (review_status IN ('received', 'under_review', 'accepted', 'waitlisted', 'declined', 'resolved', 'spam_quarantined')),
  assigned_reviewer_id uuid NULL,
  reviewer_notes text NULL,
  reviewed_by uuid NULL,
  reviewed_at timestamptz NULL,
  resolved_at timestamptz NULL,
  idempotency_key uuid NULL,
  retention_expires_at timestamptz NOT NULL,
  anonymized_at timestamptz NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CHECK (anonymized_at IS NOT NULL OR (submitter_email IS NOT NULL AND char_length(btrim(submitter_name)) >= 2)),
  CHECK (submitter_email IS NULL OR (submitter_email=lower(btrim(submitter_email)) AND char_length(submitter_email) BETWEEN 5 AND 254 AND submitter_email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
  CHECK (char_length(btrim(submitter_name)) BETWEEN 2 AND 160)
);
ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_submissions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.form_submissions FROM PUBLIC, anon, authenticated, service_role, projection_owner;

ALTER TABLE public.user_profiles ADD FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_profiles ADD FOREIGN KEY (avatar_media_id) REFERENCES public.media_assets(id) ON DELETE SET NULL;
ALTER TABLE public.media_assets ADD FOREIGN KEY (trashed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.media_assets ADD FOREIGN KEY (uploaded_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.media_assets ADD FOREIGN KEY (id, current_version_id) REFERENCES public.media_asset_versions(media_asset_id, id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.media_asset_versions ADD FOREIGN KEY (media_asset_id) REFERENCES public.media_assets(id) ON DELETE CASCADE;
ALTER TABLE public.media_asset_versions ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.email_templates ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.email_templates ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.email_templates ADD FOREIGN KEY (id, approved_version) REFERENCES public.email_template_versions(template_id, version) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.email_template_versions ADD FOREIGN KEY (template_id) REFERENCES public.email_templates(id) ON DELETE CASCADE;
ALTER TABLE public.email_template_versions ADD FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.forms ADD FOREIGN KEY (confirmation_template_id) REFERENCES public.email_templates(id) ON DELETE SET NULL;
ALTER TABLE public.forms ADD FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.forms ADD FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.forms ADD FOREIGN KEY (id, published_version) REFERENCES public.form_versions(form_id, version) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE public.form_versions ADD FOREIGN KEY (form_id) REFERENCES public.forms(id) ON DELETE CASCADE;
ALTER TABLE public.form_versions ADD FOREIGN KEY (published_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.form_submissions ADD FOREIGN KEY (assigned_reviewer_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.form_submissions ADD FOREIGN KEY (reviewed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;
ALTER TABLE public.form_submissions ADD FOREIGN KEY (form_id, form_version) REFERENCES public.form_versions(form_id, version) ON DELETE RESTRICT;
CREATE UNIQUE INDEX form_submissions_idempotency_idx ON public.form_submissions (form_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

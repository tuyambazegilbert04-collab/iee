-- Phase 5.2B: closed internal graph; no public RPCs or media/network operations.
SET LOCAL lock_timeout = '5s';
CREATE TABLE public.media_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,
  asset_version_id uuid NULL,
  owner_type text NOT NULL CHECK (owner_type IN ('event', 'news_article', 'gallery_album', 'gallery_item', 'officer_profile', 'project', 'technical_community', 'resource', 'site_setting', 'content_revision', 'email_template_version', 'communication_campaign', 'email_outbox_item')),
  owner_id uuid NOT NULL,
  reference_role text NOT NULL CHECK (reference_role IN ('cover', 'inline_body', 'portrait', 'gallery_photo', 'attachment', 'template_banner', 'brand_lockup')),
  is_protected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (media_asset_id, owner_type, owner_id, reference_role),
  FOREIGN KEY (media_asset_id, asset_version_id) REFERENCES public.media_asset_versions(media_asset_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.media_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_references FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_references FROM PUBLIC,anon,authenticated,service_role,projection_owner;

-- UUID owner keys never change. Row locks precede asset/version locks.
CREATE FUNCTION public.lock_content_owner(kind text, owner_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
  CASE kind
    WHEN 'event' THEN PERFORM 1 FROM public.events WHERE id=owner_id FOR KEY SHARE;
    WHEN 'news_article' THEN PERFORM 1 FROM public.news_articles WHERE id=owner_id FOR KEY SHARE;
    WHEN 'gallery_album' THEN PERFORM 1 FROM public.gallery_albums WHERE id=owner_id FOR KEY SHARE;
    WHEN 'gallery_item' THEN PERFORM 1 FROM public.gallery_items WHERE id=owner_id FOR KEY SHARE;
    WHEN 'officer_profile' THEN PERFORM 1 FROM public.officer_profiles WHERE id=owner_id FOR KEY SHARE;
    WHEN 'project' THEN PERFORM 1 FROM public.projects WHERE id=owner_id FOR KEY SHARE;
    WHEN 'technical_community' THEN PERFORM 1 FROM public.technical_communities WHERE id=owner_id FOR KEY SHARE;
    WHEN 'resource' THEN PERFORM 1 FROM public.resources WHERE id=owner_id FOR KEY SHARE;
    WHEN 'site_setting' THEN PERFORM 1 FROM public.site_settings WHERE id=owner_id FOR KEY SHARE;
    WHEN 'research_entry' THEN PERFORM 1 FROM public.research_entries WHERE id=owner_id FOR KEY SHARE;
    WHEN 'content_revision' THEN PERFORM 1 FROM public.content_revisions WHERE id=owner_id FOR KEY SHARE;
    WHEN 'email_template_version' THEN PERFORM 1 FROM public.email_template_versions WHERE id=owner_id FOR KEY SHARE;
    ELSE RAISE EXCEPTION 'Owner module not enabled: %',kind USING ERRCODE='23503';
  END CASE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner not found' USING ERRCODE='23503'; END IF;
END $$;

CREATE FUNCTION public.validate_content_revision_owner() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
  IF TG_OP='UPDATE' AND (to_jsonb(NEW)-'created_by') IS DISTINCT FROM (to_jsonb(OLD)-'created_by') THEN
    RAISE EXCEPTION 'Revision snapshot is immutable' USING ERRCODE='23514'; END IF;
  PERFORM public.lock_content_owner(NEW.entity_type,NEW.entity_id);
  RETURN NEW;
END $$;
CREATE TRIGGER validate_content_revision_owner BEFORE INSERT OR UPDATE ON public.content_revisions
  FOR EACH ROW EXECUTE FUNCTION public.validate_content_revision_owner();

CREATE FUNCTION public.validate_and_fence_media_reference() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE asset public.media_assets; v public.media_asset_versions;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.owner_type,NEW.owner_id) IS DISTINCT FROM (OLD.owner_type,OLD.owner_id) THEN
    RAISE EXCEPTION 'Reference ownership is immutable; remove/reinsert under owner locks' USING ERRCODE='23514'; END IF;
  PERFORM public.lock_content_owner(NEW.owner_type,NEW.owner_id);
  SELECT * INTO asset FROM public.media_assets WHERE id=NEW.media_asset_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Media missing' USING ERRCODE='23503'; END IF;
  IF asset.lifecycle_state NOT IN ('active','archived') THEN RAISE EXCEPTION 'Media fenced' USING ERRCODE='23514'; END IF;
  IF NEW.owner_type IN ('content_revision','email_template_version') AND NEW.asset_version_id IS NULL THEN
    NEW.asset_version_id:=asset.current_version_id;
    IF asset.provider='imagekit' AND NEW.asset_version_id IS NULL THEN
      RAISE EXCEPTION 'Immutable owner requires exact version' USING ERRCODE='23514'; END IF;
  END IF;
  IF NEW.asset_version_id IS NOT NULL THEN
    SELECT * INTO v FROM public.media_asset_versions WHERE id=NEW.asset_version_id AND media_asset_id=asset.id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cross-asset or missing version' USING ERRCODE='23503'; END IF;
    IF v.lifecycle_state NOT IN ('active','obsolete_retained') THEN RAISE EXCEPTION 'Version fenced' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_and_fence_media_reference BEFORE INSERT OR UPDATE ON public.media_references
  FOR EACH ROW EXECUTE FUNCTION public.validate_and_fence_media_reference();

CREATE FUNCTION public.sync_direct_media_reference() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE asset_id uuid;
BEGIN
  IF TG_OP='UPDATE' AND to_jsonb(NEW)->TG_ARGV[1] IS NOT DISTINCT FROM to_jsonb(OLD)->TG_ARGV[1] THEN RETURN NEW; END IF;
  -- Owner row is already write-locked; graph admission locks it before media.
  DELETE FROM public.media_references WHERE owner_type=TG_ARGV[0] AND owner_id=NEW.id AND reference_role=TG_ARGV[2];
  asset_id:=(to_jsonb(NEW)->>TG_ARGV[1])::uuid;
  IF asset_id IS NOT NULL THEN
    INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role)
      VALUES(asset_id,TG_ARGV[0],NEW.id,TG_ARGV[2]);
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.guard_content_delete() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
  IF TG_TABLE_NAME='content_revisions' AND (to_jsonb(OLD)->>'is_protected_milestone')::boolean THEN
    RAISE EXCEPTION 'Protected milestone retained' USING ERRCODE='23514'; END IF;
  IF EXISTS(SELECT 1 FROM public.content_revisions WHERE entity_type=TG_ARGV[0] AND entity_id=OLD.id AND is_protected_milestone)
    OR EXISTS(SELECT 1 FROM public.media_references WHERE owner_type=TG_ARGV[0] AND owner_id=OLD.id AND is_protected) THEN
    RAISE EXCEPTION 'Protected owner cannot be deleted' USING ERRCODE='23514'; END IF;
  RETURN OLD;
END $$;
CREATE FUNCTION public.cleanup_content_owner() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
  DELETE FROM public.content_revisions WHERE entity_type=TG_ARGV[0] AND entity_id=OLD.id;
  DELETE FROM public.media_references WHERE owner_type=TG_ARGV[0] AND owner_id=OLD.id;
  RETURN OLD;
END $$;
CREATE FUNCTION public.immutable_row_id() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id<>OLD.id THEN RAISE EXCEPTION 'Immutable UUID' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;

-- Version records are immutable. Parent deletion is allowed only without dependent
-- submissions/references, as enforced by the real FKs and protection guards.
CREATE FUNCTION public.immutable_published_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF TG_TABLE_NAME='form_versions' AND (to_jsonb(NEW)-'published_by')=(to_jsonb(OLD)-'published_by') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Published version immutable' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='form_versions' THEN
    IF EXISTS(SELECT 1 FROM public.forms WHERE id=OLD.form_id) THEN RAISE EXCEPTION 'Version retained' USING ERRCODE='23514'; END IF;
  ELSE
    IF EXISTS(SELECT 1 FROM public.email_templates WHERE id=OLD.template_id) THEN RAISE EXCEPTION 'Version retained' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER immutable_form_version BEFORE UPDATE OR DELETE ON public.form_versions
  FOR EACH ROW EXECUTE FUNCTION public.immutable_published_version();
CREATE TRIGGER immutable_template_version BEFORE UPDATE OR DELETE ON public.email_template_versions
  FOR EACH ROW EXECUTE FUNCTION public.immutable_published_version();

CREATE FUNCTION public.anchor_submission_resolution() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.review_status IN ('resolved','declined','spam_quarantined') THEN
    IF TG_OP='INSERT' THEN NEW.resolved_at:=now();
    ELSIF OLD.review_status NOT IN ('resolved','declined','spam_quarantined') THEN NEW.resolved_at:=now();
    ELSE NEW.resolved_at:=OLD.resolved_at; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER anchor_submission_resolution BEFORE INSERT OR UPDATE ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.anchor_submission_resolution();

-- No trigger helper is callable through an API role. Later public APIs require
-- their own narrowly scoped grants/policies and independent verification.
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF cover_media_id ON public.events FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('event','cover_media_id','cover');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF cover_media_id ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('news_article','cover_media_id','cover');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF cover_media_id ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('gallery_album','cover_media_id','cover');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF media_asset_id ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('gallery_item','media_asset_id','gallery_photo');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF portrait_media_id ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('officer_profile','portrait_media_id','portrait');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF cover_media_id ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('project','cover_media_id','cover');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF cover_media_id ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('technical_community','cover_media_id','cover');
CREATE TRIGGER sync_media AFTER INSERT OR UPDATE OF media_asset_id ON public.resources FOR EACH ROW EXECUTE FUNCTION public.sync_direct_media_reference('resource','media_asset_id','attachment');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('event');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('event');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('news_article');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('news_article');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('gallery_album');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('gallery_album');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('gallery_item');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('gallery_item');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('officer_profile');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('officer_profile');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('project');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('project');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('technical_community');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('technical_community');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('resource');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('resource');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.research_entries FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('research_entry');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.research_entries FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('research_entry');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('site_setting');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('site_setting');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.content_revisions FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('content_revision');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.content_revisions FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('content_revision');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.email_template_versions FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('email_template_version');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.email_template_versions FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('email_template_version');
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.media_assets FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.media_asset_versions FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.email_template_versions FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.forms FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.form_submissions FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.leadership_terms FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.event_sessions FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.research_entries FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.content_revisions FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
CREATE TRIGGER immutable_id BEFORE UPDATE ON public.media_references FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id();
REVOKE ALL ON FUNCTION public.lock_content_owner(text,uuid) FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.validate_content_revision_owner() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.validate_and_fence_media_reference() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.sync_direct_media_reference() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.guard_content_delete() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.cleanup_content_owner() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.immutable_row_id() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.immutable_published_version() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
REVOKE ALL ON FUNCTION public.anchor_submission_resolution() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
CREATE INDEX IF NOT EXISTS user_profiles_avatar_media_id_idx ON public.user_profiles (avatar_media_id);
CREATE INDEX IF NOT EXISTS media_assets_trashed_by_idx ON public.media_assets (trashed_by);
CREATE INDEX IF NOT EXISTS media_assets_uploaded_by_idx ON public.media_assets (uploaded_by);
CREATE INDEX IF NOT EXISTS media_assets_id_current_version_id_idx ON public.media_assets (id, current_version_id);
CREATE INDEX IF NOT EXISTS media_asset_versions_media_asset_id_idx ON public.media_asset_versions (media_asset_id);
CREATE INDEX IF NOT EXISTS media_asset_versions_created_by_idx ON public.media_asset_versions (created_by);
CREATE INDEX IF NOT EXISTS email_templates_created_by_idx ON public.email_templates (created_by);
CREATE INDEX IF NOT EXISTS email_templates_updated_by_idx ON public.email_templates (updated_by);
CREATE INDEX IF NOT EXISTS email_templates_id_approved_version_idx ON public.email_templates (id, approved_version);
CREATE INDEX IF NOT EXISTS email_template_versions_template_id_idx ON public.email_template_versions (template_id);
CREATE INDEX IF NOT EXISTS email_template_versions_approved_by_idx ON public.email_template_versions (approved_by);
CREATE INDEX IF NOT EXISTS forms_confirmation_template_id_idx ON public.forms (confirmation_template_id);
CREATE INDEX IF NOT EXISTS forms_created_by_idx ON public.forms (created_by);
CREATE INDEX IF NOT EXISTS forms_updated_by_idx ON public.forms (updated_by);
CREATE INDEX IF NOT EXISTS forms_id_published_version_idx ON public.forms (id, published_version);
CREATE INDEX IF NOT EXISTS form_versions_form_id_idx ON public.form_versions (form_id);
CREATE INDEX IF NOT EXISTS form_versions_published_by_idx ON public.form_versions (published_by);
CREATE INDEX IF NOT EXISTS form_submissions_assigned_reviewer_id_idx ON public.form_submissions (assigned_reviewer_id);
CREATE INDEX IF NOT EXISTS form_submissions_reviewed_by_idx ON public.form_submissions (reviewed_by);
CREATE INDEX IF NOT EXISTS form_submissions_form_id_form_version_idx ON public.form_submissions (form_id, form_version);
CREATE INDEX IF NOT EXISTS officer_profiles_term_id_idx ON public.officer_profiles (term_id);
CREATE INDEX IF NOT EXISTS officer_profiles_user_id_idx ON public.officer_profiles (user_id);
CREATE INDEX IF NOT EXISTS officer_profiles_portrait_media_id_idx ON public.officer_profiles (portrait_media_id);
CREATE INDEX IF NOT EXISTS officer_profiles_consent_verified_by_idx ON public.officer_profiles (consent_verified_by);
CREATE INDEX IF NOT EXISTS site_settings_updated_by_idx ON public.site_settings (updated_by);
CREATE INDEX IF NOT EXISTS technical_communities_cover_media_id_idx ON public.technical_communities (cover_media_id);
CREATE INDEX IF NOT EXISTS technical_communities_created_by_idx ON public.technical_communities (created_by);
CREATE INDEX IF NOT EXISTS technical_communities_updated_by_idx ON public.technical_communities (updated_by);
CREATE INDEX IF NOT EXISTS technical_communities_approved_by_idx ON public.technical_communities (approved_by);
CREATE INDEX IF NOT EXISTS gallery_albums_cover_media_id_idx ON public.gallery_albums (cover_media_id);
CREATE INDEX IF NOT EXISTS gallery_albums_event_id_idx ON public.gallery_albums (event_id);
CREATE INDEX IF NOT EXISTS events_cover_media_id_idx ON public.events (cover_media_id);
CREATE INDEX IF NOT EXISTS events_gallery_album_id_idx ON public.events (gallery_album_id);
CREATE INDEX IF NOT EXISTS events_registration_form_id_idx ON public.events (registration_form_id);
CREATE INDEX IF NOT EXISTS events_created_by_idx ON public.events (created_by);
CREATE INDEX IF NOT EXISTS events_updated_by_idx ON public.events (updated_by);
CREATE INDEX IF NOT EXISTS events_approved_by_idx ON public.events (approved_by);
CREATE INDEX IF NOT EXISTS event_sessions_event_id_idx ON public.event_sessions (event_id);
CREATE INDEX IF NOT EXISTS event_sessions_checkin_form_id_idx ON public.event_sessions (checkin_form_id);
CREATE INDEX IF NOT EXISTS event_sessions_created_by_idx ON public.event_sessions (created_by);
CREATE INDEX IF NOT EXISTS news_articles_cover_media_id_idx ON public.news_articles (cover_media_id);
CREATE INDEX IF NOT EXISTS news_articles_related_event_id_idx ON public.news_articles (related_event_id);
CREATE INDEX IF NOT EXISTS news_articles_related_album_id_idx ON public.news_articles (related_album_id);
CREATE INDEX IF NOT EXISTS news_articles_created_by_idx ON public.news_articles (created_by);
CREATE INDEX IF NOT EXISTS news_articles_updated_by_idx ON public.news_articles (updated_by);
CREATE INDEX IF NOT EXISTS news_articles_approved_by_idx ON public.news_articles (approved_by);
CREATE INDEX IF NOT EXISTS projects_cover_media_id_idx ON public.projects (cover_media_id);
CREATE INDEX IF NOT EXISTS projects_source_submission_id_idx ON public.projects (source_submission_id);
CREATE INDEX IF NOT EXISTS projects_created_by_idx ON public.projects (created_by);
CREATE INDEX IF NOT EXISTS projects_updated_by_idx ON public.projects (updated_by);
CREATE INDEX IF NOT EXISTS projects_approved_by_idx ON public.projects (approved_by);
CREATE INDEX IF NOT EXISTS research_entries_source_submission_id_idx ON public.research_entries (source_submission_id);
CREATE INDEX IF NOT EXISTS research_entries_created_by_idx ON public.research_entries (created_by);
CREATE INDEX IF NOT EXISTS research_entries_updated_by_idx ON public.research_entries (updated_by);
CREATE INDEX IF NOT EXISTS research_entries_approved_by_idx ON public.research_entries (approved_by);
CREATE INDEX IF NOT EXISTS opportunities_created_by_idx ON public.opportunities (created_by);
CREATE INDEX IF NOT EXISTS opportunities_updated_by_idx ON public.opportunities (updated_by);
CREATE INDEX IF NOT EXISTS opportunities_approved_by_idx ON public.opportunities (approved_by);
CREATE INDEX IF NOT EXISTS resources_media_asset_id_idx ON public.resources (media_asset_id);
CREATE INDEX IF NOT EXISTS resources_created_by_idx ON public.resources (created_by);
CREATE INDEX IF NOT EXISTS resources_updated_by_idx ON public.resources (updated_by);
CREATE INDEX IF NOT EXISTS resources_approved_by_idx ON public.resources (approved_by);
CREATE INDEX IF NOT EXISTS gallery_items_album_id_idx ON public.gallery_items (album_id);
CREATE INDEX IF NOT EXISTS gallery_items_media_asset_id_idx ON public.gallery_items (media_asset_id);
CREATE INDEX IF NOT EXISTS content_revisions_created_by_idx ON public.content_revisions (created_by);
CREATE INDEX media_references_owner_idx ON public.media_references(owner_type,owner_id);
CREATE INDEX media_references_version_idx ON public.media_references(media_asset_id,asset_version_id);
CREATE INDEX content_revisions_owner_idx ON public.content_revisions(entity_type,entity_id);
CREATE INDEX technical_communities_search_idx ON public.technical_communities USING gin(search_vector);
CREATE INDEX news_articles_search_idx ON public.news_articles USING gin(search_vector);
CREATE INDEX projects_search_idx ON public.projects USING gin(search_vector);
CREATE INDEX research_entries_search_idx ON public.research_entries USING gin(search_vector);
CREATE INDEX opportunities_search_idx ON public.opportunities USING gin(search_vector);
CREATE INDEX resources_search_idx ON public.resources USING gin(search_vector);
CREATE INDEX events_search_idx ON public.events USING gin(search_vector);
CREATE INDEX leadership_terms_publication_idx ON public.leadership_terms(publication_status,published_at);
CREATE INDEX officer_profiles_publication_idx ON public.officer_profiles(publication_status,published_at);
CREATE INDEX site_settings_publication_idx ON public.site_settings(publication_status,published_at);
CREATE INDEX technical_communities_publication_idx ON public.technical_communities(publication_status,published_at);
CREATE INDEX gallery_albums_publication_idx ON public.gallery_albums(publication_status,published_at);
CREATE INDEX events_publication_idx ON public.events(publication_status,published_at);
CREATE INDEX news_articles_publication_idx ON public.news_articles(publication_status,published_at);
CREATE INDEX projects_publication_idx ON public.projects(publication_status,published_at);
CREATE INDEX research_entries_publication_idx ON public.research_entries(publication_status,published_at);
CREATE INDEX opportunities_publication_idx ON public.opportunities(publication_status,published_at);
CREATE INDEX resources_publication_idx ON public.resources(publication_status,published_at);
CREATE INDEX gallery_items_publication_idx ON public.gallery_items(publication_status,published_at);

CREATE FUNCTION public.guard_media_reference_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM public.lock_content_owner(OLD.owner_type,OLD.owner_id);
  IF OLD.is_protected THEN
    RAISE EXCEPTION 'Protected reference retained' USING ERRCODE='23514'; END IF;
  IF TG_OP='UPDATE' AND OLD.owner_type IN ('content_revision','email_template_version')
    AND (NEW.media_asset_id,NEW.asset_version_id) IS DISTINCT FROM (OLD.media_asset_id,OLD.asset_version_id) THEN
    RAISE EXCEPTION 'Immutable version pin' USING ERRCODE='23514'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_reference_update BEFORE UPDATE ON public.media_references
 FOR EACH ROW EXECUTE FUNCTION public.guard_media_reference_mutation();
-- Owner cleanup occurs after owner deletion; it must be allowed for unprotected
-- rows without requiring a now-missing owner. Protected deletion is always denied.
CREATE FUNCTION public.guard_protected_reference_delete() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF OLD.is_protected THEN RAISE EXCEPTION 'Protected reference retained' USING ERRCODE='23514'; END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER guard_reference_delete BEFORE DELETE ON public.media_references
 FOR EACH ROW EXECUTE FUNCTION public.guard_protected_reference_delete();
REVOKE ALL ON FUNCTION public.guard_media_reference_mutation(),public.guard_protected_reference_delete() FROM PUBLIC,anon,authenticated,service_role,projection_owner;

-- Capture the concrete owner's cover at snapshot creation. A later cover/version
-- switch must not erase this revision's version pin. No HTML scraping/provider I/O.
CREATE FUNCTION public.pin_revision_cover() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE asset_id uuid;
BEGIN
 CASE NEW.entity_type
  WHEN 'event' THEN SELECT cover_media_id INTO asset_id FROM public.events WHERE id=NEW.entity_id;
  WHEN 'news_article' THEN SELECT cover_media_id INTO asset_id FROM public.news_articles WHERE id=NEW.entity_id;
  WHEN 'project' THEN SELECT cover_media_id INTO asset_id FROM public.projects WHERE id=NEW.entity_id;
  WHEN 'technical_community' THEN SELECT cover_media_id INTO asset_id FROM public.technical_communities WHERE id=NEW.entity_id;
  WHEN 'gallery_album' THEN SELECT cover_media_id INTO asset_id FROM public.gallery_albums WHERE id=NEW.entity_id;
  ELSE asset_id:=NULL;
 END CASE;
 IF asset_id IS NOT NULL THEN
  INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role,is_protected)
   VALUES(asset_id,'content_revision',NEW.id,'cover',NEW.is_protected_milestone);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER pin_revision_cover AFTER INSERT ON public.content_revisions
 FOR EACH ROW EXECUTE FUNCTION public.pin_revision_cover();
REVOKE ALL ON FUNCTION public.pin_revision_cover() FROM PUBLIC,anon,authenticated,service_role,projection_owner;

CREATE FUNCTION public.immutable_media_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF (to_jsonb(NEW)-ARRAY['lifecycle_state','created_by']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['lifecycle_state','created_by']) THEN
  RAISE EXCEPTION 'Immutable media file/version identity' USING ERRCODE='23514'; END IF;
 IF NEW.lifecycle_state IN ('pending_remote_delete','purged') AND (
  EXISTS(SELECT 1 FROM public.media_assets WHERE current_version_id=OLD.id)
  OR EXISTS(SELECT 1 FROM public.media_references WHERE asset_version_id=OLD.id)) THEN
  RAISE EXCEPTION 'Current or pinned media version retained' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER immutable_media_version BEFORE UPDATE ON public.media_asset_versions
 FOR EACH ROW EXECUTE FUNCTION public.immutable_media_version();
REVOKE ALL ON FUNCTION public.immutable_media_version() FROM PUBLIC,anon,authenticated,service_role,projection_owner;

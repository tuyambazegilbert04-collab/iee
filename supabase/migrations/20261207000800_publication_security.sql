BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.can_access_event(p_event uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce((SELECT public.can_access_scoped_resource('event',e.id,e.created_by) FROM public.events e WHERE e.id=p_event),false)
$$;
CREATE FUNCTION public.validate_public_setting(p_key text,p_value jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE permitted text[]; field record; item jsonb;
BEGIN
 IF jsonb_typeof(p_value)<>'object' OR octet_length(p_value::text)>65536 THEN RETURN false; END IF;
 CASE p_key
 WHEN 'branch_identity' THEN permitted:=ARRAY['display_name','short_name','description','working_identity','branding_status'];
 WHEN 'verified_contact_info' THEN permitted:=ARRAY['email','phone','address','location_label','contact_url','office_hours'];
 WHEN 'homepage_hero_overrides' THEN permitted:=ARRAY['title','subtitle','description','eyebrow','cta_label','cta_href','media_id'];
 WHEN 'campus_locations' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_value))<>1 OR jsonb_typeof(p_value->'locations') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(p_value->'locations')>50 THEN RETURN false; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_value->'locations') LOOP
   IF jsonb_typeof(item)<>'object' OR EXISTS(SELECT 1 FROM jsonb_each(item) kv WHERE kv.key NOT IN ('name','college','campus','address','map_url') OR jsonb_typeof(kv.value)<>'string' OR char_length(kv.value#>>'{}')>1000) THEN RETURN false; END IF;
   IF item ? 'map_url' AND (item->>'map_url') !~ '^https://' THEN RETURN false; END IF;
  END LOOP; RETURN true;
 ELSE RETURN false;
 END CASE;
 FOR field IN SELECT * FROM jsonb_each(p_value) LOOP
  IF NOT field.key=ANY(permitted) THEN RETURN false; END IF;
  IF field.key='working_identity' THEN IF jsonb_typeof(field.value)<>'boolean' THEN RETURN false; END IF;
  ELSIF jsonb_typeof(field.value)<>'string' OR char_length(field.value#>>'{}')>1000 THEN RETURN false; END IF;
  IF field.key IN ('contact_url','cta_href') AND (field.value#>>'{}') !~ '^(https://|/[^/])' THEN RETURN false; END IF;
  IF field.key='email' AND (field.value#>>'{}') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RETURN false; END IF;
  IF field.key='media_id' AND (field.value#>>'{}') !~ '^[a-f0-9-]{36}$' THEN RETURN false; END IF;
 END LOOP; RETURN true;
END $$;
CREATE FUNCTION public.guard_setting_schema() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.is_public AND NOT public.validate_public_setting(NEW.key,NEW.value_json) THEN RAISE EXCEPTION 'Unsafe public setting schema' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_setting_schema BEFORE INSERT OR UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.guard_setting_schema();
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.site_settings WHERE is_public AND NOT public.validate_public_setting(key,value_json)) THEN RAISE EXCEPTION 'Reconcile unsafe existing public settings before activation'; END IF; END $$;

CREATE FUNCTION public.enforce_editorial_audit_columns() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j jsonb:=to_jsonb(NEW); actor uuid:=public.security_user_id(); allowed boolean;
BEGIN
 IF public.is_trusted_database_actor() THEN RETURN NEW; END IF;
 -- Managed Auth deletion invokes FK SET NULL as the table owner, but its
 -- original login remains supabase_auth_admin. Permit only genuine referential
 -- identity clearing after that profile has disappeared, never content edits.
 IF actor IS NULL AND coalesce(nullif(current_setting('role',true),'none'),session_user)='supabase_auth_admin' AND TG_OP='UPDATE'
  AND (j-ARRAY['created_by','updated_by','approved_by','consent_verified_by','search_vector'])=(to_jsonb(OLD)-ARRAY['created_by','updated_by','approved_by','consent_verified_by','search_vector'])
  AND NOT EXISTS(SELECT 1 FROM jsonb_each(j) kv WHERE kv.key IN ('created_by','updated_by','approved_by','consent_verified_by')
   AND kv.value IS DISTINCT FROM to_jsonb(OLD)->kv.key AND (kv.value<>'null'::jsonb OR EXISTS(SELECT 1 FROM public.user_profiles WHERE id=(to_jsonb(OLD)->>kv.key)::uuid))) THEN
  RETURN NEW;
 END IF;
 IF actor IS NULL OR public.current_active_role() IS NULL THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501'; END IF;
 allowed:=CASE WHEN TG_TABLE_NAME IN ('leadership_terms','officer_profiles') THEN public.has_admin_permission('leadership.manage')
  WHEN TG_TABLE_NAME='site_settings' THEN public.has_admin_permission('system.manage')
  WHEN TG_TABLE_NAME IN ('events','gallery_albums','gallery_items') THEN public.has_admin_permission('events.manage')
  ELSE public.has_admin_permission('content.edit') END;
 IF NOT allowed THEN RAISE EXCEPTION 'Content permission required' USING ERRCODE='42501'; END IF;
 IF j->>'publication_status' IN ('approved','published','archived') AND NOT public.has_admin_permission('content.publish') THEN RAISE EXCEPTION 'Publication MFA permission required' USING ERRCODE='42501'; END IF;
 IF TG_OP='UPDATE' AND to_jsonb(OLD)->>'publication_status' IN ('approved','published','archived') AND NOT public.has_admin_permission('content.publish') THEN RAISE EXCEPTION 'Live content requires approver MFA' USING ERRCODE='42501'; END IF;
 IF j->>'publication_status'='published' AND (j->>'published_at' IS NULL OR (j->>'published_at')::timestamptz>now()) THEN RAISE EXCEPTION 'Publication timestamp must be valid and nonfuture' USING ERRCODE='23514'; END IF;
 IF j->>'publication_status' IN ('draft','in_review') AND j->>'published_at' IS NOT NULL THEN RAISE EXCEPTION 'Draft cannot carry publication timestamp' USING ERRCODE='23514'; END IF;
 IF j ? 'created_by' THEN j:=jsonb_set(j,'{created_by}',CASE WHEN TG_OP='INSERT' THEN to_jsonb(actor) ELSE coalesce(to_jsonb(OLD)->'created_by','null'::jsonb) END); END IF;
 IF j ? 'updated_by' THEN j:=jsonb_set(j,'{updated_by}',to_jsonb(actor)); END IF;
 IF j ? 'approved_by' THEN
  IF j->>'publication_status' IN ('approved','published') THEN j:=jsonb_set(j,'{approved_by}',to_jsonb(actor));
  ELSE j:=jsonb_set(j,'{approved_by}',CASE WHEN TG_OP='INSERT' THEN 'null'::jsonb ELSE coalesce(to_jsonb(OLD)->'approved_by','null'::jsonb) END); END IF;
 END IF;
 IF j ? 'current_revision' AND TG_OP='UPDATE' THEN j:=jsonb_set(j,'{current_revision}',to_jsonb((to_jsonb(OLD)->>'current_revision')::integer+1)); END IF;
 IF j ? 'consent_verified_by' THEN
  IF j->>'portrait_consent_status'='verified_consented' THEN
   IF TG_OP='INSERT' OR to_jsonb(OLD)->>'portrait_consent_status' IS DISTINCT FROM 'verified_consented' THEN
    j:=jsonb_set(jsonb_set(j,'{consent_verified_by}',to_jsonb(actor)),'{consent_verified_at}',to_jsonb(now()));
   ELSE j:=jsonb_set(jsonb_set(j,'{consent_verified_by}',coalesce(to_jsonb(OLD)->'consent_verified_by','null')),'{consent_verified_at}',coalesce(to_jsonb(OLD)->'consent_verified_at','null')); END IF;
  ELSE j:=jsonb_set(jsonb_set(j,'{consent_verified_by}','null'),'{consent_verified_at}','null'); END IF;
 END IF;
 IF j ? 'updated_at' THEN j:=jsonb_set(j,'{updated_at}',to_jsonb(now())); END IF;
 NEW:=jsonb_populate_record(NEW,j); RETURN NEW;
END $$;
CREATE FUNCTION public.audit_editorial_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE kind text; next_revision integer; snapshot jsonb;
BEGIN
 IF TG_OP='DELETE' THEN PERFORM public.append_security_audit('content.deleted',TG_TABLE_NAME,OLD.id::text); RETURN OLD; END IF;
 IF TG_OP='UPDATE' AND (to_jsonb(NEW)-ARRAY['created_by','updated_by','approved_by','consent_verified_by','search_vector'])=(to_jsonb(OLD)-ARRAY['created_by','updated_by','approved_by','consent_verified_by','search_vector']) THEN
  PERFORM public.append_security_audit('content.identity_reference_cleared',TG_TABLE_NAME,NEW.id::text); RETURN NEW;
 END IF;
 PERFORM public.append_security_audit(CASE WHEN TG_OP='INSERT' THEN 'content.created' ELSE 'content.updated' END,TG_TABLE_NAME,NEW.id::text);
 kind:=CASE TG_TABLE_NAME WHEN 'events' THEN 'event' WHEN 'news_articles' THEN 'news_article' WHEN 'projects' THEN 'project'
  WHEN 'research_entries' THEN 'research_entry' WHEN 'technical_communities' THEN 'technical_community' WHEN 'gallery_albums' THEN 'gallery_album'
  WHEN 'site_settings' THEN CASE WHEN (to_jsonb(NEW)->>'is_public')::boolean THEN 'site_setting' END ELSE NULL END;
 IF kind IS NOT NULL AND NEW.publication_status IN ('approved','published','archived') THEN
  -- The owner is already write-locked. Never snapshot private settings, participant
  -- responses, team-personal JSON or authorization/audit identity metadata.
  snapshot:=to_jsonb(NEW)-ARRAY['created_by','updated_by','approved_by','team_members_json','team_consent_confirmed','source_submission_id','search_vector'];
  SELECT coalesce(max(revision_number),0)+1 INTO next_revision FROM public.content_revisions WHERE entity_type=kind AND entity_id=NEW.id;
  INSERT INTO public.content_revisions(entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json,created_by)
   VALUES(kind,NEW.id,next_revision,NEW.publication_status,snapshot,public.security_user_id());
 END IF;
 RETURN NEW;
END $$;
-- Graph/lifecycle trigger bodies already validate rows and use fixed qualified
-- objects. Run them as trusted triggers; do not grant API access to graph tables.
DO $$ DECLARE name text; BEGIN
 FOREACH name IN ARRAY ARRAY['sync_direct_media_reference','validate_content_revision_owner','validate_and_fence_media_reference','guard_content_delete','cleanup_content_owner','pin_revision_cover','immutable_media_version','guard_media_reference_mutation','guard_protected_reference_delete','enforce_session_attendance_form','protect_active_attendance_form','guard_setting_schema'] LOOP
  EXECUTE format('ALTER FUNCTION public.%I() SECURITY DEFINER',name);
 END LOOP;
END $$;

CREATE FUNCTION public.save_site_setting(p_id uuid,p_key text,p_category text,p_value jsonb,p_public boolean,p_status public.publication_status,p_published_at timestamptz) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'Settings MFA permission required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.site_settings(id,key,category,value_json,is_public,publication_status,published_at,updated_by)
 VALUES(p_id,p_key,p_category,p_value,p_public,p_status,p_published_at,public.security_user_id())
 ON CONFLICT(id) DO UPDATE SET key=excluded.key,category=excluded.category,value_json=excluded.value_json,is_public=excluded.is_public,publication_status=excluded.publication_status,published_at=excluded.published_at,updated_by=excluded.updated_by;
 RETURN p_id;
END $$;
CREATE FUNCTION public.get_staff_submission(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.has_admin_permission('contact.view_pii') THEN RAISE EXCEPTION 'PII MFA permission required' USING ERRCODE='42501'; END IF;
 SELECT to_jsonb(s) INTO result FROM public.form_submissions s WHERE id=p_id;
 PERFORM public.append_security_audit('pii.submission_viewed','form_submission',p_id::text); RETURN result;
END $$;

GRANT SELECT(id,slug,label,term_start,term_end,is_current,is_historical_baseline,publication_status,published_at) ON public.leadership_terms TO anon,authenticated;
CREATE POLICY public_content_read ON public.leadership_terms FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.leadership_terms FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.current_active_role() IS NOT NULL)));
CREATE VIEW public.leadership_terms_public_v WITH(security_invoker=true) AS SELECT id,slug,label,term_start,term_end,is_current,is_historical_baseline,publication_status,published_at FROM public.leadership_terms WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.leadership_terms_public_v TO anon,authenticated;
GRANT INSERT(id,slug,label,term_start,term_end,is_current,is_historical_baseline,publication_status,published_at),UPDATE(id,slug,label,term_start,term_end,is_current,is_historical_baseline,publication_status,published_at) ON public.leadership_terms TO authenticated;
CREATE POLICY editorial_insert ON public.leadership_terms FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.leadership_terms FOR UPDATE TO authenticated USING(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.leadership_terms FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.leadership_terms FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,term_id,role_title,role_group,display_order,full_name,campus_or_college,academic_department,public_email,responsibility_summary,portrait_media_id,publication_status,published_at) ON public.officer_profiles TO anon,authenticated;
CREATE POLICY public_content_read ON public.officer_profiles FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.leadership_terms lt WHERE lt.id=officer_profiles.term_id AND lt.publication_status='published' AND lt.published_at<=now()) AND (portrait_media_id IS NULL OR portrait_consent_status IN ('historical_owner_authorized','verified_consented')));
CREATE POLICY staff_or_public_read ON public.officer_profiles FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.leadership_terms lt WHERE lt.id=officer_profiles.term_id AND lt.publication_status='published' AND lt.published_at<=now()) AND (portrait_media_id IS NULL OR portrait_consent_status IN ('historical_owner_authorized','verified_consented'))) OR (public.current_active_role() IS NOT NULL AND (public.current_active_role() IS NOT NULL)));
CREATE VIEW public.officer_profiles_public_v WITH(security_invoker=true) AS SELECT id,term_id,role_title,role_group,display_order,full_name,campus_or_college,academic_department,public_email,responsibility_summary,portrait_media_id,publication_status,published_at FROM public.officer_profiles WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.leadership_terms lt WHERE lt.id=officer_profiles.term_id AND lt.publication_status='published' AND lt.published_at<=now());
GRANT SELECT ON public.officer_profiles_public_v TO anon,authenticated;
GRANT INSERT(id,term_id,role_title,role_group,display_order,full_name,campus_or_college,academic_department,public_email,responsibility_summary,portrait_media_id,publication_status,published_at,portrait_consent_status,consent_evidence_note,consent_verified_at),UPDATE(id,term_id,role_title,role_group,display_order,full_name,campus_or_college,academic_department,public_email,responsibility_summary,portrait_media_id,publication_status,published_at,portrait_consent_status,consent_evidence_note,consent_verified_at) ON public.officer_profiles TO authenticated;
CREATE POLICY editorial_insert ON public.officer_profiles FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.officer_profiles FOR UPDATE TO authenticated USING(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('leadership.manage') AND (public.current_active_role() IS NOT NULL) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.officer_profiles FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,title,summary,body_md,has_detail_page,category,scope,host_campus,temporal_kind,starts_at,ends_at,timezone,venue_name,venue_address,format,online_url,cover_media_id,gallery_album_id,registration_mode,registration_form_id,external_registration_url,capacity,waitlist_enabled,is_featured_home,publication_status,published_at) ON public.events TO anon,authenticated;
CREATE POLICY public_content_read ON public.events FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.events FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('event',id,created_by))));
CREATE VIEW public.events_public_v WITH(security_invoker=true) AS SELECT id,slug,title,summary,body_md,has_detail_page,category,scope,host_campus,temporal_kind,starts_at,ends_at,timezone,venue_name,venue_address,format,online_url,cover_media_id,gallery_album_id,registration_mode,registration_form_id,external_registration_url,capacity,waitlist_enabled,is_featured_home,publication_status,published_at FROM public.events WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.events_public_v TO anon,authenticated;
GRANT INSERT(id,slug,title,summary,body_md,has_detail_page,category,scope,host_campus,temporal_kind,starts_at,ends_at,timezone,venue_name,venue_address,format,online_url,cover_media_id,gallery_album_id,registration_mode,registration_form_id,external_registration_url,capacity,waitlist_enabled,is_featured_home,publication_status,published_at),UPDATE(id,slug,title,summary,body_md,has_detail_page,category,scope,host_campus,temporal_kind,starts_at,ends_at,timezone,venue_name,venue_address,format,online_url,cover_media_id,gallery_album_id,registration_mode,registration_form_id,external_registration_url,capacity,waitlist_enabled,is_featured_home,publication_status,published_at) ON public.events TO authenticated;
CREATE POLICY editorial_insert ON public.events FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('events.manage') AND (public.can_access_scoped_resource('event',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.events FOR UPDATE TO authenticated USING(public.has_admin_permission('events.manage') AND (public.can_access_scoped_resource('event',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('events.manage') AND (public.can_access_scoped_resource('event',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,title,summary,category,event_id,flickr_album_url,cover_media_id,captured_date,date_precision,display_order,publication_status,published_at) ON public.gallery_albums TO anon,authenticated;
CREATE POLICY public_content_read ON public.gallery_albums FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.gallery_albums FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR public.can_access_event(event_id))));
CREATE VIEW public.gallery_albums_public_v WITH(security_invoker=true) AS SELECT id,slug,title,summary,category,event_id,flickr_album_url,cover_media_id,captured_date,date_precision,display_order,publication_status,published_at FROM public.gallery_albums WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.gallery_albums_public_v TO anon,authenticated;
GRANT INSERT(id,slug,title,summary,category,event_id,flickr_album_url,cover_media_id,captured_date,date_precision,display_order,publication_status,published_at),UPDATE(id,slug,title,summary,category,event_id,flickr_album_url,cover_media_id,captured_date,date_precision,display_order,publication_status,published_at) ON public.gallery_albums TO authenticated;
CREATE POLICY editorial_insert ON public.gallery_albums FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR public.can_access_event(event_id)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.gallery_albums FOR UPDATE TO authenticated USING(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR public.can_access_event(event_id)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR public.can_access_event(event_id)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,album_id,media_asset_id,caption,photographer_credit,display_order,is_featured_home,publication_status,published_at) ON public.gallery_items TO anon,authenticated;
CREATE POLICY public_content_read ON public.gallery_items FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND ga.publication_status='published' AND ga.published_at<=now()));
CREATE POLICY staff_or_public_read ON public.gallery_items FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND ga.publication_status='published' AND ga.published_at<=now())) OR (public.current_active_role() IS NOT NULL AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND public.can_access_event(ga.event_id)))));
CREATE VIEW public.gallery_items_public_v WITH(security_invoker=true) AS SELECT id,album_id,media_asset_id,caption,photographer_credit,display_order,is_featured_home,publication_status,published_at FROM public.gallery_items WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now() AND EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND ga.publication_status='published' AND ga.published_at<=now());
GRANT SELECT ON public.gallery_items_public_v TO anon,authenticated;
GRANT INSERT(id,album_id,media_asset_id,caption,photographer_credit,display_order,is_featured_home,publication_status,published_at),UPDATE(id,album_id,media_asset_id,caption,photographer_credit,display_order,is_featured_home,publication_status,published_at) ON public.gallery_items TO authenticated;
CREATE POLICY editorial_insert ON public.gallery_items FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND public.can_access_event(ga.event_id))) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.gallery_items FOR UPDATE TO authenticated USING(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND public.can_access_event(ga.event_id))) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('events.manage') AND (public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.id=gallery_items.album_id AND public.can_access_event(ga.event_id))) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.gallery_items FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,title,excerpt,body_md,has_detail_page,category,date_precision,activity_date,cover_media_id,related_event_id,related_album_id,author_label,is_featured,publication_status,published_at) ON public.news_articles TO anon,authenticated;
CREATE POLICY public_content_read ON public.news_articles FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.news_articles FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('news_articles',id,created_by))));
CREATE VIEW public.news_articles_public_v WITH(security_invoker=true) AS SELECT id,slug,title,excerpt,body_md,has_detail_page,category,date_precision,activity_date,cover_media_id,related_event_id,related_album_id,author_label,is_featured,publication_status,published_at FROM public.news_articles WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.news_articles_public_v TO anon,authenticated;
GRANT INSERT(id,slug,title,excerpt,body_md,has_detail_page,category,date_precision,activity_date,cover_media_id,related_event_id,related_album_id,author_label,is_featured,publication_status,published_at),UPDATE(id,slug,title,excerpt,body_md,has_detail_page,category,date_precision,activity_date,cover_media_id,related_event_id,related_album_id,author_label,is_featured,publication_status,published_at) ON public.news_articles TO authenticated;
CREATE POLICY editorial_insert ON public.news_articles FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('news_articles',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.news_articles FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('news_articles',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('news_articles',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.news_articles FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,title,summary,body_md,has_detail_page,technical_domain,project_stage,host_campus_or_college,repository_url,demo_url,cover_media_id,is_featured_home,publication_status,published_at) ON public.projects TO anon,authenticated;
CREATE POLICY public_content_read ON public.projects FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.projects FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('projects',id,created_by))));
CREATE VIEW public.projects_public_v WITH(security_invoker=true) AS SELECT id,slug,title,summary,body_md,has_detail_page,technical_domain,project_stage,host_campus_or_college,repository_url,demo_url,cover_media_id,is_featured_home,publication_status,published_at FROM public.projects WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.projects_public_v TO anon,authenticated;
GRANT INSERT(id,slug,title,summary,body_md,has_detail_page,technical_domain,project_stage,host_campus_or_college,repository_url,demo_url,cover_media_id,is_featured_home,publication_status,published_at,team_members_json,team_consent_confirmed),UPDATE(id,slug,title,summary,body_md,has_detail_page,technical_domain,project_stage,host_campus_or_college,repository_url,demo_url,cover_media_id,is_featured_home,publication_status,published_at,team_members_json,team_consent_confirmed) ON public.projects TO authenticated;
CREATE POLICY editorial_insert ON public.projects FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('projects',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.projects FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('projects',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('projects',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,title,entry_type,summary,body_md,has_detail_page,external_url,ieee_society_tag,publication_status,published_at) ON public.research_entries TO anon,authenticated;
CREATE POLICY public_content_read ON public.research_entries FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.research_entries FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('research_entries',id,created_by))));
CREATE VIEW public.research_entries_public_v WITH(security_invoker=true) AS SELECT id,slug,title,entry_type,summary,body_md,has_detail_page,external_url,ieee_society_tag,publication_status,published_at FROM public.research_entries WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.research_entries_public_v TO anon,authenticated;
GRANT INSERT(id,slug,title,entry_type,summary,body_md,has_detail_page,external_url,ieee_society_tag,publication_status,published_at),UPDATE(id,slug,title,entry_type,summary,body_md,has_detail_page,external_url,ieee_society_tag,publication_status,published_at) ON public.research_entries TO authenticated;
CREATE POLICY editorial_insert ON public.research_entries FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('research_entries',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.research_entries FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('research_entries',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('research_entries',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.research_entries FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.research_entries FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,name,category,summary,external_url,eligibility_note,deadline_at,display_order,publication_status,published_at) ON public.opportunities TO anon,authenticated;
CREATE POLICY public_content_read ON public.opportunities FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.opportunities FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('opportunities',id,created_by))));
CREATE VIEW public.opportunities_public_v WITH(security_invoker=true) AS SELECT id,slug,name,category,summary,external_url,eligibility_note,deadline_at,display_order,publication_status,published_at FROM public.opportunities WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.opportunities_public_v TO anon,authenticated;
GRANT INSERT(id,slug,name,category,summary,external_url,eligibility_note,deadline_at,display_order,publication_status,published_at),UPDATE(id,slug,name,category,summary,external_url,eligibility_note,deadline_at,display_order,publication_status,published_at) ON public.opportunities TO authenticated;
CREATE POLICY editorial_insert ON public.opportunities FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('opportunities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.opportunities FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('opportunities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('opportunities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,anchor_id,title,category,summary,external_url,media_asset_id,display_order,publication_status,published_at) ON public.resources TO anon,authenticated;
CREATE POLICY public_content_read ON public.resources FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.resources FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('resources',id,created_by))));
CREATE VIEW public.resources_public_v WITH(security_invoker=true) AS SELECT id,slug,anchor_id,title,category,summary,external_url,media_asset_id,display_order,publication_status,published_at FROM public.resources WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.resources_public_v TO anon,authenticated;
GRANT INSERT(id,slug,anchor_id,title,category,summary,external_url,media_asset_id,display_order,publication_status,published_at),UPDATE(id,slug,anchor_id,title,category,summary,external_url,media_asset_id,display_order,publication_status,published_at) ON public.resources TO authenticated;
CREATE POLICY editorial_insert ON public.resources FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('resources',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.resources FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('resources',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('resources',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.resources FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();

GRANT SELECT(id,slug,name,short_name,affiliation_tier,tier_badge_label,summary,body_md,external_url,cta_label,charter_verified,charter_date,charter_reference,cover_media_id,display_order,publication_status,published_at) ON public.technical_communities TO anon,authenticated;
CREATE POLICY public_content_read ON public.technical_communities FOR SELECT TO anon USING(publication_status='published' AND published_at IS NOT NULL AND published_at<=now());
CREATE POLICY staff_or_public_read ON public.technical_communities FOR SELECT TO authenticated USING((publication_status='published' AND published_at IS NOT NULL AND published_at<=now()) OR (public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('technical_communities',id,created_by))));
CREATE VIEW public.technical_communities_public_v WITH(security_invoker=true) AS SELECT id,slug,name,short_name,affiliation_tier,tier_badge_label,summary,body_md,external_url,cta_label,charter_verified,charter_date,charter_reference,cover_media_id,display_order,publication_status,published_at FROM public.technical_communities WHERE publication_status='published' AND published_at IS NOT NULL AND published_at<=now();
GRANT SELECT ON public.technical_communities_public_v TO anon,authenticated;
GRANT INSERT(id,slug,name,short_name,affiliation_tier,tier_badge_label,summary,body_md,external_url,cta_label,charter_verified,charter_date,charter_reference,cover_media_id,display_order,publication_status,published_at),UPDATE(id,slug,name,short_name,affiliation_tier,tier_badge_label,summary,body_md,external_url,cta_label,charter_verified,charter_date,charter_reference,cover_media_id,display_order,publication_status,published_at) ON public.technical_communities TO authenticated;
CREATE POLICY editorial_insert ON public.technical_communities FOR INSERT TO authenticated WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('technical_communities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE POLICY editorial_update ON public.technical_communities FOR UPDATE TO authenticated USING(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('technical_communities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish'))) WITH CHECK(public.has_admin_permission('content.edit') AND (public.can_access_scoped_resource('technical_communities',id,created_by)) AND (publication_status IN ('draft','in_review') OR public.has_admin_permission('content.publish')));
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.technical_communities FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();
CREATE TRIGGER editorial_actor BEFORE INSERT OR UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_audit_columns();
CREATE TRIGGER editorial_audit AFTER INSERT OR UPDATE OR DELETE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.audit_editorial_change();
CREATE FUNCTION public.update_staff_session(p_id uuid,p_patch jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE row_value public.event_sessions;
BEGIN
 IF NOT public.has_admin_permission('events.manage') THEN RAISE EXCEPTION 'Session operation permission required' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(512006);
 SELECT * INTO row_value FROM public.event_sessions WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR NOT(public.can_access_scoped_resource('event_session',row_value.id,row_value.created_by) OR public.can_access_event(row_value.event_id)) THEN RAISE EXCEPTION 'Session scope denied' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_patch)<>'object' OR octet_length(p_patch::text)>8192 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_patch) k WHERE k NOT IN ('title','description','location','host_campus','checkin_status','attendance_opens_at','attendance_closes_at','attendance_override_until')) THEN RAISE EXCEPTION 'Session patch field denied' USING ERRCODE='42501'; END IF;
 IF p_patch ? 'attendance_override_until' AND NOT public.has_admin_permission('attendance.override') THEN RAISE EXCEPTION 'Override MFA permission required' USING ERRCODE='42501'; END IF;
 row_value:=jsonb_populate_record(row_value,p_patch);
 UPDATE public.event_sessions SET title=row_value.title,description=row_value.description,location=row_value.location,host_campus=row_value.host_campus,checkin_status=row_value.checkin_status,
  attendance_opens_at=row_value.attendance_opens_at,attendance_closes_at=row_value.attendance_closes_at,attendance_override_until=row_value.attendance_override_until,updated_at=now() WHERE id=p_id;
 PERFORM public.append_security_audit('session.configuration_changed','event_session',p_id::text); RETURN p_id;
END $$;
GRANT SELECT(id,event_id,title,description,session_type,checkin_status,location,host_campus,session_date,start_time,end_time,attendance_opens_at,attendance_closes_at,attendance_override_until,checkin_policy,duplicate_policy,checkin_form_id,send_confirmation_email) ON public.event_sessions TO authenticated;
CREATE POLICY scoped_sessions_read ON public.event_sessions FOR SELECT TO authenticated USING(public.current_active_role() IS NOT NULL AND (public.can_access_scoped_resource('event_session',id,created_by) OR public.can_access_event(event_id)));
GRANT SELECT(id,slug,title,description,form_purpose,status,draft_schema_json,draft_revision,published_version,duplicate_policy,max_submissions,response_opens_at,response_closes_at,response_override_until,retention_days,published_at,archived_at,created_at,updated_at) ON public.forms TO authenticated;
CREATE POLICY scoped_forms_read ON public.forms FOR SELECT TO authenticated USING(public.current_active_role() IS NOT NULL AND public.can_access_scoped_resource('form',id,created_by));

-- Bounded, fixed public projections. No anonymous base media/settings privileges.
GRANT SELECT(id,provider,title,alt_text,caption,width,height,lifecycle_state,delivery_visibility,current_version_id,flickr_static_url,static_asset_key,mime_type,focal_point,source_page_url,attribution_credit) ON public.media_assets TO projection_owner;
GRANT SELECT(id,media_asset_id,imagekit_file_path,is_private_file,lifecycle_state) ON public.media_asset_versions TO projection_owner;
GRANT SELECT(id,key,value_json,is_public,publication_status,published_at) ON public.site_settings TO projection_owner;
GRANT SELECT(media_asset_id,owner_type,owner_id) ON public.media_references TO projection_owner;
GRANT SELECT(id,cover_media_id,publication_status,published_at) ON public.events,public.news_articles,public.projects,public.technical_communities TO projection_owner;
GRANT SELECT(id,cover_media_id,publication_status,published_at) ON public.gallery_albums TO projection_owner;
GRANT SELECT(album_id,media_asset_id,publication_status,published_at) ON public.gallery_items TO projection_owner;
GRANT SELECT(id,term_id,portrait_media_id,portrait_consent_status,publication_status,published_at) ON public.officer_profiles TO projection_owner;
GRANT SELECT(id,publication_status,published_at) ON public.leadership_terms TO projection_owner;
GRANT SELECT(id,media_asset_id,publication_status,published_at) ON public.resources TO projection_owner;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['media_assets','media_asset_versions','site_settings','media_references','events','news_articles','projects','technical_communities','gallery_albums','gallery_items','officer_profiles','leadership_terms','resources'] LOOP
  EXECUTE format('CREATE POLICY projection_read ON public.%I FOR SELECT TO projection_owner USING(true)',t);
 END LOOP;
END $$;
CREATE FUNCTION public.is_publicly_visible_media(p_media_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET row_security=on AS $$
 SELECT EXISTS(SELECT 1 FROM public.media_assets ma WHERE ma.id=p_media_id AND ma.lifecycle_state='active' AND ma.delivery_visibility='public' AND (
 EXISTS(SELECT 1 FROM public.events e WHERE e.cover_media_id=ma.id AND e.publication_status='published' AND e.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.news_articles n WHERE n.cover_media_id=ma.id AND n.publication_status='published' AND n.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.gallery_albums ga WHERE ga.cover_media_id=ma.id AND ga.publication_status='published' AND ga.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.gallery_items gi JOIN public.gallery_albums ga ON ga.id=gi.album_id WHERE gi.media_asset_id=ma.id AND gi.publication_status='published' AND gi.published_at<=now() AND ga.publication_status='published' AND ga.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.officer_profiles op JOIN public.leadership_terms lt ON lt.id=op.term_id WHERE op.portrait_media_id=ma.id AND op.portrait_consent_status IN ('historical_owner_authorized','verified_consented') AND op.publication_status='published' AND op.published_at<=now() AND lt.publication_status='published' AND lt.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.projects p WHERE p.cover_media_id=ma.id AND p.publication_status='published' AND p.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.technical_communities tc WHERE tc.cover_media_id=ma.id AND tc.publication_status='published' AND tc.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.resources r WHERE r.media_asset_id=ma.id AND r.publication_status='published' AND r.published_at<=now())
 OR EXISTS(SELECT 1 FROM public.media_references mr JOIN public.site_settings ss ON ss.id=mr.owner_id WHERE mr.media_asset_id=ma.id AND mr.owner_type='site_setting' AND ss.is_public AND ss.publication_status='published' AND ss.published_at<=now())
 ))
$$;
CREATE FUNCTION public.get_public_settings(p_keys text[]) RETURNS TABLE(key text,value_json jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET row_security=on AS $$
 SELECT ss.key,ss.value_json FROM public.site_settings ss WHERE cardinality(p_keys) BETWEEN 1 AND 50 AND ss.key=ANY(p_keys)
 AND ss.is_public AND ss.publication_status='published' AND ss.published_at IS NOT NULL AND ss.published_at<=now()
$$;
CREATE FUNCTION public.get_public_media(p_ids uuid[]) RETURNS TABLE(id uuid,provider public.media_provider,title text,alt_text text,caption text,width integer,height integer,public_delivery_path text,mime_type text,focal_point text,source_page_url text,attribution_credit text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' SET row_security=on AS $$
 SELECT ma.id,ma.provider,ma.title,ma.alt_text,ma.caption,ma.width,ma.height,
 CASE ma.provider WHEN 'imagekit' THEN mv.imagekit_file_path WHEN 'flickr' THEN ma.flickr_static_url ELSE ma.static_asset_key END,
 ma.mime_type,ma.focal_point,ma.source_page_url,ma.attribution_credit
 FROM public.media_assets ma LEFT JOIN public.media_asset_versions mv ON(mv.media_asset_id,mv.id)=(ma.id,ma.current_version_id)
 WHERE cardinality(p_ids) BETWEEN 1 AND 50 AND ma.id=ANY(p_ids) AND public.is_publicly_visible_media(ma.id)
 AND(ma.provider<>'imagekit' OR(mv.lifecycle_state='active' AND NOT mv.is_private_file))
$$;
-- PostgreSQL 17 role creation may grant ADMIN without SET. Only the trusted
-- migration owner receives SET; API roles remain unable to assume this role.
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN RAISE EXCEPTION 'Trusted migration owner required'; END IF;
 EXECUTE format('GRANT projection_owner TO %I WITH SET TRUE',current_user);
END $$;
GRANT CREATE ON SCHEMA public TO projection_owner;
ALTER FUNCTION public.is_publicly_visible_media(uuid) OWNER TO projection_owner;
ALTER FUNCTION public.get_public_settings(text[]) OWNER TO projection_owner;
ALTER FUNCTION public.get_public_media(uuid[]) OWNER TO projection_owner;
REVOKE CREATE ON SCHEMA public FROM projection_owner;
REVOKE ALL ON FUNCTION public.is_publicly_visible_media(uuid),public.get_public_settings(text[]),public.get_public_media(uuid[]) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_public_settings(text[]),public.get_public_media(uuid[]) TO anon,authenticated;
DO $$ DECLARE f regprocedure; BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('can_access_event','validate_public_setting','guard_setting_schema','enforce_editorial_audit_columns','audit_editorial_change','save_site_setting','get_staff_submission','update_staff_session') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner',f);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.can_access_event(uuid),public.save_site_setting(uuid,text,text,jsonb,boolean,public.publication_status,timestamptz),public.get_staff_submission(uuid),public.update_staff_session(uuid,jsonb) TO authenticated;
COMMIT;

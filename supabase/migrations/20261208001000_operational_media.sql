BEGIN;
SET LOCAL lock_timeout='5s';
-- The caller is a real trusted database connection, never a JSON role assertion.
CREATE FUNCTION public.op_require_server() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_trusted_database_actor() THEN RAISE EXCEPTION 'TRUSTED_SERVER_REQUIRED' USING ERRCODE='42501'; END IF;
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN RAISE EXCEPTION 'OPERATION_RETRY_READ_COMMITTED' USING ERRCODE='40001'; END IF;
END $$;
CREATE FUNCTION public.op_setting_int(p_key text,p_default integer,p_min integer,p_max integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE value integer;
BEGIN
 SELECT (value_json#>>'{}')::integer INTO value FROM public.site_settings WHERE key=p_key AND NOT is_public;
 value:=coalesce(value,p_default);
 IF value NOT BETWEEN p_min AND p_max THEN RAISE EXCEPTION 'INVALID_OPERATIONAL_SETTING' USING ERRCODE='23514'; END IF;
 RETURN value;
END $$;
-- Five bounded settings used by maintenance are private institutional settings;
-- no seed/configuration record is fabricated.
CREATE FUNCTION public.op_media_owner_lock(kind text,owner_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF kind='communication_campaign' THEN
  PERFORM 1 FROM public.communication_campaigns WHERE id=owner_id FOR KEY SHARE;
 ELSIF kind='email_outbox_item' THEN
  PERFORM 1 FROM public.email_outbox_queue WHERE id=owner_id FOR KEY SHARE;
 ELSE PERFORM public.lock_content_owner(kind,owner_id); RETURN;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'OWNER_NOT_FOUND' USING ERRCODE='23503'; END IF;
END $$;
-- Extend the existing hardcoded owner map without changing any earlier migration.
CREATE OR REPLACE FUNCTION public.lock_content_owner(kind text, owner_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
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
    WHEN 'communication_campaign' THEN PERFORM 1 FROM public.communication_campaigns WHERE id=owner_id FOR KEY SHARE;
    WHEN 'email_outbox_item' THEN PERFORM 1 FROM public.email_outbox_queue WHERE id=owner_id FOR KEY SHARE;
    ELSE RAISE EXCEPTION 'Owner module not enabled: %',kind USING ERRCODE='23503';
  END CASE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner not found' USING ERRCODE='23503'; END IF;
END $$;

CREATE FUNCTION public.op_media_delete(p_asset uuid,p_reason text,p_version uuid DEFAULT NULL) RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.media_assets; v public.media_asset_versions; q uuid; keep integer; age_hours integer;
BEGIN
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN RAISE EXCEPTION 'MEDIA_RETRY_READ_COMMITTED' USING ERRCODE='40001'; END IF;
 IF p_reason='manual_trash_purge' THEN
  IF NOT public.is_trusted_database_actor() AND NOT public.has_admin_permission('media.purge') THEN RAISE EXCEPTION 'MEDIA_PURGE_DENIED' USING ERRCODE='42501'; END IF;
 ELSE PERFORM public.op_require_server(); END IF;
 IF p_reason NOT IN ('manual_trash_purge','auto_unreferenced_orphan','obsolete_version_prune','abandoned_upload_168h') THEN RAISE EXCEPTION 'INVALID_DELETE_REASON' USING ERRCODE='23514'; END IF;
 SELECT * INTO a FROM public.media_assets WHERE id=p_asset FOR UPDATE;
 IF NOT FOUND OR a.provider<>'imagekit' OR a.category_folder='brand' THEN RAISE EXCEPTION 'MEDIA_NOT_ELIGIBLE' USING ERRCODE='23514'; END IF;
 keep:=public.op_setting_int('media_retained_previous_versions',1,1,20);
 age_hours:=public.op_setting_int('media_abandoned_hours',168,24,8760);
 IF p_reason='obsolete_version_prune' THEN
  IF p_version IS NULL OR a.lifecycle_state NOT IN ('active','archived') OR a.current_version_id=p_version
   OR EXISTS(SELECT 1 FROM public.media_asset_versions WHERE media_asset_id=a.id AND id=p_version AND id IN
    (SELECT id FROM public.media_asset_versions WHERE media_asset_id=a.id AND id IS DISTINCT FROM a.current_version_id AND lifecycle_state IN ('active','obsolete_retained') ORDER BY version_number DESC LIMIT keep))
   OR EXISTS(SELECT 1 FROM public.media_references WHERE media_asset_id=a.id AND asset_version_id=p_version) THEN RAISE EXCEPTION 'VERSION_RETAINED' USING ERRCODE='23514'; END IF;
 ELSE
  IF p_version IS NOT NULL THEN RAISE EXCEPTION 'WHOLE_ASSET_REQUIRED' USING ERRCODE='23514'; END IF;
  IF a.lifecycle_state='pending_remote_delete' THEN RETURN QUERY SELECT id FROM public.media_deletion_queue WHERE media_asset_id=a.id; RETURN; END IF;
  IF EXISTS(SELECT 1 FROM public.media_references WHERE media_asset_id=a.id) OR EXISTS(SELECT 1 FROM public.user_profiles WHERE avatar_media_id=a.id) THEN RAISE EXCEPTION 'MEDIA_REFERENCED' USING ERRCODE='23514'; END IF;
  IF p_reason='manual_trash_purge' AND a.lifecycle_state<>'trashed' THEN RAISE EXCEPTION 'TRASH_REQUIRED' USING ERRCODE='23514'; END IF;
  IF p_reason='auto_unreferenced_orphan' AND (a.lifecycle_state NOT IN ('active','archived') OR NOT a.auto_delete_when_unreferenced OR public.op_setting_int('media_auto_orphan_cleanup',1,0,1)=0) THEN RAISE EXCEPTION 'ORPHAN_NOT_ELIGIBLE' USING ERRCODE='23514'; END IF;
  IF p_reason='abandoned_upload_168h' AND(a.lifecycle_state<>'uploading' OR a.created_at+make_interval(hours=>age_hours)>statement_timestamp() OR a.pending_upload_expires_at IS NULL OR a.pending_upload_expires_at>statement_timestamp()) THEN RAISE EXCEPTION 'UPLOAD_NOT_EXPIRED' USING ERRCODE='23514'; END IF;
  UPDATE public.media_assets SET current_version_id=NULL,lifecycle_state='pending_remote_delete',updated_at=now() WHERE id=a.id;
 END IF;
 FOR v IN SELECT * FROM public.media_asset_versions WHERE media_asset_id=a.id AND (p_version IS NULL OR id=p_version) AND lifecycle_state<>'purged' ORDER BY id FOR UPDATE LOOP
  UPDATE public.media_asset_versions SET lifecycle_state='pending_remote_delete' WHERE id=v.id;
  INSERT INTO public.media_deletion_queue(media_asset_id,asset_version_id,imagekit_file_id,imagekit_file_path,reason)
   VALUES(a.id,v.id,v.imagekit_file_id,v.imagekit_file_path,p_reason) ON CONFLICT(imagekit_file_id) DO NOTHING RETURNING id INTO q;
  IF q IS NULL THEN SELECT id INTO q FROM public.media_deletion_queue WHERE imagekit_file_id=v.imagekit_file_id; END IF;
  RETURN NEXT q;
 END LOOP;
 IF p_version IS NULL AND NOT EXISTS(SELECT 1 FROM public.media_asset_versions WHERE media_asset_id=a.id AND lifecycle_state<>'purged') THEN
  UPDATE public.media_assets SET lifecycle_state=CASE WHEN p_reason='abandoned_upload_168h' THEN 'abandoned_cleaned'::public.media_lifecycle ELSE 'purged'::public.media_lifecycle END,bytes=0,declared_bytes=0 WHERE id=a.id;
 END IF;
 PERFORM public.append_security_audit('media_deletion_fenced','media_asset',a.id::text);
END $$;
CREATE FUNCTION public.op_claim_media_deletion() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.media_deletion_queue; lease uuid:=gen_random_uuid();
BEGIN
 PERFORM public.op_require_server();
 SELECT * INTO q FROM public.media_deletion_queue WHERE status IN ('queued','failed_retryable','processing') AND next_attempt_at<=now() AND (locked_until IS NULL OR locked_until<now()) AND attempt_count<5 ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE public.media_deletion_queue SET status='processing',lease_token=lease,locked_until=now()+interval '2 minutes',attempt_count=attempt_count+1 WHERE id=q.id;
 RETURN jsonb_build_object('id',q.id,'lease',lease,'file_id',q.imagekit_file_id,'file_path',q.imagekit_file_path);
END $$;
CREATE FUNCTION public.op_complete_media_deletion(p_id uuid,p_lease uuid,p_remote_status integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.media_deletion_queue;
BEGIN
 PERFORM public.op_require_server();
 -- Parent -> version -> queue, same order as preparation. Never network I/O here.
 SELECT * INTO q FROM public.media_deletion_queue WHERE id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'DELETE_NOT_FOUND' USING ERRCODE='23503'; END IF;
 PERFORM 1 FROM public.media_assets WHERE id=q.media_asset_id FOR UPDATE;
 PERFORM 1 FROM public.media_asset_versions WHERE id=q.asset_version_id FOR UPDATE;
 SELECT * INTO q FROM public.media_deletion_queue WHERE id=p_id FOR UPDATE;
 IF q.status='completed' AND q.lease_token=p_lease THEN RETURN; END IF;
 IF q.status<>'processing' OR q.lease_token IS DISTINCT FROM p_lease OR q.locked_until<=now() THEN RAISE EXCEPTION 'STALE_DELETE_LEASE' USING ERRCODE='42501'; END IF;
 IF p_remote_status NOT IN (204,404) THEN
  UPDATE public.media_deletion_queue SET status=CASE WHEN attempt_count>=5 THEN 'dead_letter' ELSE 'failed_retryable' END,locked_until=NULL,next_attempt_at=now()+interval '5 minutes',last_error='REMOTE_DELETE_FAILED' WHERE id=q.id;
  RETURN;
 END IF;
 UPDATE public.media_asset_versions SET lifecycle_state='purged' WHERE id=q.asset_version_id;
 UPDATE public.media_deletion_queue SET status='completed',completed_at=now(),locked_until=NULL,last_error=NULL WHERE id=q.id;
 UPDATE public.media_assets a SET bytes=(SELECT coalesce(sum(bytes),0) FROM public.media_asset_versions WHERE media_asset_id=a.id AND lifecycle_state<>'purged'),updated_at=now() WHERE a.id=q.media_asset_id;
 IF q.reason<>'obsolete_version_prune' AND NOT EXISTS(SELECT 1 FROM public.media_asset_versions WHERE media_asset_id=q.media_asset_id AND lifecycle_state<>'purged') THEN
  UPDATE public.media_assets SET lifecycle_state='purged',declared_bytes=0 WHERE id=q.media_asset_id;
 END IF;
 PERFORM public.append_security_audit('media_deletion_completed','media_asset',q.media_asset_id::text);
END $$;
CREATE FUNCTION public.op_activate_media_version(p_asset uuid,p_version uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.media_assets; v public.media_asset_versions;
BEGIN
 PERFORM public.op_require_server(); PERFORM pg_advisory_xact_lock(512010);
 SELECT * INTO a FROM public.media_assets WHERE id=p_asset FOR UPDATE;
 SELECT * INTO v FROM public.media_asset_versions WHERE id=p_version AND media_asset_id=p_asset FOR UPDATE;
 IF a.id IS NULL OR v.id IS NULL OR a.provider<>'imagekit' OR a.lifecycle_state NOT IN ('uploading','active','archived') OR v.lifecycle_state NOT IN ('active','obsolete_retained') OR v.is_private_file IS DISTINCT FROM (a.delivery_visibility='private_restricted') THEN RAISE EXCEPTION 'VERSION_ACTIVATION_DENIED' USING ERRCODE='23514'; END IF;
 UPDATE public.media_asset_versions SET lifecycle_state='obsolete_retained' WHERE id=a.current_version_id AND id<>v.id;
 UPDATE public.media_asset_versions SET lifecycle_state='active' WHERE id=v.id;
 UPDATE public.media_assets SET current_version_id=v.id,lifecycle_state='active',bytes=(SELECT coalesce(sum(bytes),0) FROM public.media_asset_versions WHERE media_asset_id=a.id AND lifecycle_state<>'purged'),updated_at=now() WHERE id=a.id;
 PERFORM public.append_security_audit('media_version_activated','media_asset',a.id::text);
END $$;
-- New polymorphic owners have the same owner-delete/graph cleanup contract.
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.communication_campaigns FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('communication_campaign');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.communication_campaigns FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('communication_campaign');
CREATE TRIGGER guard_owner_delete BEFORE DELETE ON public.email_outbox_queue FOR EACH ROW EXECUTE FUNCTION public.guard_content_delete('email_outbox_item');
CREATE TRIGGER cleanup_owner AFTER DELETE ON public.email_outbox_queue FOR EACH ROW EXECUTE FUNCTION public.cleanup_content_owner('email_outbox_item');
DO $$ DECLARE f regprocedure; BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'op\_%' ESCAPE '\' LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner',f);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.op_media_delete(uuid,text,uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.op_claim_media_deletion(),public.op_complete_media_deletion(uuid,uuid,integer),public.op_activate_media_version(uuid,uuid) TO service_role;
COMMIT;

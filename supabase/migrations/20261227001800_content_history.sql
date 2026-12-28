-- Batch 02 completion: staff can read a record's stored versions and must give a reason when returning a record to draft.
-- Additive only: no accepted table, column, policy, grant or function changes. Nothing here is executable by anon or the service role.
-- Rollback: DROP the three functions and the index below. Reasons already recorded stay in the append-only audit log.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE INDEX audit_content_returned_idx ON public.audit_activity_logs(target_id) WHERE action='content.returned_to_draft';
-- Versions and return reasons of one record. Limited to records the caller can already open, and to columns staff can already select.
-- Officers' names are not included; the role recorded with a return is.
CREATE FUNCTION public.list_content_history(p_kind text,p_id uuid)
RETURNS TABLE(entry text,version integer,status public.publication_status,recorded_at timestamptz,actor_role public.admin_role,reason text,snapshot jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE target text;versioned text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.list_content_editor_state(ARRAY[p_kind]) s WHERE s.id=p_id) THEN RAISE EXCEPTION 'Content record is not available' USING ERRCODE='42501';END IF;
 target:=CASE p_kind WHEN 'news' THEN 'news_articles' WHEN 'project' THEN 'projects' WHEN 'research' THEN 'research_entries' WHEN 'opportunity' THEN 'opportunities'
  WHEN 'resource' THEN 'resources' WHEN 'community' THEN 'technical_communities' WHEN 'term' THEN 'leadership_terms' WHEN 'officer' THEN 'officer_profiles' WHEN 'event' THEN 'events' END;
 versioned:=CASE p_kind WHEN 'news' THEN 'news_article' WHEN 'project' THEN 'project' WHEN 'research' THEN 'research_entry' WHEN 'community' THEN 'technical_community' WHEN 'event' THEN 'event' END;
 RETURN QUERY SELECT h.entry,h.version,h.status,h.recorded_at,h.actor_role,h.reason,h.snapshot FROM (
  SELECT 'version'::text,r.revision_number,r.status_at_snapshot,r.created_at,NULL::public.admin_role,NULL::text,
   (SELECT jsonb_object_agg(v.key,v.value) FROM jsonb_each(r.snapshot_json) v JOIN pg_catalog.pg_attribute a ON a.attrelid=to_regclass(format('public.%I',target)) AND a.attname=v.key AND a.attnum>0 AND NOT a.attisdropped
     WHERE pg_catalog.has_column_privilege('authenticated',a.attrelid,a.attnum,'SELECT'))
   FROM public.content_revisions r WHERE r.entity_type=versioned AND r.entity_id=p_id
  UNION ALL SELECT 'returned',NULL,(l.metadata_json->>'from_status')::public.publication_status,l.created_at,l.actor_role,l.metadata_json->>'reason',NULL
   FROM public.audit_activity_logs l WHERE l.action='content.returned_to_draft' AND l.target_type=target AND l.target_id=p_id::text
 ) h(entry,version,status,recorded_at,actor_role,reason,snapshot) ORDER BY h.recorded_at DESC,h.version DESC NULLS LAST LIMIT 100;
END $$;
-- Internal: stores the reason. A caller cannot forge one: the record must have become a draft in this same transaction, and an API call is one transaction.
CREATE FUNCTION public.op_note_content_return(p_table text,p_id uuid,p_from public.publication_status,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=public.security_user_id();label text;returned boolean;
BEGIN
 IF public.current_active_role() IS NULL OR p_table IS NULL OR p_table NOT IN ('news_articles','projects','research_entries','opportunities','resources','technical_communities','leadership_terms','officer_profiles','events') THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501';END IF;
 EXECUTE format('SELECT r.publication_status=''draft'' AND r.updated_at=now() FROM public.%I r WHERE r.id=$1',p_table) INTO returned USING p_id;
 IF returned IS NOT TRUE THEN RAISE EXCEPTION 'CONTENT_RETURN_INVALID' USING ERRCODE='42501';END IF;
 SELECT u.full_name INTO label FROM public.user_profiles u WHERE u.id=who;
 INSERT INTO public.audit_activity_logs(actor_user_id,actor_role,actor_display_name,action,target_type,target_id,summary,metadata_json)
  VALUES(who,public.current_active_role(),coalesce(label,'Staff officer'),'content.returned_to_draft',p_table,p_id::text,'content.returned_to_draft',jsonb_build_object('from_status',p_from,'reason',p_reason));
END $$;
-- SECURITY INVOKER: save_content_record() and the accepted policies decide whether the caller may return this record.
CREATE FUNCTION public.return_content_to_draft(p_kind text,p_id uuid,p_expected timestamptz,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE target text;before public.publication_status;note text:=btrim(coalesce(p_reason,''));
BEGIN
 IF p_expected IS NULL THEN RAISE EXCEPTION 'CONTENT_RETURN_INVALID' USING ERRCODE='23514';END IF;
 target:=public.op_open_content_write(p_kind,p_id,p_expected);
 EXECUTE format('SELECT r.publication_status FROM public.%I r WHERE r.id=$1',target) INTO before USING p_id;
 IF before IS NULL OR before='draft' THEN RAISE EXCEPTION 'CONTENT_RETURN_INVALID' USING ERRCODE='23514';END IF;
 IF char_length(note) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'CONTENT_REASON_INVALID' USING ERRCODE='23514';END IF;
 PERFORM public.save_content_record(p_kind,p_id,p_expected,'{}'::jsonb,'draft');
 PERFORM public.op_note_content_return(target,p_id,before,note);
END $$;
REVOKE ALL ON FUNCTION public.list_content_history(text,uuid),public.op_note_content_return(text,uuid,public.publication_status,text),public.return_content_to_draft(text,uuid,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor;
-- op_note_content_return is called by the invoker-rights return, so staff need it; it refuses every other use.
GRANT EXECUTE ON FUNCTION public.list_content_history(text,uuid),public.op_note_content_return(text,uuid,public.publication_status,text),public.return_content_to_draft(text,uuid,timestamptz,text) TO authenticated;
COMMIT;

-- Batch 02 institutional management (ADMIN-002, ADMIN-003, ADMIN-005). Additive only: no table, column, policy,
-- grant on a table or accepted function changes. Nothing here is executable by anon or the service role.
-- Rollback: DROP TRIGGER enforce_event_rules ON public.events, then DROP the functions created below. No data is altered.
BEGIN;
SET LOCAL lock_timeout='5s';

-- Website content and events --------------------------------------------------
-- Columns staff may not select directly (revision time, consent), projected only for records the caller can already read as staff.
CREATE FUNCTION public.list_content_editor_state(p_kinds text[]) RETURNS TABLE(kind text,id uuid,revision timestamptz,can_edit boolean,consent text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE editor boolean:=public.has_admin_permission('content.edit');leader boolean:=public.has_admin_permission('leadership.manage');organizer boolean:=public.has_admin_permission('events.manage');
BEGIN
 IF public.current_active_role() IS NULL THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT s.kind,s.id,s.revision,s.can_edit,s.consent FROM (
  SELECT 'news'::text,r.id,r.updated_at,editor,NULL::text FROM public.news_articles r WHERE 'news'=ANY(p_kinds) AND public.can_access_scoped_resource('news_articles',r.id,r.created_by)
  UNION ALL SELECT 'project',r.id,r.updated_at,editor,CASE WHEN r.team_consent_confirmed THEN 'confirmed' ELSE 'missing' END FROM public.projects r WHERE 'project'=ANY(p_kinds) AND public.can_access_scoped_resource('projects',r.id,r.created_by)
  UNION ALL SELECT 'research',r.id,r.updated_at,editor,NULL FROM public.research_entries r WHERE 'research'=ANY(p_kinds) AND public.can_access_scoped_resource('research_entries',r.id,r.created_by)
  UNION ALL SELECT 'opportunity',r.id,r.updated_at,editor,NULL FROM public.opportunities r WHERE 'opportunity'=ANY(p_kinds) AND public.can_access_scoped_resource('opportunities',r.id,r.created_by)
  UNION ALL SELECT 'resource',r.id,r.updated_at,editor,NULL FROM public.resources r WHERE 'resource'=ANY(p_kinds) AND public.can_access_scoped_resource('resources',r.id,r.created_by)
  UNION ALL SELECT 'community',r.id,r.updated_at,editor,NULL FROM public.technical_communities r WHERE 'community'=ANY(p_kinds) AND public.can_access_scoped_resource('technical_communities',r.id,r.created_by)
  UNION ALL SELECT 'term',r.id,r.updated_at,leader,NULL FROM public.leadership_terms r WHERE 'term'=ANY(p_kinds)
  UNION ALL SELECT 'officer',r.id,r.updated_at,leader,r.portrait_consent_status FROM public.officer_profiles r WHERE 'officer'=ANY(p_kinds)
  UNION ALL SELECT 'event',r.id,r.updated_at,organizer,NULL FROM public.events r WHERE 'event'=ANY(p_kinds) AND public.can_access_scoped_resource('event',r.id,r.created_by)
 ) s(kind,id,revision,can_edit,consent);
END $$;
-- Locks the record and refuses a save made from an older copy. It writes nothing; the caller's own rights do that.
CREATE FUNCTION public.op_open_content_write(p_kind text,p_id uuid,p_expected timestamptz) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target text;permission text:='content.edit';creator text:='r.created_by';scope text;owner uuid;current_revision timestamptz;
BEGIN
 target:=CASE p_kind WHEN 'news' THEN 'news_articles' WHEN 'project' THEN 'projects' WHEN 'research' THEN 'research_entries' WHEN 'opportunity' THEN 'opportunities'
  WHEN 'resource' THEN 'resources' WHEN 'community' THEN 'technical_communities' WHEN 'term' THEN 'leadership_terms' WHEN 'officer' THEN 'officer_profiles' WHEN 'event' THEN 'events' END;
 IF target IS NULL OR p_id IS NULL THEN RAISE EXCEPTION 'CONTENT_KIND_UNKNOWN' USING ERRCODE='23514';END IF;
 IF p_kind IN ('term','officer') THEN permission:='leadership.manage';creator:='NULL::uuid';ELSIF p_kind='event' THEN permission:='events.manage';END IF;
 IF NOT public.has_admin_permission(permission) THEN RAISE EXCEPTION 'Content permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 IF p_expected IS NULL THEN RETURN target;END IF;
 scope:=CASE p_kind WHEN 'event' THEN 'event' ELSE target END;
 EXECUTE format('SELECT %s,r.updated_at FROM public.%I r WHERE r.id=$1',creator,target) INTO owner,current_revision USING p_id;
 IF current_revision IS NULL OR (p_kind NOT IN ('term','officer') AND NOT public.can_access_scoped_resource(scope,p_id,owner)) THEN RAISE EXCEPTION 'Content record is not available' USING ERRCODE='42501';END IF;
 EXECUTE format('SELECT r.updated_at FROM public.%I r WHERE r.id=$1 FOR UPDATE',target) INTO current_revision USING p_id;
 IF current_revision IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'CONTENT_CHANGED' USING ERRCODE='40001';END IF;
 RETURN target;
END $$;
-- SECURITY INVOKER on purpose: the accepted row policies, column grants and editorial triggers decide every write.
CREATE FUNCTION public.save_content_record(p_kind text,p_id uuid,p_expected timestamptz,p_values jsonb,p_status public.publication_status) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE target text;names text;assignments text;written integer;
BEGIN
 target:=public.op_open_content_write(p_kind,p_id,p_expected);
 IF p_status IS NULL OR jsonb_typeof(p_values) IS DISTINCT FROM 'object' OR p_values ?| ARRAY['id','publication_status','published_at'] THEN RAISE EXCEPTION 'CONTENT_VALUES_INVALID' USING ERRCODE='23514';END IF;
 SELECT coalesce(string_agg(format(',%I',k),'' ORDER BY k),''),coalesce(string_agg(format(',%1$I=v.%1$I',k),'' ORDER BY k),'') INTO names,assignments FROM jsonb_object_keys(p_values) k;
 IF p_expected IS NULL THEN
  EXECUTE format('INSERT INTO public.%1$I(id,publication_status,published_at%2$s) SELECT $1,$2,CASE WHEN $2=''published'' THEN now() END%2$s FROM jsonb_populate_record(NULL::public.%1$I,$3)',target,names) USING p_id,p_status,p_values;
 ELSE
  EXECUTE format('UPDATE public.%1$I r SET publication_status=$2,published_at=CASE $2 WHEN ''published'' THEN coalesce(r.published_at,now()) WHEN ''archived'' THEN r.published_at END%2$s FROM jsonb_populate_record(NULL::public.%1$I,$3) v WHERE r.id=$1',target,assignments) USING p_id,p_status,p_values;
 END IF;
 GET DIAGNOSTICS written=ROW_COUNT;
 -- Row security filters a refused update to zero rows. Report it; never let it look saved.
 IF written<>1 THEN RAISE EXCEPTION 'CONTENT_NOT_SAVED' USING ERRCODE='42501';END IF;
END $$;
-- Applies to every writer, including direct API writes. online_url is public once the event is published.
CREATE FUNCTION public.enforce_event_rules() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE linked public.forms;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.online_url,NEW.registration_mode,NEW.registration_form_id,NEW.publication_status) IS NOT DISTINCT FROM (OLD.online_url,OLD.registration_mode,OLD.registration_form_id,OLD.publication_status) THEN RETURN NEW;END IF;
 IF NEW.online_url IS NOT NULL AND NEW.online_url !~ '^https://' THEN RAISE EXCEPTION 'EVENT_LINK_INVALID' USING ERRCODE='23514';END IF;
 IF NEW.registration_mode='internal_form' AND NEW.publication_status IN ('approved','published') AND NEW.registration_form_id IS NOT NULL THEN
  SELECT * INTO linked FROM public.forms WHERE id=NEW.registration_form_id FOR SHARE;
  IF linked.id IS NOT NULL AND (linked.form_purpose<>'event_registration' OR linked.published_version IS NULL OR linked.status NOT IN ('published','closed')) THEN RAISE EXCEPTION 'EVENT_FORM_INVALID' USING ERRCODE='23514';END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_event_rules BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.enforce_event_rules();

-- Forms -----------------------------------------------------------------------
-- Participant answers, submission counts and access-token hashes are never projected.
CREATE FUNCTION public.list_staff_forms() RETURNS TABLE(id uuid,slug text,title text,description text,form_purpose text,status text,visibility_mode text,draft_schema_json jsonb,draft_revision integer,duplicate_policy text,max_submissions integer,response_opens_at timestamptz,response_closes_at timestamptz,retention_days integer,published_version integer,version_published_at timestamptz,published_schema_json jsonb,privacy_notice_text text,updated_at timestamptz,can_edit boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean:=public.has_admin_permission('forms.manage');
BEGIN
 IF public.current_active_role() IS NULL THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT f.id,f.slug,f.title,f.description,f.form_purpose,f.status,f.visibility_mode,f.draft_schema_json,f.draft_revision,f.duplicate_policy,f.max_submissions,f.response_opens_at,f.response_closes_at,f.retention_days,f.published_version,v.published_at,v.schema_json,v.privacy_notice_text,f.updated_at,manager
  FROM public.forms f LEFT JOIN public.form_versions v ON v.form_id=f.id AND v.version=f.published_version
  WHERE public.can_access_scoped_resource('form',f.id,f.created_by) ORDER BY f.updated_at DESC,f.id;
END $$;
CREATE FUNCTION public.op_open_form_write(p_id uuid,p_revision integer,p_publisher boolean) RETURNS public.forms LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.forms;
BEGIN
 IF NOT public.has_admin_permission('forms.manage') THEN RAISE EXCEPTION 'Form permission required' USING ERRCODE='42501';END IF;
 IF p_publisher AND NOT public.has_admin_permission('content.publish') THEN RAISE EXCEPTION 'Publication MFA permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 -- Same lock order as the accepted form and attendance triggers.
 PERFORM pg_catalog.pg_advisory_xact_lock(512006);
 SELECT * INTO f FROM public.forms WHERE id=p_id FOR UPDATE;
 IF f.id IS NULL OR NOT public.can_access_scoped_resource('form',f.id,f.created_by) THEN RAISE EXCEPTION 'Form is not available' USING ERRCODE='42501';END IF;
 IF f.draft_revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'FORM_CHANGED' USING ERRCODE='40001';END IF;
 RETURN f;
END $$;
CREATE FUNCTION public.save_form_draft(p_id uuid,p_revision integer,p_title text,p_slug text,p_purpose text,p_description text,p_schema jsonb,p_visibility text,p_duplicate_policy text,p_max_submissions integer,p_opens_at timestamptz,p_closes_at timestamptz,p_retention_days integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.forms;title_text text:=btrim(coalesce(p_title,''));description_text text:=nullif(btrim(coalesce(p_description,'')),'');who uuid:=public.security_user_id();
BEGIN
 IF NOT public.has_admin_permission('forms.manage') THEN RAISE EXCEPTION 'Form permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 IF p_id IS NULL OR char_length(coalesce(description_text,''))>1000 THEN RAISE EXCEPTION 'FORM_VALUES_INVALID' USING ERRCODE='23514';END IF;
 IF NOT coalesce(public.validate_form_schema_json(p_schema),false) THEN RAISE EXCEPTION 'FORM_SCHEMA_INVALID' USING ERRCODE='23514';END IF;
 IF p_opens_at IS NOT NULL AND p_closes_at IS NOT NULL AND p_closes_at<=p_opens_at THEN RAISE EXCEPTION 'FORM_WINDOW_INVALID' USING ERRCODE='23514';END IF;
 IF p_revision IS NULL THEN
  INSERT INTO public.forms(id,slug,title,description,form_purpose,draft_schema_json,visibility_mode,duplicate_policy,max_submissions,response_opens_at,response_closes_at,retention_days,created_by,updated_by)
  VALUES(p_id,p_slug,title_text,description_text,p_purpose,p_schema,p_visibility,p_duplicate_policy,p_max_submissions,p_opens_at,p_closes_at,p_retention_days,who,who);
  PERFORM public.append_security_audit('form.draft_created','form',p_id::text);
  RETURN 1;
 END IF;
 f:=public.op_open_form_write(p_id,p_revision,false);
 IF f.status='archived' THEN RAISE EXCEPTION 'FORM_ARCHIVED' USING ERRCODE='23514';END IF;
 IF f.published_version IS NOT NULL THEN
  -- A shared address and the reason answers were collected cannot change after first publication.
  IF (p_slug,p_purpose) IS DISTINCT FROM (f.slug,f.form_purpose) THEN RAISE EXCEPTION 'FORM_ADDRESS_LOCKED' USING ERRCODE='23514';END IF;
  -- These settings apply to the live form at once. Questions stay in the draft until a version is published.
  IF (title_text,description_text,p_visibility,p_duplicate_policy,p_max_submissions,p_opens_at,p_closes_at,p_retention_days) IS DISTINCT FROM (f.title,f.description,f.visibility_mode,f.duplicate_policy,f.max_submissions,f.response_opens_at,f.response_closes_at,f.retention_days)
   AND NOT public.has_admin_permission('content.publish') THEN RAISE EXCEPTION 'FORM_LIVE_SETTINGS_RESTRICTED' USING ERRCODE='42501';END IF;
 END IF;
 UPDATE public.forms SET slug=p_slug,title=title_text,description=description_text,form_purpose=p_purpose,draft_schema_json=p_schema,visibility_mode=p_visibility,duplicate_policy=p_duplicate_policy,max_submissions=p_max_submissions,
  response_opens_at=p_opens_at,response_closes_at=p_closes_at,retention_days=p_retention_days,draft_revision=f.draft_revision+1,updated_by=who,updated_at=now() WHERE id=f.id;
 PERFORM public.append_security_audit('form.draft_saved','form',f.id::text);
 RETURN f.draft_revision+1;
END $$;
CREATE FUNCTION public.publish_form_version(p_id uuid,p_revision integer,p_privacy_notice text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.forms;notice text:=btrim(coalesce(p_privacy_notice,''));latest public.form_versions;next_version integer;
BEGIN
 f:=public.op_open_form_write(p_id,p_revision,true);
 IF f.status='archived' THEN RAISE EXCEPTION 'FORM_ARCHIVED' USING ERRCODE='23514';END IF;
 IF char_length(notice) NOT BETWEEN 20 AND 1000 THEN RAISE EXCEPTION 'FORM_NOTICE_INVALID' USING ERRCODE='23514';END IF;
 IF f.response_closes_at<=now() THEN RAISE EXCEPTION 'FORM_WINDOW_ENDED' USING ERRCODE='23514';END IF;
 SELECT * INTO latest FROM public.form_versions WHERE form_id=f.id AND version=f.published_version;
 IF latest.version IS NOT NULL AND latest.schema_json-'version'=f.draft_schema_json-'version' AND latest.privacy_notice_text=notice THEN RAISE EXCEPTION 'FORM_UNCHANGED' USING ERRCODE='23514';END IF;
 SELECT coalesce(max(version),0)+1 INTO next_version FROM public.form_versions WHERE form_id=f.id;
 INSERT INTO public.form_versions(form_id,version,schema_json,privacy_notice_text,published_by) VALUES(f.id,next_version,jsonb_set(f.draft_schema_json,'{version}',to_jsonb(next_version)),notice,public.security_user_id());
 UPDATE public.forms SET status='published',published_version=next_version,published_at=now(),archived_at=NULL,draft_revision=f.draft_revision+1,updated_by=public.security_user_id(),updated_at=now() WHERE id=f.id;
 PERFORM public.append_security_audit('form.version_published','form',f.id::text);
 RETURN next_version;
END $$;
CREATE FUNCTION public.set_form_status(p_id uuid,p_revision integer,p_action text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.forms;target text;
BEGIN
 f:=public.op_open_form_write(p_id,p_revision,true);
 target:=CASE WHEN p_action='close' AND f.status='published' THEN 'closed' WHEN p_action='reopen' AND f.status='closed' THEN 'published'
  WHEN p_action='archive' AND f.status<>'archived' THEN 'archived' WHEN p_action='restore' AND f.status='archived' THEN CASE WHEN f.published_version IS NULL THEN 'draft' ELSE 'closed' END END;
 IF target IS NULL THEN RAISE EXCEPTION 'FORM_ACTION_INVALID' USING ERRCODE='23514';END IF;
 IF p_action='reopen' AND f.response_closes_at<=now() THEN RAISE EXCEPTION 'FORM_WINDOW_ENDED' USING ERRCODE='23514';END IF;
 IF p_action='archive' AND EXISTS(SELECT 1 FROM public.events e WHERE e.registration_form_id=f.id AND e.registration_mode='internal_form' AND e.publication_status IN ('approved','published')) THEN RAISE EXCEPTION 'FORM_IN_USE' USING ERRCODE='23514';END IF;
 UPDATE public.forms SET status=target,archived_at=CASE WHEN target='archived' THEN now() END,draft_revision=f.draft_revision+1,updated_by=public.security_user_id(),updated_at=now() WHERE id=f.id;
 PERFORM public.append_security_audit(CASE p_action WHEN 'close' THEN 'form.closed' WHEN 'reopen' THEN 'form.reopened' WHEN 'archive' THEN 'form.archived' ELSE 'form.restored' END,'form',f.id::text);
END $$;

DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('list_content_editor_state','op_open_content_write','save_content_record','enforce_event_rules','list_staff_forms','op_open_form_write','save_form_draft','publish_form_version','set_form_status') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',f);
 END LOOP;
END $$;
-- op_open_content_write is called by the invoker-rights save, so staff need it. It rechecks permission and scope and changes nothing.
GRANT EXECUTE ON FUNCTION public.list_content_editor_state(text[]),public.op_open_content_write(text,uuid,timestamptz),public.save_content_record(text,uuid,timestamptz,jsonb,public.publication_status),public.list_staff_forms(),public.save_form_draft(uuid,integer,text,text,text,text,jsonb,text,text,integer,timestamptz,timestamptz,integer),public.publish_form_version(uuid,integer,text),public.set_form_status(uuid,integer,text) TO authenticated;
COMMIT;

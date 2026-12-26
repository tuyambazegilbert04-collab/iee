-- Batch 01 live staff operations. Additive functions only: no table, column, policy or accepted function changes.
-- Every staff function rechecks role and aal2 in the database. Nothing here is executable by anon.
BEGIN;
SET LOCAL lock_timeout='5s';

-- Invitations -----------------------------------------------------------------
CREATE FUNCTION public.list_admin_invitations() RETURNS TABLE(id uuid,email text,invitee_name text,assigned_role public.admin_role,created_at timestamptz,expires_at timestamptz,accepted_at timestamptz,revoked_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 -- token_hash is never projected. Open invitations sort first so a response row cap cannot hide them.
 RETURN QUERY SELECT i.id,i.email,i.invitee_name,i.assigned_role,i.created_at,i.expires_at,i.accepted_at,i.revoked_at FROM public.admin_invitations i
  ORDER BY (i.accepted_at IS NULL AND i.revoked_at IS NULL) DESC,i.created_at DESC,i.id;
END $$;
CREATE FUNCTION public.revoke_admin_invitation(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE invitation public.admin_invitations;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501';END IF;
 SELECT * INTO invitation FROM public.admin_invitations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown invitation' USING ERRCODE='23503';END IF;
 IF invitation.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'INVITATION_ALREADY_ACCEPTED' USING ERRCODE='23514';END IF;
 IF invitation.revoked_at IS NOT NULL THEN RETURN;END IF;
 UPDATE public.admin_invitations SET revoked_at=now() WHERE id=p_id;
 PERFORM public.append_security_audit('staff.invitation_revoked','admin_invitation',p_id::text);
END $$;
-- Existing Auth identity for an invited address. The acceptance server needs it before it may set any password.
CREATE FUNCTION public.op_invitation_identity(p_invite_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE target text;account uuid;
BEGIN
 PERFORM public.op_require_server();
 SELECT i.email INTO target FROM public.admin_invitations i WHERE i.id=p_invite_id;
 IF target IS NULL THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501';END IF;
 SELECT u.id INTO account FROM auth.users u WHERE lower(btrim(u.email))=target ORDER BY u.created_at LIMIT 1;
 RETURN jsonb_build_object('user_id',account,'is_staff',EXISTS(SELECT 1 FROM public.user_role_assignments r WHERE r.user_id=account));
END $$;
-- Template versions need an accountable approver, so the reviewed wording is installed by the database owner
-- against a named, active Admin after bootstrap. No API role can run this. It never replaces an existing template.
CREATE FUNCTION public.install_staff_invitation_template(p_approver uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE template uuid;version_id uuid;
BEGIN
 IF NOT public.is_trusted_database_actor() OR coalesce(nullif(current_setting('role',true),'none'),session_user)='service_role' THEN RAISE EXCEPTION 'Offline database owner only' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id=p_approver AND p.is_active AND r.role='ADMIN') THEN RAISE EXCEPTION 'Active Admin approver required' USING ERRCODE='42501';END IF;
 IF EXISTS(SELECT 1 FROM public.email_templates WHERE slug='staff-invitation') THEN RAISE EXCEPTION 'Template already installed' USING ERRCODE='23505';END IF;
 INSERT INTO public.email_templates(slug,name,category,editor_mode,draft_subject,created_by,updated_by)
 VALUES('staff-invitation','Staff invitation','auth_security','custom_html','Your staff invitation',p_approver,p_approver) RETURNING id INTO template;
 INSERT INTO public.email_template_versions(template_id,version,subject_template,compiled_sanitized_html,plain_text_template,variables_schema,approved_by)
 VALUES(template,1,'Your staff invitation: {{branch_name}}',
  '<!doctype html><html lang="en"><body style="margin:0;padding:24px;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a"><h1 style="font-size:20px">{{branch_name}}</h1><p>Hello {{invitee_name}},</p><p>You have been invited to join the branch administration as {{role}}.</p><p><a href="{{action_url}}" style="color:#00629b;font-weight:bold">Accept the invitation</a></p><p>The link works once, only for this email address, and expires on {{expires_on}} (UTC). You will choose a password and then set up an authenticator app.</p><p>If you did not expect this invitation, ignore this email. No account is created unless you accept.</p></body></html>',
  E'{{branch_name}}\n\nHello {{invitee_name}},\n\nYou have been invited to join the branch administration as {{role}}.\n\nAccept the invitation:\n{{action_url}}\n\nThe link works once, only for this email address, and expires on {{expires_on}} (UTC). You will choose a password and then set up an authenticator app.\n\nIf you did not expect this invitation, ignore this email. No account is created unless you accept.\n',
  '["branch_name","invitee_name","role","action_url","expires_on"]',p_approver) RETURNING id INTO version_id;
 UPDATE public.email_templates SET approved_version=1,status='approved' WHERE id=template;
 PERFORM public.append_security_audit('communications.template_installed','email_template',template::text);
 RETURN version_id;
END $$;
CREATE FUNCTION public.op_staff_invitation_template() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_server();
 RETURN(SELECT jsonb_build_object('version_id',v.id,'subject',v.subject_template,'html',v.compiled_sanitized_html,'text',v.plain_text_template)
  FROM public.email_templates t JOIN public.email_template_versions v ON v.template_id=t.id AND v.version=t.approved_version
  WHERE t.slug='staff-invitation' AND t.status='approved' AND t.category='auth_security');
END $$;

-- Officers --------------------------------------------------------------------
CREATE FUNCTION public.remove_staff_resource(p_assignment uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE removed public.staff_resource_assignments;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501';END IF;
 DELETE FROM public.staff_resource_assignments WHERE id=p_assignment RETURNING * INTO removed;
 IF removed.id IS NULL THEN RAISE EXCEPTION 'Unknown scope assignment' USING ERRCODE='23503';END IF;
 PERFORM public.append_security_audit('staff.scope_removed',removed.resource_type,removed.resource_id::text||' from '||removed.user_id::text);
END $$;
-- Whether each officer holds a verified factor. Factor ids, types, names and secrets are never returned.
CREATE FUNCTION public.list_staff_mfa_status() RETURNS TABLE(user_id uuid,enrolled boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT p.id,EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=p.id AND f.status::text='verified') FROM public.user_profiles p;
END $$;

-- Participants ----------------------------------------------------------------
-- Keyset pages. The raw address stays in the database; records awaiting erasure are withheld.
CREATE FUNCTION public.list_participants(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 500) RETURNS TABLE(id uuid,full_name text,masked_email text,campus_or_college text,consent text,topics jsonb,suppression text,consent_recorded_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('contact.view_pii') THEN RAISE EXCEPTION 'PII MFA permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE='23514';END IF;
 IF p_after IS NULL THEN PERFORM public.append_security_audit('pii.participants_viewed','communication_contacts',NULL);END IF;
 RETURN QUERY SELECT c.id,c.full_name,left(c.email,1)||'•••@'||split_part(c.email,'@',2),c.campus_or_college,c.marketing_consent_status,c.topic_preferences,s.reason::text,c.consent_recorded_at
  FROM public.communication_contacts c LEFT JOIN public.email_suppressions s ON s.email=c.email
  WHERE (p_after IS NULL OR c.id>p_after) AND NOT public.recovery_target_quarantined('public.communication_contacts',c.id::text)
  ORDER BY c.id LIMIT p_limit;
END $$;
CREATE FUNCTION public.op_csv_cell(p_value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 -- Neutralize spreadsheet formulas, including after leading whitespace, then quote.
 SELECT '"'||replace(CASE WHEN p_value ~ '^[[:space:]]*[=+@-]' OR p_value ~ '^[\t\r\n]' THEN ''''||p_value ELSE coalesce(p_value,'') END,'"','""')||'"'
$$;
CREATE FUNCTION public.export_opted_in_participants() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE body text;total integer;
BEGIN
 IF NOT(public.has_admin_permission('exports.csv') AND public.has_admin_permission('contact.view_pii')) THEN RAISE EXCEPTION 'Export MFA permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 SELECT count(*),string_agg(concat_ws(',',public.op_csv_cell(c.full_name),public.op_csv_cell(c.email),public.op_csv_cell(c.campus_or_college),
   public.op_csv_cell((SELECT string_agg(t.key,'; ' ORDER BY t.key) FROM jsonb_each(c.topic_preferences) t WHERE t.value='true'::jsonb)),
   public.op_csv_cell(to_char(c.consent_recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'))),E'\r\n' ORDER BY c.full_name,c.id)
  INTO total,body FROM public.communication_contacts c
  WHERE c.marketing_consent_status='opted_in' AND NOT EXISTS(SELECT 1 FROM public.email_suppressions s WHERE s.email=c.email)
   AND NOT public.recovery_target_quarantined('public.communication_contacts',c.id::text);
 PERFORM public.append_security_audit('exports.participants_csv','communication_contacts','opted_in rows='||total);
 RETURN jsonb_build_object('count',total,'csv',E'"Full name","Email","Campus or college","Topics","Consent recorded (UTC)"\r\n'||coalesce(body||E'\r\n',''));
END $$;

-- Settings --------------------------------------------------------------------
-- Revision is the sum of the group's row revisions (0 = nothing stored). It rises on every write, so an
-- out-of-date form cannot overwrite a newer one.
CREATE FUNCTION public.op_settings_revision(p_keys text[]) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(sum(s.current_revision),0)::integer FROM public.site_settings s WHERE s.key=ANY(p_keys)
$$;
CREATE FUNCTION public.get_admin_settings() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE identity jsonb;contact jsonb;
BEGIN
 IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'Settings MFA permission required' USING ERRCODE='42501';END IF;
 SELECT value_json INTO identity FROM public.site_settings WHERE key='branch_identity';
 SELECT value_json INTO contact FROM public.site_settings WHERE key='verified_contact_info';
 RETURN jsonb_build_object(
  'identity',jsonb_build_object('display_name',identity->'display_name','short_name',identity->'short_name','email',contact->'email','revision',public.op_settings_revision(ARRAY['branch_identity','verified_contact_info'])),
  'policy',jsonb_build_object('previous_versions',public.op_setting_int('media_retained_previous_versions',1,1,20),'abandoned_hours',public.op_setting_int('media_abandoned_hours',168,24,8760),'orphan_cleanup',public.op_setting_int('media_auto_orphan_cleanup',1,0,1)=1,
   'revision',public.op_settings_revision(ARRAY['media_retained_previous_versions','media_abandoned_hours','media_auto_orphan_cleanup'])));
END $$;
CREATE FUNCTION public.op_open_settings_write(p_keys text[],p_revision integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'Settings MFA permission required' USING ERRCODE='42501';END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(512016);
 PERFORM 1 FROM public.site_settings s WHERE s.key=ANY(p_keys) ORDER BY s.key FOR UPDATE;
 IF p_revision IS DISTINCT FROM public.op_settings_revision(p_keys) THEN RAISE EXCEPTION 'SETTINGS_CHANGED' USING ERRCODE='40001';END IF;
END $$;
-- Merges into the stored document, so fields this screen does not edit are preserved.
CREATE FUNCTION public.save_identity_settings(p_display_name text,p_short_name text,p_email text,p_revision integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE display text:=btrim(coalesce(p_display_name,''));short text:=btrim(coalesce(p_short_name,''));address text:=lower(btrim(coalesce(p_email,'')));
BEGIN
 PERFORM public.op_open_settings_write(ARRAY['branch_identity','verified_contact_info'],p_revision);
 IF char_length(display) NOT BETWEEN 3 AND 160 OR char_length(short) NOT BETWEEN 3 AND 160 OR char_length(address) NOT BETWEEN 5 AND 254 OR address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'INVALID_IDENTITY_SETTINGS' USING ERRCODE='23514';END IF;
 INSERT INTO public.site_settings AS s(key,category,value_json,is_public,publication_status,published_at,updated_by)
 VALUES('branch_identity','identity',jsonb_build_object('display_name',display,'short_name',short,'working_identity',true),true,'published',now(),public.security_user_id())
 ON CONFLICT(key) DO UPDATE SET value_json=s.value_json||jsonb_build_object('display_name',display,'short_name',short),is_public=true,publication_status='published',published_at=now(),updated_by=excluded.updated_by;
 INSERT INTO public.site_settings AS s(key,category,value_json,is_public,publication_status,published_at,updated_by)
 VALUES('verified_contact_info','contact',jsonb_build_object('email',address),true,'published',now(),public.security_user_id())
 ON CONFLICT(key) DO UPDATE SET value_json=s.value_json||jsonb_build_object('email',address),is_public=true,publication_status='published',published_at=now(),updated_by=excluded.updated_by;
 PERFORM public.append_security_audit('settings.identity_saved','site_settings','branch_identity');
END $$;
CREATE FUNCTION public.save_media_policy(p_previous_versions integer,p_abandoned_hours integer,p_orphan_cleanup boolean,p_revision integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_open_settings_write(ARRAY['media_retained_previous_versions','media_abandoned_hours','media_auto_orphan_cleanup'],p_revision);
 IF p_previous_versions IS NULL OR p_previous_versions NOT BETWEEN 1 AND 20 OR p_abandoned_hours IS NULL OR p_abandoned_hours NOT BETWEEN 24 AND 720 OR p_orphan_cleanup IS NULL THEN RAISE EXCEPTION 'INVALID_MEDIA_POLICY' USING ERRCODE='23514';END IF;
 INSERT INTO public.site_settings(key,category,value_json,is_public,updated_by)
 SELECT v.key,'retention',v.value,false,public.security_user_id() FROM (VALUES('media_retained_previous_versions',to_jsonb(p_previous_versions)),('media_abandoned_hours',to_jsonb(p_abandoned_hours)),('media_auto_orphan_cleanup',to_jsonb(p_orphan_cleanup::integer))) v(key,value)
 ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_by=excluded.updated_by;
 PERFORM public.append_security_audit('settings.media_policy_saved','site_settings','media_policy');
END $$;

-- Recovery status -------------------------------------------------------------
-- Counts and times only. Target manifests, reasons, receipts and signatures stay in the recovery boundary.
CREATE FUNCTION public.get_erasure_journal_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'SYSTEM_MFA_PERMISSION_REQUIRED' USING ERRCODE='42501';END IF;
 RETURN(SELECT jsonb_build_object('isolated',public.recovery_isolated(),'prepared',count(*) FILTER(WHERE l.state='prepared'),'journaled',count(*) FILTER(WHERE l.state='journaled'),'applied',count(*) FILTER(WHERE l.state='applied'),
  'oldest_open_at',min(l.prepared_at) FILTER(WHERE l.state<>'applied'),'last_applied_at',max(l.applied_at)) FROM public.pii_erasure_ledger l);
END $$;

DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('list_admin_invitations','revoke_admin_invitation','op_invitation_identity','install_staff_invitation_template','op_staff_invitation_template','remove_staff_resource','list_staff_mfa_status','list_participants','op_csv_cell','export_opted_in_participants','op_settings_revision','get_admin_settings','op_open_settings_write','save_identity_settings','save_media_policy','get_erasure_journal_status') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',f);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.list_admin_invitations(),public.revoke_admin_invitation(uuid),public.remove_staff_resource(uuid),public.list_staff_mfa_status(),public.list_participants(uuid,integer),public.export_opted_in_participants(),public.get_admin_settings(),public.save_identity_settings(text,text,text,integer),public.save_media_policy(integer,integer,boolean,integer),public.get_erasure_journal_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.op_invitation_identity(uuid),public.op_staff_invitation_template() TO service_role;
COMMIT;

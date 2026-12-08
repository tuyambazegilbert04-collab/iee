-- Approved Phase 5.2C identity/security tables only. No seed or mail delivery.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.user_role_assignments (
 user_id uuid PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
 role public.admin_role NOT NULL, assigned_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 assigned_reason text, assigned_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_resource_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
 resource_type text NOT NULL CHECK(resource_type IN ('event','event_session','form')),resource_id uuid NOT NULL,
 assigned_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,resource_type,resource_id)
);
CREATE TABLE public.admin_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text NOT NULL CHECK(email=lower(btrim(email)) AND char_length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 invitee_name text,assigned_role public.admin_role NOT NULL,token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 invited_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
 expires_at timestamptz NOT NULL DEFAULT(now()+interval '7 days'),claiming_started_at timestamptz,
 accepted_at timestamptz,accepted_user_id uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 revoked_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_invitations_pending_email_idx ON public.admin_invitations(email) WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE TABLE public.audit_activity_logs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_user_id uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 actor_role public.admin_role,actor_display_name text NOT NULL,action text NOT NULL,target_type text NOT NULL,target_id text,
 target_label text,summary text NOT NULL,metadata_json jsonb NOT NULL DEFAULT '{}',ip_hash text,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_assignments_target_idx ON public.staff_resource_assignments(resource_type,resource_id);
CREATE INDEX audit_created_idx ON public.audit_activity_logs(created_at,id);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['user_role_assignments','staff_resource_assignments','admin_invitations','audit_activity_logs'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role,projection_owner',t);
 END LOOP;
END $$;
REVOKE ALL ON SEQUENCE public.audit_activity_logs_id_seq FROM PUBLIC,anon,authenticated,service_role,projection_owner;

CREATE FUNCTION public.security_user_id() RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
-- PostgREST sets this only after JWT verification; SQL claim fixtures are not Auth proof.
BEGIN RETURN nullif(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub','')::uuid;
EXCEPTION WHEN invalid_text_representation THEN RETURN NULL; END $$;
CREATE FUNCTION public.current_active_role() RETURNS public.admin_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT r.role FROM public.user_role_assignments r JOIN public.user_profiles p ON p.id=r.user_id
 WHERE r.user_id=public.security_user_id() AND p.is_active
$$;
CREATE FUNCTION public.is_mfa_aal2() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN RETURN coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal'='aal2',false);
EXCEPTION WHEN invalid_text_representation THEN RETURN false; END $$;
CREATE FUNCTION public.has_admin_permission(p_perm text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce((CASE p_perm
  WHEN 'content.edit' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR')
  WHEN 'content.publish' THEN public.current_active_role() IN ('ADMIN','APPROVER')
  WHEN 'leadership.manage' THEN public.current_active_role()='ADMIN'
  WHEN 'media.upload' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR')
  WHEN 'media.purge' THEN public.current_active_role()='ADMIN'
  WHEN 'events.manage' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR','COORDINATOR')
  WHEN 'attendance.checkin' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR','COORDINATOR')
  WHEN 'attendance.override' THEN public.current_active_role() IN ('ADMIN','APPROVER')
  WHEN 'forms.manage' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR','COORDINATOR')
  WHEN 'contact.view_pii' THEN public.current_active_role() IN ('ADMIN','APPROVER')
  WHEN 'exports.csv' THEN public.current_active_role() IN ('ADMIN','APPROVER')
  WHEN 'communications.draft' THEN public.current_active_role() IN ('ADMIN','APPROVER','EDITOR')
  WHEN 'communications.approve_send' THEN public.current_active_role() IN ('ADMIN','APPROVER')
  WHEN 'team.manage' THEN public.current_active_role()='ADMIN'
  WHEN 'system.manage' THEN public.current_active_role()='ADMIN'
  ELSE false END) AND
  (p_perm NOT IN ('content.publish','leadership.manage','media.purge','attendance.override','contact.view_pii','exports.csv','communications.approve_send','team.manage','system.manage') OR public.is_mfa_aal2()),false)
$$;
CREATE FUNCTION public.can_access_scoped_resource(p_resource_type text,p_resource_id uuid,p_creator_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(public.current_active_role() IN ('ADMIN','APPROVER','VIEWER') OR
  (public.current_active_role() IN ('EDITOR','COORDINATOR') AND (p_creator_id=public.security_user_id() OR EXISTS(
   SELECT 1 FROM public.staff_resource_assignments a WHERE a.user_id=public.security_user_id()
    AND a.resource_type=p_resource_type AND a.resource_id=p_resource_id))),false)
$$;
-- Actual database role, never the client's JWT/user_metadata role string.
CREATE FUNCTION public.is_trusted_database_actor() RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(nullif(current_setting('role',true),'none'),session_user) IN ('postgres','supabase_admin','service_role')
$$;
CREATE FUNCTION public.append_security_audit(p_action text,p_type text,p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE who uuid:=public.security_user_id(); label text;
BEGIN
 SELECT full_name INTO label FROM public.user_profiles WHERE id=who;
 INSERT INTO public.audit_activity_logs(actor_user_id,actor_role,actor_display_name,action,target_type,target_id,summary)
 VALUES(who,public.current_active_role(),coalesce(label,'Trusted database operation'),p_action,p_type,p_id,p_action);
END $$;
CREATE FUNCTION public.protect_audit_log() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.actor_user_id IS NULL AND
  (to_jsonb(NEW)-'actor_user_id')=(to_jsonb(OLD)-'actor_user_id') AND NOT EXISTS(SELECT 1 FROM public.user_profiles WHERE id=OLD.actor_user_id) THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'Audit is append only' USING ERRCODE='42501';
END $$;
CREATE TRIGGER protect_audit_log BEFORE UPDATE OR DELETE ON public.audit_activity_logs FOR EACH ROW EXECUTE FUNCTION public.protect_audit_log();

-- Before statement: serialize privilege mutations before tuple locks. Explicit
-- privileged writer transactions must take this gate before pre-locking rows too.
CREATE FUNCTION public.staff_identity_write_gate() RETURNS trigger LANGUAGE plpgsql VOLATILE SET search_path='' AS $$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN
  RAISE EXCEPTION 'Staff identity writes require READ COMMITTED retry' USING ERRCODE='40001'; END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER staff_profile_gate BEFORE INSERT OR UPDATE OR DELETE ON public.user_profiles FOR EACH STATEMENT EXECUTE FUNCTION public.staff_identity_write_gate();
CREATE TRIGGER staff_roles_gate BEFORE INSERT OR UPDATE OR DELETE ON public.user_role_assignments FOR EACH STATEMENT EXECUTE FUNCTION public.staff_identity_write_gate();
CREATE FUNCTION public.enforce_last_active_admin_guard() RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE target uuid; removing boolean:=false;
BEGIN
 IF TG_TABLE_NAME='user_role_assignments' THEN
  target:=OLD.user_id;
  IF public.security_user_id()=target THEN RAISE EXCEPTION 'Self role changes prohibited' USING ERRCODE='42501'; END IF;
  removing:=OLD.role='ADMIN' AND (TG_OP='DELETE' OR NEW.role<>'ADMIN');
 ELSE
  target:=OLD.id;
  removing:=OLD.is_active AND (TG_OP='DELETE' OR NOT NEW.is_active);
 END IF;
 IF removing AND EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id=target AND p.is_active AND r.role='ADMIN')
  AND NOT EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id<>target AND p.is_active AND r.role='ADMIN') THEN
  RAISE EXCEPTION 'LAST_ACTIVE_ADMIN_PROTECTED' USING ERRCODE='23514'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER last_admin_profile BEFORE UPDATE OR DELETE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_last_active_admin_guard();
CREATE TRIGGER last_admin_role BEFORE UPDATE OR DELETE ON public.user_role_assignments FOR EACH ROW EXECUTE FUNCTION public.enforce_last_active_admin_guard();
CREATE FUNCTION public.validate_staff_assignment() RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.resource_type,NEW.resource_id,NEW.user_id) IS DISTINCT FROM (OLD.resource_type,OLD.resource_id,OLD.user_id) THEN RAISE EXCEPTION 'Immutable scoped assignment' USING ERRCODE='23514'; END IF;
 CASE NEW.resource_type
 WHEN 'event' THEN PERFORM 1 FROM public.events WHERE id=NEW.resource_id FOR KEY SHARE;
 WHEN 'event_session' THEN PERFORM 1 FROM public.event_sessions WHERE id=NEW.resource_id FOR KEY SHARE;
 WHEN 'form' THEN PERFORM 1 FROM public.forms WHERE id=NEW.resource_id FOR KEY SHARE;
 ELSE RAISE EXCEPTION 'Unknown resource' USING ERRCODE='23503'; END CASE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing scoped resource' USING ERRCODE='23503'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_staff_assignment BEFORE INSERT OR UPDATE ON public.staff_resource_assignments FOR EACH ROW EXECUTE FUNCTION public.validate_staff_assignment();
CREATE FUNCTION public.cleanup_staff_assignments() RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN DELETE FROM public.staff_resource_assignments WHERE resource_type=TG_ARGV[0] AND resource_id=OLD.id; RETURN OLD; END $$;
CREATE TRIGGER cleanup_staff_assignments AFTER DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.cleanup_staff_assignments('event');
CREATE TRIGGER cleanup_staff_assignments AFTER DELETE ON public.event_sessions FOR EACH ROW EXECUTE FUNCTION public.cleanup_staff_assignments('event_session');
CREATE TRIGGER cleanup_staff_assignments AFTER DELETE ON public.forms FOR EACH ROW EXECUTE FUNCTION public.cleanup_staff_assignments('form');

CREATE FUNCTION public.set_staff_role(p_user uuid,p_role public.admin_role,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501'; END IF;
 IF p_user=public.security_user_id() THEN RAISE EXCEPTION 'Self role changes prohibited' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 5 AND 300 THEN RAISE EXCEPTION 'Reason required' USING ERRCODE='23514'; END IF;
 INSERT INTO public.user_role_assignments(user_id,role,assigned_by,assigned_reason) VALUES(p_user,p_role,public.security_user_id(),p_reason)
 ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,assigned_by=excluded.assigned_by,assigned_reason=excluded.assigned_reason,updated_at=now();
 PERFORM public.append_security_audit('staff.role_changed','user_profile',p_user::text);
END $$;
CREATE FUNCTION public.set_staff_active(p_user uuid,p_active boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') OR p_user=public.security_user_id() THEN RAISE EXCEPTION 'Team MFA permission required; self activation changes prohibited' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 UPDATE public.user_profiles SET is_active=p_active WHERE id=p_user;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown staff' USING ERRCODE='23503'; END IF;
 PERFORM public.append_security_audit('staff.active_changed','user_profile',p_user::text);
END $$;
CREATE FUNCTION public.assign_staff_resource(p_user uuid,p_type text,p_resource uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result uuid;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by) VALUES(p_user,p_type,p_resource,public.security_user_id())
 ON CONFLICT(user_id,resource_type,resource_id) DO UPDATE SET assigned_by=excluded.assigned_by RETURNING id INTO result;
 PERFORM public.append_security_audit('staff.scope_assigned',p_type,p_resource::text); RETURN result;
END $$;

CREATE FUNCTION public.create_admin_invitation(p_email text,p_role public.admin_role,p_name text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE token text; identifier uuid; canonical text:=lower(btrim(p_email));
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Team MFA permission required' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(hashtextextended(canonical,512007));
 UPDATE public.admin_invitations SET revoked_at=now() WHERE email=canonical AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at<=now();
 token:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO public.admin_invitations(email,assigned_role,invitee_name,token_hash,invited_by) VALUES(canonical,p_role,p_name,encode(extensions.digest(token,'sha256'),'hex'),public.security_user_id()) RETURNING id INTO identifier;
 PERFORM public.append_security_audit('staff.invitation_created','admin_invitation',identifier::text);
 RETURN jsonb_build_object('id',identifier,'token',token);
END $$;
CREATE FUNCTION public.claim_admin_invitation(p_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE invitation public.admin_invitations;
BEGIN
 IF NOT public.is_trusted_database_actor() OR p_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
 SELECT * INTO invitation FROM public.admin_invitations WHERE token_hash=encode(extensions.digest(p_token,'sha256'),'hex') FOR UPDATE;
 IF NOT FOUND OR invitation.accepted_at IS NOT NULL OR invitation.revoked_at IS NOT NULL OR invitation.expires_at<=now() THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id=invitation.invited_by AND p.is_active AND r.role='ADMIN') THEN RAISE EXCEPTION 'Inviter no longer authorized' USING ERRCODE='42501'; END IF;
 IF invitation.claiming_started_at IS NULL OR invitation.claiming_started_at<now()-interval '5 minutes' THEN UPDATE public.admin_invitations SET claiming_started_at=now() WHERE id=invitation.id; END IF;
 RETURN jsonb_build_object('id',invitation.id,'email',invitation.email,'assigned_role',invitation.assigned_role);
END $$;
CREATE FUNCTION public.finalize_admin_invitation(p_invite_id uuid,p_auth_user_id uuid,p_full_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE invitation public.admin_invitations; verified_email text;
BEGIN
 IF NOT public.is_trusted_database_actor() THEN RAISE EXCEPTION 'Trusted provisioner only' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 SELECT * INTO invitation FROM public.admin_invitations WHERE id=p_invite_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
 SELECT lower(btrim(email)) INTO verified_email FROM auth.users WHERE id=p_auth_user_id AND email_confirmed_at IS NOT NULL FOR UPDATE;
 IF verified_email IS DISTINCT FROM invitation.email THEN RAISE EXCEPTION 'Invitation email identity mismatch' USING ERRCODE='42501'; END IF;
 IF invitation.accepted_at IS NOT NULL THEN
  IF invitation.accepted_user_id=p_auth_user_id THEN RETURN p_auth_user_id; END IF;
  RAISE EXCEPTION 'Invitation replay' USING ERRCODE='42501'; END IF;
 IF invitation.revoked_at IS NOT NULL OR invitation.expires_at<=now() OR invitation.claiming_started_at IS NULL OR invitation.claiming_started_at<now()-interval '5 minutes' THEN RAISE EXCEPTION 'Invitation expired/revoked/unclaimed' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id=invitation.invited_by AND p.is_active AND r.role='ADMIN') THEN RAISE EXCEPTION 'Inviter no longer authorized' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_role_assignments WHERE user_id=p_auth_user_id) THEN RAISE EXCEPTION 'Existing staff requires explicit role management' USING ERRCODE='42501'; END IF;
 INSERT INTO public.user_profiles(id,email,full_name) VALUES(p_auth_user_id,verified_email,p_full_name)
 ON CONFLICT(id) DO UPDATE SET email=excluded.email,full_name=excluded.full_name,is_active=true;
 INSERT INTO public.user_role_assignments(user_id,role,assigned_by,assigned_reason) VALUES(p_auth_user_id,invitation.assigned_role,invitation.invited_by,'Verified invitation acceptance');
 UPDATE public.admin_invitations SET accepted_at=now(),accepted_user_id=p_auth_user_id WHERE id=p_invite_id;
 PERFORM public.append_security_audit('staff.invitation_accepted','admin_invitation',p_invite_id::text);
 RETURN p_auth_user_id;
END $$;

-- Owner-only initial bootstrap. No API role (including service_role) can invoke it.
CREATE FUNCTION public.bootstrap_initial_admin(p_user uuid,p_full_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE verified_email text;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(94112822);
 IF NOT public.is_trusted_database_actor() OR coalesce(nullif(current_setting('role',true),'none'),session_user)='service_role' THEN RAISE EXCEPTION 'Offline database owner bootstrap only' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_role_assignments WHERE role='ADMIN') THEN RAISE EXCEPTION 'Initial admin already exists' USING ERRCODE='23514'; END IF;
 SELECT lower(btrim(email)) INTO verified_email FROM auth.users WHERE id=p_user AND email_confirmed_at IS NOT NULL FOR UPDATE;
 IF verified_email IS NULL THEN RAISE EXCEPTION 'Verified Auth identity required' USING ERRCODE='42501'; END IF;
 INSERT INTO public.user_profiles(id,email,full_name) VALUES(p_user,verified_email,p_full_name)
 ON CONFLICT(id) DO UPDATE SET email=excluded.email,full_name=excluded.full_name,is_active=true;
 INSERT INTO public.user_role_assignments(user_id,role,assigned_reason) VALUES(p_user,'ADMIN','Offline initial bootstrap')
 ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,assigned_reason=excluded.assigned_reason;
 PERFORM public.append_security_audit('staff.initial_admin_bootstrap','user_profile',p_user::text);
 RETURN p_user;
END $$;

-- No direct privilege-table writes or audit inserts, even from service_role.
GRANT SELECT(user_id,role,assigned_by,assigned_reason,assigned_at,updated_at) ON public.user_role_assignments TO authenticated;
CREATE POLICY staff_role_read ON public.user_role_assignments FOR SELECT TO authenticated USING(user_id=public.security_user_id() OR public.has_admin_permission('team.manage'));
GRANT SELECT ON public.staff_resource_assignments TO authenticated;
CREATE POLICY staff_scope_read ON public.staff_resource_assignments FOR SELECT TO authenticated USING(user_id=public.security_user_id() OR public.has_admin_permission('team.manage'));
GRANT SELECT(id,email,full_name,campus_or_college,academic_department,ieee_member_number,avatar_media_id,is_active,onboarding_state,last_seen_at,created_at,updated_at) ON public.user_profiles TO authenticated;
GRANT UPDATE(full_name,campus_or_college,academic_department,avatar_media_id,onboarding_state) ON public.user_profiles TO authenticated;
CREATE POLICY staff_profile_read ON public.user_profiles FOR SELECT TO authenticated USING((id=public.security_user_id() AND public.current_active_role() IS NOT NULL) OR public.has_admin_permission('team.manage'));
CREATE POLICY staff_profile_update ON public.user_profiles FOR UPDATE TO authenticated USING(id=public.security_user_id() AND public.current_active_role() IS NOT NULL) WITH CHECK(id=public.security_user_id() AND public.current_active_role() IS NOT NULL);
GRANT SELECT ON public.audit_activity_logs TO authenticated;
CREATE POLICY audit_admin_read ON public.audit_activity_logs FOR SELECT TO authenticated USING(public.has_admin_permission('system.manage'));
-- Revoke every new function's default EXECUTE before specific grants.
DO $$ DECLARE f regprocedure; BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('security_user_id','current_active_role','is_mfa_aal2','has_admin_permission','can_access_scoped_resource','is_trusted_database_actor','append_security_audit','protect_audit_log','staff_identity_write_gate','enforce_last_active_admin_guard','validate_staff_assignment','cleanup_staff_assignments','set_staff_role','set_staff_active','assign_staff_resource','create_admin_invitation','claim_admin_invitation','finalize_admin_invitation','bootstrap_initial_admin') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner',f);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.security_user_id(),public.current_active_role(),public.is_mfa_aal2(),public.has_admin_permission(text),public.can_access_scoped_resource(text,uuid,uuid),public.set_staff_role(uuid,public.admin_role,text),public.set_staff_active(uuid,boolean),public.assign_staff_resource(uuid,text,uuid),public.create_admin_invitation(text,public.admin_role,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_admin_invitation(text),public.finalize_admin_invitation(uuid,uuid,text) TO service_role;
COMMIT;

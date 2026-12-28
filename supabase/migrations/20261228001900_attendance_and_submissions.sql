-- Batch 03 attendance and submissions management (ADMIN-004, ADMIN-006). Additive functions only: no table, column, policy,
-- table grant or accepted function changes. Nothing here is executable by anon or the service role.
-- Public check-in, email codes, rotating projector codes and public form submission are separate Phase 5.4 services. Nothing here simulates them.
-- Rollback: DROP the functions created below. Stored sessions, attendance, reviews and audit entries are not altered.
BEGIN;
SET LOCAL lock_timeout='5s';

-- Shared checks ---------------------------------------------------------------
CREATE FUNCTION public.op_require_officer(p_permission text) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission(p_permission) THEN RAISE EXCEPTION 'Permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION public.op_audit_detail(p_action text,p_type text,p_id text,p_detail jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=public.security_user_id();
BEGIN
 INSERT INTO public.audit_activity_logs(actor_user_id,actor_role,actor_display_name,action,target_type,target_id,summary,metadata_json)
 VALUES(who,public.current_active_role(),coalesce((SELECT u.full_name FROM public.user_profiles u WHERE u.id=who),'Staff officer'),p_action,p_type,p_id,p_action,p_detail);
END $$;
CREATE FUNCTION public.op_mask_email(p_email text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT left(p_email,1)||'•••@'||split_part(p_email,'@',2)
$$;
-- Same authority as op_correct_attendance(): Admin branch-wide, otherwise real ownership or assignment, always with MFA.
CREATE FUNCTION public.op_can_override_session(p_session uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.has_admin_permission('attendance.override') AND EXISTS(SELECT 1 FROM public.event_sessions s LEFT JOIN public.events e ON e.id=s.event_id WHERE s.id=p_session AND
  (public.current_active_role()='ADMIN' OR s.created_by=public.security_user_id() OR e.created_by=public.security_user_id() OR EXISTS(SELECT 1 FROM public.staff_resource_assignments a WHERE a.user_id=public.security_user_id()
   AND((a.resource_type='event_session' AND a.resource_id=s.id) OR(a.resource_type='event' AND a.resource_id=s.event_id)))))
$$;

-- Sessions --------------------------------------------------------------------
-- What check-in is doing now, by the server's clock rather than the officer's device.
CREATE FUNCTION public.op_session_window_state(s public.event_sessions) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN s.checkin_status IN ('draft','archived') THEN s.checkin_status
  WHEN s.checkin_status='closed' THEN CASE WHEN s.attendance_override_until>now() AND s.attendance_opens_at<=now() THEN 'extended' ELSE 'closed' END
  WHEN now()<s.attendance_opens_at THEN 'upcoming'
  WHEN now()>greatest(s.attendance_closes_at,coalesce(s.attendance_override_until,s.attendance_closes_at)) THEN 'ended'
  WHEN s.checkin_status='scheduled' THEN 'awaiting_officer'
  WHEN now()>s.attendance_closes_at THEN 'extended'
  WHEN greatest(s.attendance_closes_at,coalesce(s.attendance_override_until,s.attendance_closes_at))-now()<=interval '15 minutes' THEN 'closing_soon'
  ELSE 'open' END
$$;
CREATE FUNCTION public.list_event_sessions(p_event uuid) RETURNS TABLE(id uuid,event_id uuid,title text,description text,session_type text,checkin_status text,location text,host_campus text,session_date date,start_time time,end_time time,
 attendance_opens_at timestamptz,attendance_closes_at timestamptz,attendance_override_until timestamptz,checkin_policy text,duplicate_policy text,checkin_form_id uuid,send_confirmation_email boolean,revision timestamptz,
 window_state text,can_edit boolean,can_checkin boolean,can_override boolean,policy_locked boolean,present_count integer,registration_count integer,self_asserted_count integer,exportable_count integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean:=public.has_admin_permission('events.manage');checker boolean:=public.has_admin_permission('attendance.checkin');exporter boolean:=public.has_admin_permission('exports.csv') AND public.has_admin_permission('contact.view_pii');
BEGIN
 IF public.current_active_role() IS NULL THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT s.id,s.event_id,s.title,s.description,s.session_type,s.checkin_status,s.location,s.host_campus,s.session_date,s.start_time,s.end_time,
  s.attendance_opens_at,s.attendance_closes_at,s.attendance_override_until,s.checkin_policy,s.duplicate_policy,s.checkin_form_id,s.send_confirmation_email,s.updated_at,public.op_session_window_state(s),
  manager,checker,public.op_can_override_session(s.id),EXISTS(SELECT 1 FROM public.attendance_records a WHERE a.session_id=s.id),
  (SELECT count(*) FROM public.attendance_records a WHERE a.session_id=s.id AND a.attendance_status='present')::integer,
  (SELECT count(*) FROM public.event_registrations r WHERE r.event_id=s.event_id AND r.registration_status='confirmed')::integer,
  (SELECT count(*) FROM public.attendance_records a WHERE a.session_id=s.id AND a.attendance_status='present' AND a.identity_assurance='self_asserted_walkin')::integer,
  -- Exactly the rows export_session_attendance() would write. NULL means this officer may not export the session.
  CASE WHEN exporter AND public.op_can_override_session(s.id) THEN (SELECT count(*) FROM public.attendance_records a WHERE a.session_id=s.id AND a.anonymized_at IS NULL AND NOT public.recovery_target_quarantined('public.attendance_records',a.id::text))::integer END
  FROM public.event_sessions s WHERE s.event_id=p_event AND public.op_can_access_session(s.id) ORDER BY s.session_date,s.start_time,s.id;
END $$;
-- Check-in forms a session may use. Any published attendance form qualifies; its answers stay behind their own checks.
CREATE FUNCTION public.list_checkin_forms() RETURNS TABLE(id uuid,title text,version integer,schema_json jsonb,duplicate_policy text,sessions_using integer,confirmation_ready boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('attendance.checkin');
 RETURN QUERY SELECT f.id,f.title,f.published_version,v.schema_json,f.duplicate_policy,(SELECT count(*) FROM public.event_sessions s WHERE s.checkin_form_id=f.id)::integer,
  EXISTS(SELECT 1 FROM public.email_templates t WHERE t.id=f.confirmation_template_id AND t.status='approved')
  FROM public.forms f JOIN public.form_versions v ON v.form_id=f.id AND v.version=f.published_version WHERE public.attendance_form_is_eligible(f) ORDER BY f.title,f.id;
END $$;
-- Locks the session in the accepted order and refuses stale or unauthorized changes. No client can call it.
CREATE FUNCTION public.op_open_session_write(p_id uuid,p_revision timestamptz,p_permission text) RETURNS public.event_sessions LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions;
BEGIN
 PERFORM public.op_require_officer(p_permission);
 PERFORM pg_catalog.pg_advisory_xact_lock(512006);
 SELECT * INTO s FROM public.event_sessions x WHERE x.id=p_id FOR UPDATE;
 IF s.id IS NULL OR NOT public.op_can_access_session(s.id) THEN RAISE EXCEPTION 'Session is not available' USING ERRCODE='42501';END IF;
 IF s.updated_at IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'SESSION_CHANGED' USING ERRCODE='40001';END IF;
 RETURN s;
END $$;
-- Creates a draft session (p_revision NULL) or saves its details. Policies and form are fixed once attendance exists.
CREATE FUNCTION public.save_event_session(p_id uuid,p_event uuid,p_revision timestamptz,p_values jsonb) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE before public.event_sessions;s public.event_sessions;f public.forms;saved timestamptz:=clock_timestamp();
BEGIN
 PERFORM public.op_require_officer('events.manage');
 IF p_id IS NULL OR p_values IS NULL OR jsonb_typeof(p_values)<>'object' OR octet_length(p_values::text)>8192 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_values) k WHERE k NOT IN
  ('title','description','session_type','location','host_campus','session_date','start_time','end_time','attendance_opens_at','attendance_closes_at','checkin_policy','duplicate_policy','checkin_form_id','send_confirmation_email')) THEN RAISE EXCEPTION 'SESSION_VALUES_INVALID' USING ERRCODE='23514';END IF;
 IF p_revision IS NULL THEN
  PERFORM pg_catalog.pg_advisory_xact_lock(512006);
  IF p_event IS NULL OR NOT public.can_access_event(p_event) THEN RAISE EXCEPTION 'Event is not available' USING ERRCODE='42501';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.events e WHERE e.id=p_event AND e.starts_at IS NOT NULL AND e.publication_status<>'archived') THEN RAISE EXCEPTION 'SESSION_EVENT_INVALID' USING ERRCODE='23514';END IF;
  s.event_id:=p_event;s.checkin_status:='draft';s.description:='';s.checkin_policy:='hybrid_ticket_and_walkin';s.duplicate_policy:='prevent_by_email';s.send_confirmation_email:=false;
 ELSE
  before:=public.op_open_session_write(p_id,p_revision,'events.manage');s:=before;
  IF s.event_id IS DISTINCT FROM p_event OR s.checkin_status='archived' THEN RAISE EXCEPTION 'SESSION_STATE_INVALID' USING ERRCODE='23514';END IF;
 END IF;
 s:=jsonb_populate_record(s,p_values);
 IF s.title IS NULL OR s.location IS NULL OR s.session_type IS NULL OR s.session_date IS NULL OR s.start_time IS NULL OR s.end_time IS NULL OR s.attendance_opens_at IS NULL OR s.attendance_closes_at IS NULL OR s.checkin_form_id IS NULL OR char_length(coalesce(s.description,''))>2000 THEN RAISE EXCEPTION 'SESSION_VALUES_INVALID' USING ERRCODE='23514';END IF;
 IF s.end_time<=s.start_time OR s.attendance_closes_at<=s.attendance_opens_at OR s.attendance_closes_at-s.attendance_opens_at>interval '7 days' THEN RAISE EXCEPTION 'SESSION_WINDOW_INVALID' USING ERRCODE='23514';END IF;
 IF before.id IS NOT NULL AND(s.checkin_policy,s.duplicate_policy,s.checkin_form_id) IS DISTINCT FROM(before.checkin_policy,before.duplicate_policy,before.checkin_form_id)
  AND(before.checkin_status NOT IN ('draft','scheduled') OR EXISTS(SELECT 1 FROM public.attendance_records a WHERE a.session_id=before.id)) THEN RAISE EXCEPTION 'SESSION_POLICY_LOCKED' USING ERRCODE='23514';END IF;
 SELECT * INTO f FROM public.forms x WHERE x.id=s.checkin_form_id;
 IF f.id IS NULL OR(s.checkin_form_id IS DISTINCT FROM before.checkin_form_id AND NOT public.attendance_form_is_eligible(f)) THEN RAISE EXCEPTION 'SESSION_FORM_INVALID' USING ERRCODE='23514';END IF;
 -- A form that accepts one response per address would turn participants away from every later session that uses it.
 IF f.duplicate_policy='one_per_email' AND EXISTS(SELECT 1 FROM public.event_sessions x WHERE x.checkin_form_id=f.id AND x.id<>p_id) THEN RAISE EXCEPTION 'SESSION_FORM_SINGLE_USE' USING ERRCODE='23514';END IF;
 -- Without an approved template every check-in would fail, so the option is refused here instead.
 IF s.send_confirmation_email AND NOT EXISTS(SELECT 1 FROM public.email_templates t WHERE t.id=f.confirmation_template_id AND t.status='approved') THEN RAISE EXCEPTION 'SESSION_EMAIL_UNAVAILABLE' USING ERRCODE='23514';END IF;
 IF before.id IS NULL THEN
  INSERT INTO public.event_sessions(id,event_id,title,description,session_type,checkin_status,location,host_campus,session_date,start_time,end_time,attendance_opens_at,attendance_closes_at,checkin_policy,duplicate_policy,checkin_form_id,send_confirmation_email,created_by,updated_at)
  VALUES(p_id,s.event_id,btrim(s.title),s.description,s.session_type,'draft',btrim(s.location),nullif(btrim(s.host_campus),''),s.session_date,s.start_time,s.end_time,s.attendance_opens_at,s.attendance_closes_at,s.checkin_policy,s.duplicate_policy,s.checkin_form_id,s.send_confirmation_email,public.security_user_id(),saved);
  PERFORM public.append_security_audit('session.created','event_session',p_id::text);
 ELSE
  UPDATE public.event_sessions x SET title=btrim(s.title),description=coalesce(s.description,''),session_type=s.session_type,location=btrim(s.location),host_campus=nullif(btrim(s.host_campus),''),session_date=s.session_date,start_time=s.start_time,end_time=s.end_time,
   attendance_opens_at=s.attendance_opens_at,attendance_closes_at=s.attendance_closes_at,checkin_policy=s.checkin_policy,duplicate_policy=s.duplicate_policy,checkin_form_id=s.checkin_form_id,send_confirmation_email=s.send_confirmation_email,updated_at=saved WHERE x.id=p_id;
  PERFORM public.append_security_audit('session.configuration_changed','event_session',p_id::text);
 END IF;
 RETURN saved;
END $$;
CREATE FUNCTION public.set_session_status(p_id uuid,p_revision timestamptz,p_status text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions;f public.forms;saved timestamptz:=clock_timestamp();
BEGIN
 s:=public.op_open_session_write(p_id,p_revision,'events.manage');
 IF NOT coalesce(CASE s.checkin_status WHEN 'draft' THEN p_status IN ('scheduled','open','archived') WHEN 'scheduled' THEN p_status IN ('draft','open','archived') WHEN 'open' THEN p_status='closed' WHEN 'closed' THEN p_status IN ('open','archived') ELSE false END,false) THEN RAISE EXCEPTION 'SESSION_STATE_INVALID' USING ERRCODE='23514';END IF;
 IF p_status IN ('scheduled','open') THEN
  IF s.attendance_closes_at<=now() THEN RAISE EXCEPTION 'SESSION_WINDOW_ENDED' USING ERRCODE='23514';END IF;
  SELECT * INTO f FROM public.forms x WHERE x.id=s.checkin_form_id;
  IF NOT public.attendance_form_is_eligible(f) THEN RAISE EXCEPTION 'SESSION_FORM_INVALID' USING ERRCODE='23514';END IF;
 END IF;
 UPDATE public.event_sessions x SET checkin_status=p_status,attendance_override_until=CASE WHEN p_status IN ('closed','archived') THEN NULL ELSE x.attendance_override_until END,updated_at=saved WHERE x.id=p_id;
 -- A reopened session needs a new code: one that was shown earlier must not become valid again.
 IF p_status NOT IN ('scheduled','open') THEN UPDATE public.session_qr_tokens q SET revoked_at=now(),revoked_by=public.security_user_id(),revoke_reason='Session '||p_status WHERE q.session_id=p_id AND q.revoked_at IS NULL;END IF;
 PERFORM public.op_audit_detail('session.status_changed','event_session',p_id::text,jsonb_build_object('from',s.checkin_status,'to',p_status));
 RETURN saved;
END $$;
-- Late check-in for up to 60 minutes from now, with a recorded reason. A session that was already closed opens again for that time only.
CREATE FUNCTION public.extend_session_window(p_id uuid,p_revision timestamptz,p_minutes integer,p_reason text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions;saved timestamptz:=clock_timestamp();until timestamptz;
BEGIN
 s:=public.op_open_session_write(p_id,p_revision,'attendance.override');
 IF NOT public.op_can_override_session(p_id) THEN RAISE EXCEPTION 'ATTENDANCE_SCOPE_DENIED' USING ERRCODE='42501';END IF;
 IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 60 OR p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'SESSION_EXTENSION_INVALID' USING ERRCODE='23514';END IF;
 until:=now()+make_interval(mins=>p_minutes);
 IF s.checkin_status NOT IN ('open','closed') OR s.attendance_opens_at>now() OR until<=s.attendance_closes_at THEN RAISE EXCEPTION 'SESSION_STATE_INVALID' USING ERRCODE='23514';END IF;
 UPDATE public.event_sessions x SET checkin_status='open',attendance_override_until=until,updated_at=saved WHERE x.id=p_id;
 PERFORM public.op_audit_detail('session.window_extended','event_session',p_id::text,jsonb_build_object('minutes',p_minutes,'reopened',s.checkin_status='closed','reason',btrim(p_reason)));
 RETURN saved;
END $$;

-- Check-in codes --------------------------------------------------------------
CREATE FUNCTION public.list_session_qr(p_session uuid) RETURNS TABLE(id uuid,created_at timestamptz,expires_at timestamptz,revoked_at timestamptz,revoke_reason text,state text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('attendance.checkin');
 IF NOT public.op_can_access_session(p_session) THEN RAISE EXCEPTION 'Session is not available' USING ERRCODE='42501';END IF;
 RETURN QUERY SELECT q.id,q.created_at,q.expires_at,q.revoked_at,q.revoke_reason,CASE WHEN q.revoked_at IS NOT NULL THEN 'revoked' WHEN q.expires_at<=now() THEN 'expired' ELSE 'active' END FROM public.session_qr_tokens q WHERE q.session_id=p_session ORDER BY q.created_at DESC,q.id LIMIT 50;
END $$;
-- Issues one code and revokes every earlier one in the same transaction, so exactly one is ever valid. The code itself is returned once and only its hash is stored.
CREATE FUNCTION public.replace_session_qr(p_session uuid,p_expires timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('attendance.checkin');
 IF NOT public.op_can_access_session(p_session) THEN RAISE EXCEPTION 'Session is not available' USING ERRCODE='42501';END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(512006);
 UPDATE public.session_qr_tokens q SET revoked_at=now(),revoked_by=public.security_user_id(),revoke_reason='Replaced' WHERE q.session_id=p_session AND q.revoked_at IS NULL;
 RETURN public.op_create_qr(p_session,p_expires);
END $$;

-- Roster ----------------------------------------------------------------------
-- Names are personal data in bulk, so the roster needs MFA as well as check-in permission and session scope. Addresses are masked; answers are never included.
CREATE FUNCTION public.op_open_roster(p_session uuid) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('attendance.checkin');
 IF NOT public.is_mfa_aal2() THEN RAISE EXCEPTION 'Roster MFA required' USING ERRCODE='42501';END IF;
 IF NOT public.op_can_access_session(p_session) THEN RAISE EXCEPTION 'Session is not available' USING ERRCODE='42501';END IF;
 RETURN(SELECT s.event_id FROM public.event_sessions s WHERE s.id=p_session);
END $$;
CREATE FUNCTION public.list_session_roster(p_session uuid,p_after uuid DEFAULT NULL,p_limit integer DEFAULT 500) RETURNS TABLE(id uuid,full_name text,masked_email text,assurance text,status text,source text,registered boolean,checked_in_at timestamptz,redacted boolean,corrections integer,submission_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_open_roster(p_session);
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE='23514';END IF;
 IF p_after IS NULL THEN PERFORM public.append_security_audit('pii.roster_viewed','event_session',p_session::text);END IF;
 RETURN QUERY SELECT a.id,CASE WHEN a.anonymized_at IS NULL THEN a.full_name END,public.op_mask_email(a.email),a.identity_assurance,a.attendance_status,a.checkin_source,a.registration_id IS NOT NULL,a.checked_in_at,a.anonymized_at IS NOT NULL,
  (SELECT count(*) FROM public.attendance_corrections c WHERE c.attendance_id=a.id)::integer,
  -- Lets an officer who may read answers open the full check-in with open_submission().
  CASE WHEN a.anonymized_at IS NULL AND public.has_admin_permission('contact.view_pii') THEN a.submission_id END
  FROM public.attendance_records a WHERE a.session_id=p_session AND(p_after IS NULL OR a.id>p_after) AND NOT public.recovery_target_quarantined('public.attendance_records',a.id::text) ORDER BY a.id LIMIT p_limit;
END $$;
-- Who registered for the event, and whether each person attended this session. Registration is never counted as attendance.
CREATE FUNCTION public.list_session_registrations(p_session uuid,p_after uuid DEFAULT NULL,p_limit integer DEFAULT 500) RETURNS TABLE(id uuid,full_name text,masked_email text,ticket_reference text,status text,registered_at timestamptz,attended boolean,redacted boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target uuid:=public.op_open_roster(p_session);
BEGIN
 -- Session-only access does not open the whole event's registration list.
 IF NOT public.can_access_event(target) THEN RAISE EXCEPTION 'Event is not available' USING ERRCODE='42501';END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE='23514';END IF;
 IF p_after IS NULL THEN PERFORM public.append_security_audit('pii.registrations_viewed','event',target::text);END IF;
 RETURN QUERY SELECT r.id,CASE WHEN r.anonymized_at IS NULL THEN r.full_name END,public.op_mask_email(r.email),CASE WHEN r.anonymized_at IS NULL THEN r.ticket_reference END,r.registration_status,r.registered_at,
  EXISTS(SELECT 1 FROM public.attendance_records a WHERE a.session_id=p_session AND a.registration_id=r.id AND a.attendance_status='present'),r.anonymized_at IS NOT NULL
  FROM public.event_registrations r WHERE r.event_id=target AND(p_after IS NULL OR r.id>p_after) AND NOT public.recovery_target_quarantined('public.event_registrations',r.id::text) ORDER BY r.id LIMIT p_limit;
END $$;
CREATE FUNCTION public.list_attendance_corrections(p_session uuid) RETURNS TABLE(id uuid,attendance_id uuid,correction_type text,reason text,actor_role public.admin_role,created_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_open_roster(p_session);
 RETURN QUERY SELECT c.id,c.attendance_id,c.correction_type,c.reason,(SELECT u.role FROM public.user_role_assignments u WHERE u.user_id=c.actor_id),c.created_at
  FROM public.attendance_corrections c JOIN public.attendance_records a ON a.id=c.attendance_id
  WHERE a.session_id=p_session AND NOT public.recovery_target_quarantined('public.attendance_records',a.id::text) AND NOT public.recovery_target_quarantined('public.attendance_corrections',c.id::text) ORDER BY c.created_at DESC,c.id LIMIT 500;
END $$;
-- One session's attendance as a formula-safe file, without answers, phone numbers, notes or codes. Voided and excused rows stay, marked as such; erased records are left out.
-- Approvers read sessions branch-wide, but exporting full addresses needs real ownership or assignment, as corrections do.
-- A refused officer gets {refused} and no data instead of an exception, because an exception would roll the audit entry back.
-- The answer never says whether the session exists. The audit entry holds the reason, the officer and the session ID, and no participant details.
CREATE FUNCTION public.export_session_attendance(p_session uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE body text;total integer;refusal text;
BEGIN
 IF public.current_active_role() IS NULL THEN RAISE EXCEPTION 'Active staff identity required' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
 IF p_session IS NULL THEN RAISE EXCEPTION 'Session is not available' USING ERRCODE='42501';END IF;
 refusal:=CASE WHEN NOT public.is_mfa_aal2() THEN 'mfa' WHEN NOT public.has_admin_permission('exports.csv') OR NOT public.has_admin_permission('contact.view_pii') THEN 'permission'
  WHEN NOT public.op_can_access_session(p_session) OR NOT public.op_can_override_session(p_session) THEN 'scope' END;
 IF refusal IS NOT NULL THEN
  PERFORM public.op_audit_detail('exports.attendance_csv_refused','event_session',p_session::text,jsonb_build_object('outcome','refused','reason',refusal));
  RETURN jsonb_build_object('refused',CASE refusal WHEN 'mfa' THEN 'mfa' ELSE 'denied' END);
 END IF;
 -- One statement, so the count and the file always describe the same rows.
 SELECT count(*),string_agg(concat_ws(',',public.op_csv_cell(e.title),public.op_csv_cell(s.title),public.op_csv_cell(s.id::text),public.op_csv_cell(s.session_date::text),public.op_csv_cell(to_char(s.start_time,'HH24:MI')),public.op_csv_cell(to_char(s.end_time,'HH24:MI')),
   public.op_csv_cell(a.full_name),public.op_csv_cell(a.email),public.op_csv_cell(a.attendance_status),public.op_csv_cell(to_char(a.checked_in_at AT TIME ZONE 'Africa/Kigali','YYYY-MM-DD HH24:MI')),
   public.op_csv_cell(CASE a.checkin_source WHEN 'officer_manual' THEN 'Entered by an officer' ELSE 'Check-in code' END),
   public.op_csv_cell(CASE a.identity_assurance WHEN 'ticket_verified' THEN 'Personal pass checked' WHEN 'email_otp_verified' THEN 'Email code checked' WHEN 'officer_verified' THEN 'Recorded by an officer' ELSE 'Self-reported, not checked' END),
   public.op_csv_cell(CASE WHEN a.checked_in_at>s.attendance_closes_at THEN 'Yes' ELSE 'No' END)),E'\r\n' ORDER BY a.checked_in_at,a.id)
  INTO total,body FROM public.attendance_records a JOIN public.event_sessions s ON s.id=a.session_id LEFT JOIN public.events e ON e.id=s.event_id
  WHERE a.session_id=p_session AND a.anonymized_at IS NULL AND NOT public.recovery_target_quarantined('public.attendance_records',a.id::text);
 IF total>5000 THEN
  PERFORM public.op_audit_detail('exports.attendance_csv_refused','event_session',p_session::text,jsonb_build_object('outcome','refused','reason','too_large','rows',total));
  RETURN jsonb_build_object('refused','too_large');
 END IF;
 PERFORM public.op_audit_detail('exports.attendance_csv','event_session',p_session::text,jsonb_build_object('rows',total,'outcome','completed'));
 RETURN jsonb_build_object('count',total,'csv','"Event","Session","Session ID","Session date","Starts","Ends","Full name","Email","Attendance","Checked in (Kigali time)","Check-in method","Identity check","After check-in closed"'||E'\r\n'||coalesce(body||E'\r\n',''));
END $$;

-- Submissions -----------------------------------------------------------------
-- Form scope covers every submission of that form. Event or session scope covers only the submissions tied to that event or session, even when a form is shared.
CREATE FUNCTION public.op_can_access_submission(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT public.can_access_scoped_resource('form',f.id,f.created_by)
  OR EXISTS(SELECT 1 FROM public.event_registrations r WHERE r.submission_id=s.id AND public.can_access_event(r.event_id))
  OR EXISTS(SELECT 1 FROM public.attendance_records a WHERE a.submission_id=s.id AND public.op_can_access_session(a.session_id))
  FROM public.form_submissions s JOIN public.forms f ON f.id=s.form_id WHERE s.id=p_id),false)
$$;
CREATE FUNCTION public.op_submission_revision(s public.form_submissions) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT md5(jsonb_build_array(s.review_status,s.assigned_reviewer_id,s.reviewer_notes,s.reviewed_at,s.anonymized_at)::text)
$$;
-- Attendance and registration answers are records of something else. Their state changes there, not in the review queue.
CREATE FUNCTION public.op_submission_link(p_id uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM public.attendance_records a WHERE a.submission_id=p_id) THEN 'attendance' WHEN EXISTS(SELECT 1 FROM public.event_registrations r WHERE r.submission_id=p_id) THEN 'registration' END
$$;
-- Queue. Officers without contact.view_pii see no participant details at all; with it, a name and masked address.
CREATE FUNCTION public.list_form_submissions(p_form uuid DEFAULT NULL,p_status text DEFAULT NULL,p_search text DEFAULT NULL,p_offset integer DEFAULT 0,p_limit integer DEFAULT 50) RETURNS TABLE(id uuid,form_id uuid,form_title text,form_purpose text,form_version integer,event_title text,link text,review_status text,submitted_at timestamptz,retention_expires_at timestamptz,redacted boolean,assigned text,reviewer_name text,full_name text,masked_email text,total bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE reader boolean:=public.has_admin_permission('contact.view_pii');who uuid:=public.security_user_id();needle text:=lower(btrim(coalesce(p_search,'')));
BEGIN
 PERFORM public.op_require_officer('forms.manage');
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 200 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 OR length(needle)>120 THEN RAISE EXCEPTION 'INVALID_PAGE' USING ERRCODE='23514';END IF;
 IF needle<>'' AND NOT reader THEN RAISE EXCEPTION 'PII MFA permission required' USING ERRCODE='42501';END IF;
 IF reader AND p_offset=0 THEN PERFORM public.append_security_audit('pii.submissions_listed','form',p_form::text);END IF;
 RETURN QUERY SELECT s.id,f.id,f.title,f.form_purpose,s.form_version,
   coalesce((SELECT e.title FROM public.event_registrations r JOIN public.events e ON e.id=r.event_id WHERE r.submission_id=s.id),(SELECT e.title FROM public.attendance_records a JOIN public.events e ON e.id=a.event_id WHERE a.submission_id=s.id)),
   public.op_submission_link(s.id),s.review_status,s.submitted_at,s.retention_expires_at,s.anonymized_at IS NOT NULL,
   CASE WHEN s.assigned_reviewer_id IS NULL THEN 'none' WHEN s.assigned_reviewer_id=who THEN 'self' ELSE 'other' END,(SELECT u.full_name FROM public.user_profiles u WHERE u.id=s.assigned_reviewer_id),
   CASE WHEN reader AND s.anonymized_at IS NULL THEN s.submitter_name END,CASE WHEN reader THEN public.op_mask_email(s.submitter_email) END,count(*) OVER()
  FROM public.form_submissions s JOIN public.forms f ON f.id=s.form_id
  WHERE(p_form IS NULL OR s.form_id=p_form) AND(p_status IS NULL OR s.review_status=p_status) AND public.op_can_access_submission(s.id) AND NOT public.recovery_target_quarantined('public.form_submissions',s.id::text)
   AND(needle='' OR(s.anonymized_at IS NULL AND(strpos(lower(s.submitter_name),needle)>0 OR strpos(s.submitter_email,needle)>0)))
  ORDER BY s.submitted_at DESC,s.id LIMIT p_limit OFFSET p_offset;
END $$;
CREATE FUNCTION public.list_submission_forms() RETURNS TABLE(id uuid,title text,form_purpose text,status text,received bigint,open_count bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('forms.manage');
 RETURN QUERY SELECT f.id,f.title,f.form_purpose,f.status,count(s.id),count(s.id) FILTER(WHERE s.review_status IN ('received','under_review') AND public.op_submission_link(s.id) IS NULL AND s.anonymized_at IS NULL)
  FROM public.forms f LEFT JOIN public.form_submissions s ON s.form_id=f.id AND public.op_can_access_submission(s.id) AND NOT public.recovery_target_quarantined('public.form_submissions',s.id::text)
  GROUP BY f.id HAVING count(s.id)>0 OR public.can_access_scoped_resource('form',f.id,f.created_by) ORDER BY f.title,f.id;
END $$;
-- One submission with its questions, through the accepted reader, which checks contact.view_pii with MFA and records the view.
CREATE FUNCTION public.open_submission(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.form_submissions;stored jsonb;
BEGIN
 PERFORM public.op_require_officer('contact.view_pii');
 SELECT * INTO s FROM public.form_submissions x WHERE x.id=p_id;
 IF s.id IS NULL OR NOT public.op_can_access_submission(p_id) THEN RAISE EXCEPTION 'Submission is not available' USING ERRCODE='42501';END IF;
 stored:=public.get_staff_submission(p_id);
 RETURN jsonb_build_object('submission',stored-'idempotency_key','revision',public.op_submission_revision(s),'link',public.op_submission_link(p_id),
  'form_title',(SELECT f.title FROM public.forms f WHERE f.id=s.form_id),'schema',(SELECT v.schema_json FROM public.form_versions v WHERE v.form_id=s.form_id AND v.version=s.form_version),
  'timeline',coalesce((SELECT jsonb_agg(jsonb_build_object('at',l.created_at,'role',l.actor_role,'action',l.action,'detail',l.metadata_json) ORDER BY l.created_at DESC) FROM(SELECT * FROM public.audit_activity_logs x WHERE x.target_type='form_submission' AND x.target_id=p_id::text AND x.action IN ('form_submitted','submission.reviewed') ORDER BY x.created_at DESC LIMIT 50) l),'[]'));
END $$;
-- Officers who may read submissions once they verify MFA, for assignment.
CREATE FUNCTION public.list_submission_reviewers() RETURNS TABLE(id uuid,full_name text,role public.admin_role) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_officer('contact.view_pii');
 RETURN QUERY SELECT u.id,u.full_name,r.role FROM public.user_profiles u JOIN public.user_role_assignments r ON r.user_id=u.id WHERE u.is_active AND r.role IN ('ADMIN','APPROVER') ORDER BY u.full_name,u.id;
END $$;
-- Status, reviewer and private notes together, against the revision they were read at. Notes never enter the audit log.
CREATE FUNCTION public.save_submission_review(p_id uuid,p_revision text,p_status text,p_reviewer uuid,p_notes text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.form_submissions;after public.form_submissions;note text:=nullif(btrim(coalesce(p_notes,'')),'');
BEGIN
 PERFORM public.op_require_officer('contact.view_pii');
 SELECT * INTO s FROM public.form_submissions x WHERE x.id=p_id FOR UPDATE;
 IF s.id IS NULL OR NOT public.op_can_access_submission(p_id) OR public.recovery_target_quarantined('public.form_submissions',p_id::text) THEN RAISE EXCEPTION 'Submission is not available' USING ERRCODE='42501';END IF;
 IF public.op_submission_revision(s) IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'SUBMISSION_CHANGED' USING ERRCODE='40001';END IF;
 IF s.anonymized_at IS NOT NULL THEN RAISE EXCEPTION 'SUBMISSION_REDACTED' USING ERRCODE='23514';END IF;
 IF p_status IS NULL OR p_status NOT IN ('received','under_review','accepted','waitlisted','declined','resolved','spam_quarantined') OR char_length(coalesce(note,''))>2000 THEN RAISE EXCEPTION 'SUBMISSION_REVIEW_INVALID' USING ERRCODE='23514';END IF;
 IF p_status<>s.review_status AND public.op_submission_link(p_id) IS NOT NULL THEN RAISE EXCEPTION 'SUBMISSION_LINKED' USING ERRCODE='23514';END IF;
 IF p_status='received' AND s.review_status<>'received' THEN RAISE EXCEPTION 'SUBMISSION_REVIEW_INVALID' USING ERRCODE='23514';END IF;
 IF p_reviewer IS NOT NULL AND p_reviewer IS DISTINCT FROM s.assigned_reviewer_id AND NOT EXISTS(SELECT 1 FROM public.user_profiles u JOIN public.user_role_assignments r ON r.user_id=u.id WHERE u.id=p_reviewer AND u.is_active AND r.role IN ('ADMIN','APPROVER')) THEN RAISE EXCEPTION 'SUBMISSION_REVIEWER_INVALID' USING ERRCODE='23514';END IF;
 IF(p_status,p_reviewer,note) IS NOT DISTINCT FROM(s.review_status,s.assigned_reviewer_id,s.reviewer_notes) THEN RETURN p_revision;END IF;
 UPDATE public.form_submissions x SET review_status=p_status,assigned_reviewer_id=p_reviewer,reviewer_notes=note,reviewed_by=public.security_user_id(),reviewed_at=clock_timestamp() WHERE x.id=p_id RETURNING * INTO after;
 PERFORM public.op_audit_detail('submission.reviewed','form_submission',p_id::text,jsonb_build_object('from',s.review_status,'to',p_status,'reviewer_changed',p_reviewer IS DISTINCT FROM s.assigned_reviewer_id,'notes_changed',note IS DISTINCT FROM s.reviewer_notes));
 RETURN public.op_submission_revision(after);
END $$;
-- One form at a time. Redacted records, and quarantined spam unless it is asked for, are left out. Private notes are never exported.
CREATE FUNCTION public.export_form_submissions(p_form uuid,p_status text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE body text;heading text;total integer;
BEGIN
 PERFORM public.op_require_officer('exports.csv');PERFORM public.op_require_officer('contact.view_pii');
 IF NOT EXISTS(SELECT 1 FROM public.forms f WHERE f.id=p_form AND public.can_access_scoped_resource('form',f.id,f.created_by)) THEN RAISE EXCEPTION 'Form is not available' USING ERRCODE='42501';END IF;
 SELECT count(*) INTO total FROM public.form_submissions s WHERE s.form_id=p_form AND s.anonymized_at IS NULL AND CASE WHEN p_status IS NULL THEN s.review_status<>'spam_quarantined' ELSE s.review_status=p_status END AND NOT public.recovery_target_quarantined('public.form_submissions',s.id::text);
 IF total>5000 THEN RAISE EXCEPTION 'EXPORT_TOO_LARGE' USING ERRCODE='23514';END IF;
 WITH questions AS(SELECT DISTINCT ON(q.value->>'id') q.value->>'id' AS key,q.value->>'label' AS label,v.version,(q.value->>'order')::integer AS place FROM public.form_versions v,jsonb_array_elements(v.schema_json->'fields') q WHERE v.form_id=p_form AND q.value->>'id' NOT IN ('full_name','email') ORDER BY q.value->>'id',v.version DESC),
 lines AS(SELECT s.submitted_at,s.id,concat_ws(',',public.op_csv_cell(to_char(s.submitted_at AT TIME ZONE 'Africa/Kigali','YYYY-MM-DD HH24:MI')),public.op_csv_cell(s.review_status),public.op_csv_cell(s.form_version::text),public.op_csv_cell(s.submitter_name),public.op_csv_cell(s.submitter_email),
   (SELECT string_agg(public.op_csv_cell(CASE jsonb_typeof(s.responses_json->k.key) WHEN 'array' THEN(SELECT string_agg(i.value,'; ' ORDER BY i.ordinality) FROM jsonb_array_elements_text(s.responses_json->k.key) WITH ORDINALITY i) ELSE s.responses_json->>k.key END),',' ORDER BY k.version DESC,k.place,k.key) FROM questions k)) AS line
  FROM public.form_submissions s WHERE s.form_id=p_form AND s.anonymized_at IS NULL AND CASE WHEN p_status IS NULL THEN s.review_status<>'spam_quarantined' ELSE s.review_status=p_status END AND NOT public.recovery_target_quarantined('public.form_submissions',s.id::text))
 SELECT(SELECT string_agg(l.line,E'\r\n' ORDER BY l.submitted_at,l.id) FROM lines l),(SELECT string_agg(public.op_csv_cell(k.label),',' ORDER BY k.version DESC,k.place,k.key) FROM questions k) INTO body,heading;
 PERFORM public.op_audit_detail('exports.submissions_csv','form',p_form::text,jsonb_build_object('rows',total,'status',p_status));
 RETURN jsonb_build_object('count',total,'csv',concat_ws(',','"Submitted (Kigali time)","Status","Form version","Full name","Email"',heading)||E'\r\n'||coalesce(body||E'\r\n',''));
END $$;

DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('op_require_officer','op_audit_detail','op_mask_email','op_can_override_session','op_session_window_state','list_event_sessions','list_checkin_forms','op_open_session_write','save_event_session','set_session_status','extend_session_window','list_session_qr','replace_session_qr','op_open_roster','list_session_roster','list_session_registrations','list_attendance_corrections','export_session_attendance',
  'op_can_access_submission','op_submission_revision','op_submission_link','list_form_submissions','list_submission_forms','open_submission','list_submission_reviewers','save_submission_review','export_form_submissions') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',f);
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.list_event_sessions(uuid),public.list_checkin_forms(),public.save_event_session(uuid,uuid,timestamptz,jsonb),public.set_session_status(uuid,timestamptz,text),public.extend_session_window(uuid,timestamptz,integer,text),public.list_session_qr(uuid),public.replace_session_qr(uuid,timestamptz),
 public.list_session_roster(uuid,uuid,integer),public.list_session_registrations(uuid,uuid,integer),public.list_attendance_corrections(uuid),public.export_session_attendance(uuid),public.list_form_submissions(uuid,text,text,integer,integer),public.list_submission_forms(),public.open_submission(uuid),public.list_submission_reviewers(),public.save_submission_review(uuid,text,text,uuid,text),public.export_form_submissions(uuid,text) TO authenticated;
COMMIT;

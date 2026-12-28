-- Targeted D1/D2 remediation. Migrations 0001–0012 are immutable.
BEGIN;
SET LOCAL lock_timeout='5s';
SELECT pg_advisory_xact_lock(94112822);
SELECT pg_advisory_xact_lock(512006);
SELECT pg_advisory_xact_lock(512011);
-- Persist only a digest of the encrypted payload/key-version tuple. This permits
-- exact replay checks after normal delivery completion removes ciphertext.
ALTER TABLE public.email_outbox_queue ADD COLUMN credential_payload_fingerprint text
 CHECK(credential_payload_fingerprint IS NULL OR credential_payload_fingerprint ~ '^[a-f0-9]{64}$');
UPDATE public.email_outbox_queue SET credential_payload_fingerprint=encode(extensions.digest(jsonb_build_object('ciphertext',credential_payload_ciphertext,'key_version',credential_key_version)::text,'sha256'),'hex')
 WHERE credential_class='registration_pass' AND credential_payload_ciphertext IS NOT NULL;
-- Previously scrubbed legacy rows cannot acquire invented fingerprints. Replay
-- of those rows fails closed; reconciliation/rotation uses a new envelope.
CREATE FUNCTION public.op_guard_pass_replay_identity() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE fingerprint text;
BEGIN
 IF TG_OP='UPDATE' AND(NEW.credential_class IS DISTINCT FROM OLD.credential_class OR NEW.credential_payload_fingerprint IS DISTINCT FROM OLD.credential_payload_fingerprint OR(OLD.credential_class='registration_pass' AND NEW.credential_key_version IS DISTINCT FROM OLD.credential_key_version)) THEN RAISE EXCEPTION 'IMMUTABLE_DELIVERY_CREDENTIAL_IDENTITY' USING ERRCODE='23514'; END IF;
 IF NEW.credential_class='registration_pass' THEN
  IF NEW.credential_payload_ciphertext IS NOT NULL THEN
   fingerprint:=encode(extensions.digest(jsonb_build_object('ciphertext',NEW.credential_payload_ciphertext,'key_version',NEW.credential_key_version)::text,'sha256'),'hex');
   IF TG_OP='INSERT' THEN NEW.credential_payload_fingerprint:=fingerprint;
   ELSIF fingerprint IS DISTINCT FROM OLD.credential_payload_fingerprint THEN RAISE EXCEPTION 'IMMUTABLE_DELIVERY_CREDENTIAL_IDENTITY' USING ERRCODE='23514'; END IF;
  ELSIF TG_OP='INSERT' THEN RAISE EXCEPTION 'REGISTRATION_CREDENTIAL_REQUIRED' USING ERRCODE='23514';
  END IF;
 ELSIF NEW.credential_payload_fingerprint IS NOT NULL THEN RAISE EXCEPTION 'UNEXPECTED_CREDENTIAL_FINGERPRINT' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER op_guard_pass_replay_identity BEFORE INSERT OR UPDATE ON public.email_outbox_queue FOR EACH ROW EXECUTE FUNCTION public.op_guard_pass_replay_identity();
REVOKE ALL ON FUNCTION public.op_guard_pass_replay_identity() FROM PUBLIC,anon,authenticated,service_role,projection_owner;
CREATE OR REPLACE FUNCTION public.op_correct_attendance(p_id uuid,p_status text,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.attendance_records; s public.event_sessions; who uuid:=public.security_user_id(); allowed boolean:=false; assignment uuid;
BEGIN
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN RAISE EXCEPTION 'CORRECTION_RETRY_READ_COMMITTED' USING ERRCODE='40001'; END IF;
 -- Lock in existing identity -> attendance order; role/active-profile changes
 -- cannot invalidate authorization halfway through this correction.
 PERFORM pg_advisory_xact_lock(94112822);
 IF NOT public.has_admin_permission('attendance.override') THEN RAISE EXCEPTION 'ATTENDANCE_OVERRIDE_DENIED' USING ERRCODE='42501'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('present','excused','voided') OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'CORRECTION_INVALID' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(512006);
 SELECT * INTO r FROM public.attendance_records WHERE id=p_id;
 IF r.id IS NULL THEN RAISE EXCEPTION 'ATTENDANCE_NOT_FOUND' USING ERRCODE='23503'; END IF;
 SELECT * INTO s FROM public.event_sessions WHERE id=r.session_id FOR UPDATE;
 SELECT * INTO r FROM public.attendance_records WHERE id=p_id FOR UPDATE;
 IF r.id IS NULL OR s.id IS NULL OR r.session_id<>s.id THEN RAISE EXCEPTION 'ATTENDANCE_NOT_FOUND' USING ERRCODE='23503'; END IF;
 -- Broad read/session helpers deliberately allow APPROVER access; corrections
 -- require actual ownership/assignment. ADMIN retains branch-wide authority.
 allowed:=public.current_active_role()='ADMIN' OR s.created_by=who;
 IF s.event_id IS NOT NULL THEN
  PERFORM 1 FROM public.events WHERE id=s.event_id AND created_by=who FOR SHARE;
  allowed:=coalesce(allowed,false) OR FOUND;
 END IF;
 IF NOT coalesce(allowed,false) THEN
  SELECT a.id INTO assignment FROM public.staff_resource_assignments a WHERE a.user_id=who AND
   ((a.resource_type='event_session' AND a.resource_id=s.id) OR(a.resource_type='event' AND a.resource_id=s.event_id)) ORDER BY a.id LIMIT 1 FOR SHARE;
  allowed:=FOUND;
 END IF;
 IF NOT coalesce(allowed,false) THEN RAISE EXCEPTION 'ATTENDANCE_SCOPE_DENIED' USING ERRCODE='42501'; END IF;
 UPDATE public.attendance_records SET attendance_status=p_status WHERE id=r.id;
 INSERT INTO public.attendance_corrections(attendance_id,actor_id,correction_type,reason,before_json,after_json) VALUES(r.id,who,CASE WHEN p_status='voided' THEN 'status_void' ELSE 'status_restore' END,p_reason,jsonb_build_object('attendance_status',r.attendance_status),jsonb_build_object('attendance_status',p_status));
 PERFORM public.append_security_audit('attendance_corrected','attendance_record',r.id::text);
END $$;
REVOKE ALL ON FUNCTION public.op_correct_attendance(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role,projection_owner;
GRANT EXECUTE ON FUNCTION public.op_correct_attendance(uuid,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.op_reserve_delivery_envelope(p_envelope text,p_action text,p_template uuid,p_recipients jsonb,p_priority public.email_priority,p_class text,p_expires timestamptz DEFAULT NULL,p_channel text DEFAULT 'app_outbox') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date; n integer; prior integer; r jsonb; i integer:=0; v public.email_template_versions; t public.email_templates; ids jsonb:='[]'; existing public.email_outbox_queue;
BEGIN
 PERFORM public.op_require_server();
 IF p_envelope IS NULL OR p_envelope !~ '^[a-f0-9]{64}$' OR p_action IS NULL OR p_action NOT IN ('confirmation','invite','recovery','magiclink','email_change','reauthentication','security_notification','attendance_otp','registration_pass','application_transaction','campaign','test') OR p_class IS NULL OR p_class NOT IN ('none','auth','attendance_otp','registration_pass') OR jsonb_typeof(p_recipients) IS DISTINCT FROM 'array' OR jsonb_array_length(p_recipients) NOT BETWEEN 1 AND 300 OR p_channel IS NULL OR p_channel NOT IN ('app_outbox','auth_hook_audit','test_preview') THEN RAISE EXCEPTION 'INVALID_DELIVERY_ENVELOPE' USING ERRCODE='23514'; END IF;
 IF p_class IN ('auth','attendance_otp') AND(p_priority IS DISTINCT FROM 'P0_CRITICAL'::public.email_priority OR p_expires IS NULL OR p_expires<=now()) THEN RAISE EXCEPTION 'CRITICAL_DELIVERY_CONTRACT' USING ERRCODE='23514'; END IF;
 IF (p_class='auth') IS DISTINCT FROM (p_channel='auth_hook_audit') OR (p_action='attendance_otp') IS DISTINCT FROM (p_class='attendance_otp') OR(p_action='registration_pass') IS DISTINCT FROM(p_class='registration_pass') OR(p_class='auth' AND p_action NOT IN ('confirmation','invite','recovery','magiclink','email_change','reauthentication','security_notification')) THEN RAISE EXCEPTION 'ACTION_CLASS_MISMATCH' USING ERRCODE='23514'; END IF;
 IF (p_action IN ('confirmation','invite','recovery','magiclink','email_change','reauthentication','security_notification')) IS DISTINCT FROM (p_class='auth') OR (p_channel='test_preview') IS DISTINCT FROM (p_action='test') OR (p_action='application_transaction' AND p_priority IS DISTINCT FROM 'P1_TRANSACTIONAL'::public.email_priority) THEN RAISE EXCEPTION 'ACTION_PRIORITY_CONTRACT' USING ERRCODE='23514'; END IF;
 IF p_class='registration_pass' AND p_priority IS DISTINCT FROM 'P1_TRANSACTIONAL'::public.email_priority THEN RAISE EXCEPTION 'PASS_PRIORITY_REQUIRED' USING ERRCODE='23514'; END IF;
 IF p_action='test' AND(p_channel<>'test_preview' OR p_priority NOT IN ('P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER')) OR p_action='campaign' AND p_priority NOT IN ('P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER') THEN RAISE EXCEPTION 'PRIORITY_MISMATCH' USING ERRCODE='23514'; END IF;
 SELECT * INTO v FROM public.email_template_versions WHERE id=p_template;
 SELECT * INTO t FROM public.email_templates WHERE id=v.template_id FOR SHARE;
 IF t.id IS NULL OR t.status<>'approved' OR t.approved_version<>v.version OR(p_class='auth' AND t.category<>'auth_security') THEN RAISE EXCEPTION 'APPROVED_TEMPLATE_REQUIRED' USING ERRCODE='23514'; END IF;
 -- Validate all recipients before any counters/rows; credential bodies never enter SQL.
 FOR r IN SELECT value FROM jsonb_array_elements(p_recipients) LOOP
  IF jsonb_typeof(r)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(r) k WHERE k NOT IN ('key','email','ciphertext','key_version')) OR coalesce(r->>'key','') !~ '^[a-f0-9]{64}$'
   OR(p_class IN ('auth','attendance_otp') AND(r ? 'email' OR r ? 'ciphertext' OR r ? 'key_version'))
   OR(p_class NOT IN ('auth','attendance_otp') AND(coalesce(r->>'email','')<>lower(btrim(coalesce(r->>'email',''))) OR coalesce(r->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR length(r->>'email')>254))
   OR(p_class='registration_pass' AND(p_expires IS NULL OR coalesce(r->>'ciphertext','')='' OR coalesce(r->>'key_version','')='')) THEN RAISE EXCEPTION 'INVALID_RECIPIENT_METADATA' USING ERRCODE='23514'; END IF;
 END LOOP;
 n:=jsonb_array_length(p_recipients);
 IF (SELECT count(DISTINCT value->>'key') FROM jsonb_array_elements(p_recipients))<>n THEN RAISE EXCEPTION 'DUPLICATE_RECIPIENT' USING ERRCODE='23514'; END IF;
 d:=public.op_mail_gate();
 SELECT count(*) INTO prior FROM public.email_outbox_queue WHERE envelope_key=p_envelope;
 IF prior>0 THEN
  IF prior<>n THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF;
  FOR r IN SELECT value FROM jsonb_array_elements(p_recipients) LOOP
   i:=i+1; SELECT * INTO existing FROM public.email_outbox_queue WHERE envelope_key=p_envelope AND recipient_ordinal=i FOR UPDATE;
   IF existing.idempotency_key<>r->>'key' OR existing.template_version_id<>p_template OR existing.provider_action<>p_action OR existing.priority_tier<>p_priority OR existing.credential_class<>p_class OR existing.channel_kind<>p_channel OR existing.expires_at IS DISTINCT FROM p_expires OR existing.recipient_email IS DISTINCT FROM r->>'email'
    OR(p_class='registration_pass' AND(existing.credential_key_version IS DISTINCT FROM r->>'key_version'
      OR existing.credential_payload_fingerprint IS NULL
      OR existing.credential_payload_fingerprint IS DISTINCT FROM encode(extensions.digest(jsonb_build_object('ciphertext',r->>'ciphertext','key_version',r->>'key_version')::text,'sha256'),'hex'))) THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF;
   ids:=ids||jsonb_build_array(existing.id);
  END LOOP;
  -- Deferred application confirmations are queued atomically with attendance,
  -- then reserve their recipient units only when dispatch can proceed.
  SELECT count(*) INTO prior FROM public.email_outbox_queue WHERE envelope_key=p_envelope AND quota_date_claimed IS NULL AND reservation_state='reserved';
  IF prior>0 THEN
   IF NOT public.op_claim_brevo_units(p_priority,prior) THEN RETURN jsonb_build_object('status','QUOTA_EXHAUSTED'); END IF;
   UPDATE public.email_outbox_queue SET quota_date_claimed=d WHERE envelope_key=p_envelope AND quota_date_claimed IS NULL AND reservation_state='reserved';
  END IF;
  RETURN jsonb_build_object('status',CASE WHEN EXISTS(SELECT 1 FROM public.email_outbox_queue WHERE envelope_key=p_envelope AND reservation_state IN ('sending','unknown')) THEN 'PENDING_RECONCILIATION' WHEN EXISTS(SELECT 1 FROM public.email_outbox_queue WHERE envelope_key=p_envelope AND reservation_state='expired') THEN 'EXPIRED' ELSE 'EXISTING' END,'ids',ids);
 END IF;
 IF p_expires IS NOT NULL AND p_expires<=now() THEN RETURN jsonb_build_object('status','EXPIRED'); END IF;
 IF NOT public.op_claim_brevo_units(p_priority,n) THEN RETURN jsonb_build_object('status','QUOTA_EXHAUSTED'); END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_recipients) LOOP
  i:=i+1;
  INSERT INTO public.email_outbox_queue(quota_date_claimed,envelope_key,recipient_ordinal,provider_action,reservation_state,credential_class,credential_payload_ciphertext,credential_key_version,channel_kind,template_version_id,priority_tier,recipient_email,subject,idempotency_key,expires_at)
  VALUES(d,p_envelope,i,p_action,'reserved',p_class,r->>'ciphertext',r->>'key_version',p_channel,p_template,p_priority,r->>'email','Institutional notification',r->>'key',p_expires) RETURNING id INTO existing.id;
  ids:=ids||jsonb_build_array(existing.id);
 END LOOP;
 PERFORM public.append_security_audit('delivery_reserved','delivery_envelope',p_envelope);
 RETURN jsonb_build_object('status','RESERVED','ids',ids);
END $$;
REVOKE ALL ON FUNCTION public.op_reserve_delivery_envelope(text,text,uuid,jsonb,public.email_priority,text,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role,projection_owner;
GRANT EXECUTE ON FUNCTION public.op_reserve_delivery_envelope(text,text,uuid,jsonb,public.email_priority,text,timestamptz,text) TO service_role;
COMMIT;

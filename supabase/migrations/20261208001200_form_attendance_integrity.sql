BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.op_valid_form_answers(p_schema jsonb,p_answers jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE f jsonb; v jsonb; required boolean; visible boolean; txt text; opt jsonb; condition jsonb;
BEGIN
 IF NOT public.validate_form_schema_json(p_schema) OR jsonb_typeof(p_answers) IS DISTINCT FROM 'object' OR octet_length(p_answers::text)>65536
 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_answers) k WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_schema->'fields') x WHERE x->>'id'=k)) THEN RETURN false; END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p_schema->'fields') LOOP
  v:=p_answers->(f->>'id'); visible:=(f->>'visible')::boolean;
  IF f ? 'condition' THEN
   condition:=f->'condition';
   visible:=visible AND CASE condition->>'operator' WHEN 'equals' THEN p_answers->>(condition->>'fieldId')=condition->>'value' ELSE coalesce((p_answers->(condition->>'fieldId')) ? (condition->>'value'),false) END;
  END IF;
  IF NOT coalesce(visible,false) THEN IF v IS NOT NULL AND v<>'null'::jsonb THEN RETURN false; END IF; CONTINUE; END IF;
  required:=(f->>'required')::boolean;
  IF v IS NULL OR v='null'::jsonb OR v='""'::jsonb OR v='[]'::jsonb THEN IF required THEN RETURN false; END IF; CONTINUE; END IF;
  IF f->>'type'='NUMBER' THEN
   IF jsonb_typeof(v)<>'number' OR(v#>>'{}')::numeric<coalesce((f#>>'{validation,min}')::numeric,'-Infinity'::numeric) OR(v#>>'{}')::numeric>coalesce((f#>>'{validation,max}')::numeric,'Infinity'::numeric) THEN RETURN false; END IF;
  ELSIF f->>'type'='CONSENT' THEN
   IF jsonb_typeof(v)<>'boolean' OR(required AND v<>'true'::jsonb) THEN RETURN false; END IF;
  ELSIF f->>'type'='CHECKBOX' THEN
   IF jsonb_typeof(v)<>'array' OR jsonb_array_length(v)>50 THEN RETURN false; END IF;
   FOR opt IN SELECT value FROM jsonb_array_elements(v) LOOP IF jsonb_typeof(opt)<>'string' OR NOT(f->'options' ? (opt#>>'{}')) THEN RETURN false; END IF; END LOOP;
   IF(SELECT count(*)<>count(DISTINCT value) FROM jsonb_array_elements(v)) THEN RETURN false; END IF;
  ELSE
   IF jsonb_typeof(v)<>'string' THEN RETURN false; END IF; txt:=v#>>'{}';
   IF length(btrim(txt))<coalesce((f#>>'{validation,minLength}')::integer,CASE WHEN required THEN 1 ELSE 0 END) OR length(txt)>coalesce((f#>>'{validation,maxLength}')::integer,CASE WHEN f->>'type'='LONG_TEXT' THEN 6000 ELSE 500 END) THEN RETURN false; END IF;
   IF f->>'type' IN ('SELECT','RADIO') AND NOT(f->'options' ? txt) THEN RETURN false; END IF;
   IF f->>'type'='EMAIL' AND(txt !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR length(txt)>254) THEN RETURN false; END IF;
   IF f->>'type'='PHONE' AND txt !~ '^\+?[0-9]{7,18}$' THEN RETURN false; END IF;
   IF f->>'type'='DATE' THEN IF txt !~ '^\d{4}-\d{2}-\d{2}$' THEN RETURN false; END IF; PERFORM txt::date; END IF;
  END IF;
 END LOOP;
 RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR datetime_field_overflow THEN RETURN false;
END $$;
CREATE FUNCTION public.op_internal_submit_form(p_form uuid,p_version integer,p_answers jsonb,p_idempotency uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE f public.forms; schema_doc jsonb; answers jsonb; existing public.form_submissions; result uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(512006);
 SELECT * INTO f FROM public.forms WHERE id=p_form FOR UPDATE;
 IF f.id IS NULL OR p_idempotency IS NULL THEN RAISE EXCEPTION 'FORM_UNAVAILABLE' USING ERRCODE='23514'; END IF;
 answers:=jsonb_set(jsonb_set(p_answers,'{email}',to_jsonb(lower(btrim(p_answers->>'email')))),'{full_name}',to_jsonb(btrim(p_answers->>'full_name')));
 SELECT * INTO existing FROM public.form_submissions WHERE form_id=f.id AND idempotency_key=p_idempotency;
 IF existing.id IS NOT NULL THEN
  IF existing.form_version<>p_version OR existing.responses_json IS DISTINCT FROM answers OR existing.anonymized_at IS NOT NULL THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF;
  RETURN existing.id;
 END IF;
 SELECT schema_json INTO schema_doc FROM public.form_versions WHERE form_id=f.id AND version=p_version AND published_at<=statement_timestamp();
 IF f.status<>'published' OR f.published_at IS NULL OR f.published_at>statement_timestamp() OR f.published_version<>p_version OR schema_doc IS NULL
 OR(f.response_opens_at IS NOT NULL AND f.response_opens_at>statement_timestamp())
 OR(f.response_closes_at IS NOT NULL AND f.response_closes_at<statement_timestamp() AND coalesce(f.response_override_until,'-infinity')<statement_timestamp())
 OR answers IS NULL OR NOT public.op_valid_form_answers(schema_doc,answers) THEN RAISE EXCEPTION 'FORM_RESPONSE_INVALID' USING ERRCODE='23514'; END IF;
 IF f.max_submissions IS NOT NULL AND(SELECT count(*) FROM public.form_submissions WHERE form_id=f.id AND review_status<>'spam_quarantined')>=f.max_submissions THEN RAISE EXCEPTION 'FORM_CAPACITY_REACHED' USING ERRCODE='23514'; END IF;
 IF f.duplicate_policy='one_per_email' AND EXISTS(SELECT 1 FROM public.form_submissions WHERE form_id=f.id AND submitter_email=answers->>'email' AND anonymized_at IS NULL AND review_status<>'spam_quarantined') THEN RAISE EXCEPTION 'FORM_DUPLICATE' USING ERRCODE='23505'; END IF;
 INSERT INTO public.form_submissions(form_id,form_version,submitter_email,submitter_name,responses_json,idempotency_key,retention_expires_at)
 VALUES(f.id,p_version,answers->>'email',answers->>'full_name',answers,p_idempotency,now()+make_interval(days=>f.retention_days)) RETURNING id INTO result;
 PERFORM public.append_security_audit('form_submitted','form_submission',result::text); RETURN result;
END $$;
CREATE FUNCTION public.op_submit_form(p_form uuid,p_version integer,p_answers jsonb,p_idempotency uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN PERFORM public.op_require_server();RETURN public.op_internal_submit_form(p_form,p_version,p_answers,p_idempotency);END $$;
CREATE FUNCTION public.op_rate_hit(p_scope text,p_hash text,p_limit integer,p_window_seconds integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE hits integer;
BEGIN
 IF p_scope IS NULL OR length(p_scope)>200 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR p_limit NOT BETWEEN 1 AND 100000 OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN RAISE EXCEPTION 'INVALID_RATE_SCOPE' USING ERRCODE='23514'; END IF;
 INSERT INTO public.api_rate_limits(scope_key,client_hash,window_started_at,hit_count) VALUES(p_scope,p_hash,clock_timestamp(),1)
 ON CONFLICT(scope_key,client_hash) DO UPDATE SET hit_count=CASE WHEN api_rate_limits.window_started_at+make_interval(secs=>p_window_seconds)<=clock_timestamp() THEN 1 ELSE least(api_rate_limits.hit_count+1,100001) END,
 window_started_at=CASE WHEN api_rate_limits.window_started_at+make_interval(secs=>p_window_seconds)<=clock_timestamp() THEN clock_timestamp() ELSE api_rate_limits.window_started_at END RETURNING hit_count INTO hits;
 RETURN hits<=p_limit;
END $$;
-- Fixed-size constant-time digest comparison. Server peppers never enter Postgres.
CREATE FUNCTION public.op_digest_equal(a text,b text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE i integer; different integer:=0; x bytea; y bytea;
BEGIN
 IF a IS NULL OR b IS NULL OR a !~ '^[a-f0-9]{64}$' OR b !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 x:=decode(a,'hex');y:=decode(b,'hex'); FOR i IN 0..31 LOOP different:=different | (get_byte(x,i) # get_byte(y,i)); END LOOP;
 RETURN different=0;
END $$;
CREATE FUNCTION public.op_lock_attendance_window(p_session uuid,p_qr_hash text) RETURNS public.event_sessions
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions; q public.session_qr_tokens;
BEGIN
 PERFORM public.op_require_server(); PERFORM pg_advisory_xact_lock(512006);
 SELECT * INTO s FROM public.event_sessions WHERE id=p_session FOR UPDATE;
 SELECT * INTO q FROM public.session_qr_tokens WHERE session_id=s.id AND token_hash=p_qr_hash FOR UPDATE;
 IF s.id IS NULL OR q.id IS NULL OR q.revoked_at IS NOT NULL OR q.expires_at<=statement_timestamp()
 OR s.checkin_status NOT IN ('open','closed') OR(s.checkin_status='closed' AND coalesce(s.attendance_override_until,'-infinity')<=statement_timestamp())
 OR s.attendance_opens_at>statement_timestamp() OR greatest(s.attendance_closes_at,coalesce(s.attendance_override_until,s.attendance_closes_at))<statement_timestamp()
 THEN RAISE EXCEPTION 'ATTENDANCE_UNAVAILABLE' USING ERRCODE='23514'; END IF;
 RETURN s;
END $$;
CREATE FUNCTION public.op_can_access_session(p_session uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT public.can_access_scoped_resource('event_session',s.id,s.created_by) OR(s.event_id IS NOT NULL AND public.can_access_event(s.event_id)) FROM public.event_sessions s WHERE s.id=p_session),false)
$$;
CREATE FUNCTION public.op_create_qr(p_session uuid,p_expires timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE token text; q uuid; s public.event_sessions;
BEGIN
 IF NOT public.has_admin_permission('attendance.checkin') OR NOT public.op_can_access_session(p_session) THEN RAISE EXCEPTION 'CHECKIN_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(512006); SELECT * INTO s FROM public.event_sessions WHERE id=p_session FOR UPDATE;
 IF s.id IS NULL OR s.checkin_status NOT IN ('scheduled','open') OR p_expires<=now() OR p_expires>greatest(s.attendance_closes_at,coalesce(s.attendance_override_until,s.attendance_closes_at)) THEN RAISE EXCEPTION 'QR_EXPIRY_INVALID' USING ERRCODE='23514'; END IF;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO public.session_qr_tokens(session_id,token_hash,token_prefix,expires_at,created_by) VALUES(s.id,encode(extensions.digest(token,'sha256'),'hex'),left(token,8),p_expires,public.security_user_id()) RETURNING id INTO q;
 PERFORM public.append_security_audit('qr_created','event_session',s.id::text); RETURN jsonb_build_object('id',q,'token',token);
END $$;
CREATE FUNCTION public.op_revoke_qr(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s uuid;
BEGIN
 SELECT session_id INTO s FROM public.session_qr_tokens WHERE id=p_id;
 IF NOT public.has_admin_permission('attendance.checkin') OR NOT public.op_can_access_session(s) THEN RAISE EXCEPTION 'CHECKIN_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(512006); PERFORM 1 FROM public.event_sessions WHERE id=s FOR UPDATE;
 UPDATE public.session_qr_tokens SET revoked_at=now(),revoked_by=public.security_user_id() WHERE id=p_id;
 PERFORM public.append_security_audit('qr_revoked','event_session',s::text);
END $$;
CREATE FUNCTION public.op_registration_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.events; f public.forms; sub public.form_submissions;
BEGIN
 PERFORM pg_advisory_xact_lock(512006);
 SELECT * INTO e FROM public.events WHERE id=NEW.event_id FOR SHARE;
 SELECT * INTO sub FROM public.form_submissions WHERE id=NEW.submission_id;
 SELECT * INTO f FROM public.forms WHERE id=sub.form_id;
 IF TG_OP='UPDATE' AND(NEW.event_id,NEW.submission_id) IS DISTINCT FROM(OLD.event_id,OLD.submission_id) THEN RAISE EXCEPTION 'REGISTRATION_OWNERSHIP_IMMUTABLE' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' AND(e.registration_mode<>'internal_form' OR e.registration_form_id IS DISTINCT FROM sub.form_id OR f.form_purpose<>'event_registration' OR sub.anonymized_at IS NOT NULL OR NEW.email IS DISTINCT FROM sub.submitter_email OR NEW.full_name IS DISTINCT FROM sub.submitter_name) THEN RAISE EXCEPTION 'REGISTRATION_FORM_MISMATCH' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' AND(e.publication_status<>'published' OR e.published_at>statement_timestamp() OR e.ends_at IS NULL) THEN RAISE EXCEPTION 'REGISTRATION_EVENT_UNAVAILABLE' USING ERRCODE='23514'; END IF;
 IF NEW.pass_expires_at>least(e.ends_at+interval '24 hours',NEW.pass_issued_at+interval '90 days') THEN RAISE EXCEPTION 'PASS_EXPIRY_INVALID' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND NEW.checkin_pass_token_hash<>OLD.checkin_pass_token_hash AND NEW.pass_generation<>OLD.pass_generation+1 THEN RAISE EXCEPTION 'PASS_GENERATION_INVALID' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER op_registration_guard BEFORE INSERT OR UPDATE ON public.event_registrations FOR EACH ROW EXECUTE FUNCTION public.op_registration_guard();
CREATE FUNCTION public.op_attendance_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions; reg public.event_registrations; sub public.form_submissions;
BEGIN
 PERFORM pg_advisory_xact_lock(512006); SELECT * INTO s FROM public.event_sessions WHERE id=NEW.session_id FOR UPDATE;
 IF TG_OP='UPDATE' AND(NEW.session_id,NEW.registration_id,NEW.submission_id,NEW.identity_assurance,NEW.checkin_source,NEW.idempotency_key) IS DISTINCT FROM(OLD.session_id,OLD.registration_id,OLD.submission_id,OLD.identity_assurance,OLD.checkin_source,OLD.idempotency_key) THEN RAISE EXCEPTION 'ATTENDANCE_IDENTITY_IMMUTABLE' USING ERRCODE='23514'; END IF;
 NEW.event_id:=s.event_id; NEW.enforce_phone_uniqueness:=s.duplicate_policy='prevent_by_email_and_phone';
 IF NEW.registration_id IS NOT NULL THEN
  SELECT * INTO reg FROM public.event_registrations WHERE id=NEW.registration_id FOR UPDATE;
  IF reg.id IS NULL OR reg.event_id IS DISTINCT FROM s.event_id OR(NEW.anonymized_at IS NULL AND NEW.email IS DISTINCT FROM reg.email) THEN RAISE EXCEPTION 'ATTENDANCE_REGISTRATION_MISMATCH' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.submission_id IS NOT NULL THEN
  SELECT * INTO sub FROM public.form_submissions WHERE id=NEW.submission_id;
  IF sub.id IS NULL OR sub.form_id<>s.checkin_form_id OR(NEW.anonymized_at IS NULL AND(sub.submitter_email IS DISTINCT FROM NEW.email OR sub.submitter_name IS DISTINCT FROM NEW.full_name)) THEN RAISE EXCEPTION 'ATTENDANCE_FORM_MISMATCH' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER op_attendance_guard BEFORE INSERT OR UPDATE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.op_attendance_guard();
CREATE FUNCTION public.op_protect_attendance_session() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF(NEW.event_id,NEW.checkin_form_id) IS DISTINCT FROM(OLD.event_id,OLD.checkin_form_id) AND EXISTS(SELECT 1 FROM public.attendance_records WHERE session_id=OLD.id) THEN RAISE EXCEPTION 'ATTENDANCE_HISTORY_RETAINED' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.op_sync_phone_policy() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.duplicate_policy<>OLD.duplicate_policy THEN UPDATE public.attendance_records SET enforce_phone_uniqueness=(NEW.duplicate_policy='prevent_by_email_and_phone') WHERE session_id=NEW.id AND attendance_status='present' AND anonymized_at IS NULL; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER op_protect_attendance_session BEFORE UPDATE ON public.event_sessions FOR EACH ROW EXECUTE FUNCTION public.op_protect_attendance_session();
CREATE TRIGGER op_sync_phone_policy AFTER UPDATE OF duplicate_policy ON public.event_sessions FOR EACH ROW EXECUTE FUNCTION public.op_sync_phone_policy();
-- This is an internal server boundary: HMAC/flow material is produced by the
-- trusted runtime. A browser has no EXECUTE grant on issuance or admission.
CREATE FUNCTION public.op_issue_attendance_challenge(p_id uuid,p_session uuid,p_qr_hash text,p_email text,p_email_scope_hash text,p_ip_hash text,p_code_hash text,p_flow_hash text,p_key_version text,p_generation bigint,p_delivery_key text,p_template uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions; reg public.event_registrations; ok boolean:=true; hit boolean; envelope jsonb;
BEGIN
 PERFORM public.op_require_server(); s:=public.op_lock_attendance_window(p_session,p_qr_hash);
 -- Stable lock order: session -> QR -> registration -> challenge/rate -> mail.
 SELECT * INTO reg FROM public.event_registrations WHERE event_id=s.event_id AND email=lower(btrim(p_email)) AND registration_status='confirmed' AND anonymized_at IS NULL FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.attendance_email_challenges WHERE delivery_key=p_delivery_key AND id=p_id AND flow_token_hash=p_flow_hash AND code_hash=p_code_hash AND registration_id=reg.id AND session_id=s.id AND generation=p_generation AND key_version=p_key_version AND superseded_at IS NULL AND consumed_at IS NULL AND expires_at>statement_timestamp()) THEN RETURN jsonb_build_object('status','EXISTING','id',p_id); END IF;
 hit:=public.op_rate_hit('otp_issue_60:'||s.id,p_email_scope_hash,1,60);ok:=ok AND hit;
 hit:=public.op_rate_hit('otp_issue_900:'||s.id,p_email_scope_hash,3,900);ok:=ok AND hit;
 hit:=public.op_rate_hit('otp_issue_ip',p_ip_hash,20,900);ok:=ok AND hit;
 hit:=public.op_rate_hit('otp_issue_day',p_email_scope_hash,10,86400);ok:=ok AND hit;
 hit:=public.op_rate_hit('otp_issue_global',repeat('0',64),public.op_setting_int('attendance_otp_daily_cap',30,1,300),86400);ok:=ok AND hit;
 IF NOT ok OR reg.id IS NULL OR EXISTS(SELECT 1 FROM public.email_suppressions WHERE email=reg.email) THEN RETURN jsonb_build_object('status','DENIED'); END IF;
 IF p_generation IS DISTINCT FROM(SELECT coalesce(max(generation),0)+1 FROM public.attendance_email_challenges WHERE registration_id=reg.id AND session_id=s.id) THEN RAISE EXCEPTION 'CHALLENGE_GENERATION_RETRY' USING ERRCODE='40001'; END IF;
 -- Reserve before superseding; an exhausted budget must leave the old proof intact.
 envelope:=public.op_reserve_delivery_envelope(p_delivery_key,'attendance_otp',p_template,jsonb_build_array(jsonb_build_object('key',p_delivery_key)),'P0_CRITICAL','attendance_otp',statement_timestamp()+interval '10 minutes');
 IF envelope->>'status'<>'RESERVED' THEN RETURN jsonb_build_object('status','DENIED'); END IF;
 UPDATE public.attendance_email_challenges SET superseded_at=now() WHERE registration_id=reg.id AND session_id=s.id AND superseded_at IS NULL AND consumed_at IS NULL;
 INSERT INTO public.attendance_email_challenges(id,session_id,registration_id,code_hash,key_version,generation,delivery_key,flow_token_hash,created_at,expires_at) VALUES(p_id,s.id,reg.id,p_code_hash,p_key_version,p_generation,p_delivery_key,p_flow_hash,statement_timestamp(),statement_timestamp()+interval '10 minutes');
 PERFORM public.append_security_audit('attendance_challenge_issued','event_session',s.id::text);
 RETURN jsonb_build_object('status','ISSUED','id',p_id,'delivery_ids',envelope->'ids');
END $$;
CREATE FUNCTION public.op_enqueue_attendance_confirmation(p_attendance uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.attendance_records; s public.event_sessions; template uuid;
BEGIN
 SELECT * INTO a FROM public.attendance_records WHERE id=p_attendance;
 SELECT * INTO s FROM public.event_sessions WHERE id=a.session_id;
 IF NOT s.send_confirmation_email THEN RETURN; END IF;
 SELECT v.id INTO template FROM public.forms f JOIN public.email_templates t ON t.id=f.confirmation_template_id JOIN public.email_template_versions v ON v.template_id=t.id AND v.version=t.approved_version WHERE f.id=s.checkin_form_id AND t.status='approved';
 IF template IS NULL THEN RAISE EXCEPTION 'CONFIRMATION_TEMPLATE_REQUIRED' USING ERRCODE='23514'; END IF;
 INSERT INTO public.email_outbox_queue(envelope_key,recipient_ordinal,provider_action,reservation_state,template_version_id,priority_tier,recipient_email,subject,idempotency_key)
 VALUES(encode(extensions.digest('attendance:'||a.id::text,'sha256'),'hex'),1,'application_transaction','reserved',template,'P1_TRANSACTIONAL',a.email,'Institutional notification',encode(extensions.digest('confirmation:'||a.id::text,'sha256'),'hex')) ON CONFLICT(idempotency_key) DO NOTHING;
END $$;
CREATE FUNCTION public.op_admit_attendance(p_session uuid,p_qr_hash text,p_answers jsonb,p_idempotency uuid,p_email_scope_hash text,p_ip_hash text,p_pass_hash text DEFAULT NULL,p_flow_hash text DEFAULT NULL,p_candidate_hmac text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions; reg public.event_registrations; ch public.attendance_email_challenges; old public.attendance_records; answers jsonb; assurance text:='self_asserted_walkin'; submission uuid; result uuid; q uuid; f public.forms; ok boolean:=true; hit boolean; template uuid;
BEGIN
 PERFORM public.op_require_server(); s:=public.op_lock_attendance_window(p_session,p_qr_hash);
 answers:=jsonb_set(jsonb_set(p_answers,'{email}',to_jsonb(lower(btrim(p_answers->>'email')))),'{full_name}',to_jsonb(btrim(p_answers->>'full_name')));
 IF p_idempotency IS NULL OR answers IS NULL OR jsonb_typeof(answers) IS DISTINCT FROM 'object' THEN RETURN jsonb_build_object('status','DENIED'); END IF;
 SELECT * INTO old FROM public.attendance_records WHERE session_id=s.id AND idempotency_key=p_idempotency;
 IF old.id IS NOT NULL THEN
  -- A retry must still possess its original proof and room capability, rather than
  -- turning a guessed idempotency key into access to another participant's result.
  IF old.email IS DISTINCT FROM answers->>'email' OR old.custom_responses_json IS DISTINCT FROM answers OR old.anonymized_at IS NOT NULL THEN RETURN jsonb_build_object('status','DENIED'); END IF;
 END IF;
 SELECT * INTO reg FROM public.event_registrations WHERE event_id=s.event_id AND email=answers->>'email' AND registration_status IN ('confirmed','waitlisted') AND anonymized_at IS NULL FOR UPDATE;
 IF reg.id IS NOT NULL THEN
  IF reg.registration_status<>'confirmed' OR reg.pass_revoked_at IS NOT NULL THEN RETURN jsonb_build_object('status','DENIED'); END IF;
  IF public.op_digest_equal(p_pass_hash,reg.checkin_pass_token_hash) AND reg.pass_expires_at>statement_timestamp() THEN assurance:='ticket_verified';
  ELSE
   SELECT * INTO ch FROM public.attendance_email_challenges WHERE session_id=s.id AND registration_id=reg.id AND flow_token_hash=p_flow_hash FOR UPDATE;
   hit:=public.op_rate_hit('otp_verify_email:'||s.id,p_email_scope_hash,5,900);ok:=ok AND hit;
   hit:=public.op_rate_hit('otp_verify_ip',p_ip_hash,60,900);ok:=ok AND hit;
   IF ch.id IS NOT NULL AND ch.attempt_count<5 AND ch.consumed_at IS NULL THEN UPDATE public.attendance_email_challenges SET attempt_count=attempt_count+1 WHERE id=ch.id; END IF;
   IF NOT ok OR ch.id IS NULL OR ch.superseded_at IS NOT NULL OR ch.expires_at<=statement_timestamp() OR ch.attempt_count>=5
    OR(ch.consumed_at IS NOT NULL AND old.id IS NULL) OR NOT public.op_digest_equal(p_candidate_hmac,ch.code_hash) THEN RETURN jsonb_build_object('status','DENIED'); END IF;
   assurance:='email_otp_verified';
  END IF;
 ELSIF s.checkin_policy='registered_ticket_required' OR p_pass_hash IS NOT NULL OR p_flow_hash IS NOT NULL THEN
  -- Unknown identities/flows still consume verification budget; never raise here.
  hit:=public.op_rate_hit('otp_verify_email:'||s.id,p_email_scope_hash,5,900);
  hit:=public.op_rate_hit('otp_verify_ip',p_ip_hash,60,900);
  RETURN jsonb_build_object('status','DENIED');
 END IF;
 IF old.id IS NOT NULL THEN RETURN jsonb_build_object('status','EXISTING','id',old.id); END IF;
 -- Exceptions below roll back proof consumption, answers and attendance together.
 SELECT * INTO f FROM public.forms WHERE id=s.checkin_form_id FOR UPDATE;
 submission:=public.op_submit_form(f.id,f.published_version,answers,p_idempotency);
 SELECT id INTO q FROM public.session_qr_tokens WHERE session_id=s.id AND token_hash=p_qr_hash;
 INSERT INTO public.attendance_records(session_id,registration_id,submission_id,qr_token_id,full_name,email,phone_normalized,participant_type,custom_responses_json,identity_assurance,checkin_source,idempotency_key)
 VALUES(s.id,reg.id,submission,q,answers->>'full_name',answers->>'email',nullif(answers->>'phone',''),coalesce(answers->>'participant_type','participant'),answers,assurance,'public_qr',p_idempotency) RETURNING id INTO result;
 IF ch.id IS NOT NULL THEN UPDATE public.attendance_email_challenges SET consumed_at=now() WHERE id=ch.id; END IF;
 PERFORM public.op_enqueue_attendance_confirmation(result);
 PERFORM public.append_security_audit('attendance_admitted','attendance_record',result::text);
 RETURN jsonb_build_object('status','ADMITTED','id',result);
END $$;
CREATE FUNCTION public.op_correct_attendance(p_id uuid,p_status text,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.attendance_records;
BEGIN
 IF NOT public.has_admin_permission('attendance.override') THEN RAISE EXCEPTION 'ATTENDANCE_OVERRIDE_DENIED' USING ERRCODE='42501'; END IF;
 IF p_status NOT IN ('present','excused','voided') OR length(btrim(p_reason)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'CORRECTION_INVALID' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(512006); SELECT * INTO r FROM public.attendance_records WHERE id=p_id;
 PERFORM 1 FROM public.event_sessions WHERE id=r.session_id FOR UPDATE;
 SELECT * INTO r FROM public.attendance_records WHERE id=p_id FOR UPDATE;
 IF r.id IS NULL THEN RAISE EXCEPTION 'ATTENDANCE_NOT_FOUND' USING ERRCODE='23503'; END IF;
 UPDATE public.attendance_records SET attendance_status=p_status WHERE id=r.id;
 INSERT INTO public.attendance_corrections(attendance_id,actor_id,correction_type,reason,before_json,after_json) VALUES(r.id,public.security_user_id(),CASE WHEN p_status='voided' THEN 'status_void' ELSE 'status_restore' END,p_reason,jsonb_build_object('attendance_status',r.attendance_status),jsonb_build_object('attendance_status',p_status));
 PERFORM public.append_security_audit('attendance_corrected','attendance_record',r.id::text);
END $$;
DO $$ DECLARE f regprocedure; BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('op_valid_form_answers','op_internal_submit_form','op_submit_form','op_rate_hit','op_digest_equal','op_lock_attendance_window','op_can_access_session','op_enqueue_attendance_confirmation','op_create_qr','op_revoke_qr','op_registration_guard','op_attendance_guard','op_protect_attendance_session','op_sync_phone_policy','op_issue_attendance_challenge','op_admit_attendance','op_correct_attendance') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner',f); END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.op_submit_form(uuid,integer,jsonb,uuid),public.op_issue_attendance_challenge(uuid,uuid,text,text,text,text,text,text,text,bigint,text,uuid),public.op_admit_attendance(uuid,text,jsonb,uuid,text,text,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.op_create_qr(uuid,timestamptz),public.op_revoke_qr(uuid),public.op_correct_attendance(uuid,text,text) TO authenticated;
CREATE FUNCTION public.op_register_event(p_event uuid,p_submission uuid,p_pass_hash text,p_ticket text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.events; s public.form_submissions; r public.event_registrations; result uuid; state text:='confirmed';
BEGIN
 PERFORM public.op_require_server();PERFORM pg_advisory_xact_lock(512006);
 SELECT * INTO e FROM public.events WHERE id=p_event FOR UPDATE;SELECT * INTO s FROM public.form_submissions WHERE id=p_submission;
 SELECT * INTO r FROM public.event_registrations WHERE submission_id=p_submission;
 IF r.id IS NOT NULL THEN IF r.event_id<>p_event OR r.checkin_pass_token_hash<>p_pass_hash OR r.ticket_reference<>p_ticket THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF; RETURN r.id; END IF;
 IF e.id IS NULL OR s.id IS NULL OR p_pass_hash IS NULL OR p_pass_hash !~ '^[a-f0-9]{64}$' OR p_ticket IS NULL OR p_ticket !~ '^[A-Z0-9]{8}$' OR e.ends_at<=statement_timestamp() THEN RAISE EXCEPTION 'REGISTRATION_INVALID' USING ERRCODE='23514'; END IF;
 IF e.capacity IS NOT NULL AND(SELECT count(*) FROM public.event_registrations WHERE event_id=e.id AND registration_status='confirmed' AND anonymized_at IS NULL)>=e.capacity THEN
  IF NOT e.waitlist_enabled THEN RAISE EXCEPTION 'EVENT_CAPACITY_REACHED' USING ERRCODE='23514'; END IF;state:='waitlisted';
 END IF;
 INSERT INTO public.event_registrations(event_id,submission_id,email,full_name,ticket_reference,checkin_pass_token_hash,pass_expires_at,registration_status)
 VALUES(e.id,s.id,s.submitter_email,s.submitter_name,p_ticket,p_pass_hash,least(e.ends_at+interval '24 hours',now()+interval '90 days'),state) RETURNING id INTO result;
 PERFORM public.append_security_audit('event_registered','event_registration',result::text);RETURN result;
END $$;
CREATE FUNCTION public.op_record_manual_attendance(p_session uuid,p_answers jsonb,p_idempotency uuid,p_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.event_sessions; r public.event_registrations; old public.attendance_records; answers jsonb; f public.forms; submission uuid; result uuid; who uuid:=public.security_user_id();
BEGIN
 IF NOT public.has_admin_permission('attendance.checkin') OR NOT public.op_can_access_session(p_session) THEN RAISE EXCEPTION 'MANUAL_ATTENDANCE_DENIED' USING ERRCODE='42501'; END IF;
 IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 10 AND 500 OR p_idempotency IS NULL THEN RAISE EXCEPTION 'MANUAL_REASON_REQUIRED' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(512006);SELECT * INTO s FROM public.event_sessions WHERE id=p_session FOR UPDATE;
 IF s.id IS NULL OR s.checkin_status='archived' THEN RAISE EXCEPTION 'ATTENDANCE_UNAVAILABLE' USING ERRCODE='23514'; END IF;
 IF(s.checkin_status<>'open' OR s.attendance_opens_at>statement_timestamp() OR greatest(s.attendance_closes_at,coalesce(s.attendance_override_until,s.attendance_closes_at))<statement_timestamp()) AND NOT public.has_admin_permission('attendance.override') THEN RAISE EXCEPTION 'ATTENDANCE_OVERRIDE_DENIED' USING ERRCODE='42501'; END IF;
 answers:=jsonb_set(jsonb_set(p_answers,'{email}',to_jsonb(lower(btrim(p_answers->>'email')))),'{full_name}',to_jsonb(btrim(p_answers->>'full_name')));
 SELECT * INTO old FROM public.attendance_records WHERE session_id=s.id AND idempotency_key=p_idempotency;
 IF old.id IS NOT NULL THEN IF old.custom_responses_json IS DISTINCT FROM answers OR old.checkin_source<>'officer_manual' THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF;RETURN old.id;END IF;
 SELECT * INTO r FROM public.event_registrations WHERE event_id=s.event_id AND email=answers->>'email' AND registration_status='confirmed' AND anonymized_at IS NULL FOR UPDATE;
 IF s.checkin_policy='registered_ticket_required' AND r.id IS NULL THEN RAISE EXCEPTION 'REGISTRATION_REQUIRED' USING ERRCODE='23514'; END IF;
 SELECT * INTO f FROM public.forms WHERE id=s.checkin_form_id FOR UPDATE;
 submission:=public.op_internal_submit_form(f.id,f.published_version,answers,p_idempotency);
 INSERT INTO public.attendance_records(session_id,registration_id,submission_id,full_name,email,phone_normalized,participant_type,custom_responses_json,identity_assurance,checkin_source,recorded_by,idempotency_key)
 VALUES(s.id,r.id,submission,answers->>'full_name',answers->>'email',nullif(answers->>'phone',''),'participant',answers,'officer_verified','officer_manual',who,p_idempotency) RETURNING id INTO result;
 INSERT INTO public.attendance_corrections(attendance_id,actor_id,correction_type,reason,after_json) VALUES(result,who,'manual_insert',p_reason,jsonb_build_object('attendance_status','present','checkin_source','officer_manual'));
 PERFORM public.op_enqueue_attendance_confirmation(result);
 PERFORM public.append_security_audit('attendance_manual','attendance_record',result::text);RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.op_register_event(uuid,uuid,text,text),public.op_record_manual_attendance(uuid,jsonb,uuid,text) FROM PUBLIC,anon,authenticated,service_role,projection_owner;
GRANT EXECUTE ON FUNCTION public.op_register_event(uuid,uuid,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.op_record_manual_attendance(uuid,jsonb,uuid,text) TO authenticated;
COMMIT;

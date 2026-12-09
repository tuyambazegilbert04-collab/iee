BEGIN;
SET LOCAL lock_timeout='5s';
-- One account-wide gate covers reservations, dispatch/reconciliation and rollover.
-- A previous-day unresolved unit is conservatively charged again on the new day.
CREATE FUNCTION public.op_mail_gate() RETURNS date LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date:=(statement_timestamp() AT TIME ZONE 'UTC')::date; a integer; b integer; c integer; u integer;
BEGIN
 PERFORM public.op_require_server(); PERFORM pg_advisory_xact_lock(512011);
 IF NOT EXISTS(SELECT 1 FROM public.email_daily_quota_ledger WHERE quota_date_utc=d) THEN
  SELECT count(*) FILTER(WHERE priority_tier='P0_CRITICAL'),count(*) FILTER(WHERE priority_tier='P1_TRANSACTIONAL'),count(*) FILTER(WHERE priority_tier IN ('P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER')),count(*) FILTER(WHERE reservation_state IN ('sending','unknown'))
   INTO a,b,c,u FROM public.email_outbox_queue WHERE quota_date_claimed<d AND reservation_state IN ('reserved','sending','unknown');
  IF a+b+c>300 THEN RAISE EXCEPTION 'QUOTA_RECONCILIATION_REQUIRED' USING ERRCODE='23514'; END IF;
  INSERT INTO public.email_daily_quota_ledger(quota_date_utc,p0_claimed,p1_claimed,p2_p3_claimed,unknown_in_flight) VALUES(d,a,b,c,u);
 END IF;
 PERFORM 1 FROM public.email_daily_quota_ledger WHERE quota_date_utc=d FOR UPDATE;
 RETURN d;
END $$;
CREATE FUNCTION public.op_claim_brevo_units(p_priority public.email_priority,p_count integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date; q public.email_daily_quota_ledger; total integer; ceiling integer;
BEGIN
 d:=public.op_mail_gate(); SELECT * INTO q FROM public.email_daily_quota_ledger WHERE quota_date_utc=d FOR UPDATE;
 IF p_count IS NULL OR p_count NOT BETWEEN 1 AND 300 OR p_priority IS NULL THEN RAISE EXCEPTION 'INVALID_QUOTA_UNITS' USING ERRCODE='23514'; END IF;
 total:=q.p0_claimed+q.p1_claimed+q.p2_p3_claimed;
 ceiling:=CASE WHEN p_priority='P0_CRITICAL' THEN q.provider_daily_limit WHEN p_priority='P1_TRANSACTIONAL' THEN q.standard_ceiling-greatest(0,q.p0_reserved-q.p0_claimed) ELSE q.standard_ceiling-greatest(0,q.p0_reserved-q.p0_claimed)-greatest(0,q.p1_reserved-q.p1_claimed) END;
 IF total+p_count>ceiling OR(p_priority IN ('P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER') AND q.p2_p3_claimed+p_count>q.p2_p3_cap) THEN RETURN false; END IF;
 UPDATE public.email_daily_quota_ledger SET p0_claimed=p0_claimed+CASE WHEN p_priority='P0_CRITICAL' THEN p_count ELSE 0 END,p1_claimed=p1_claimed+CASE WHEN p_priority='P1_TRANSACTIONAL' THEN p_count ELSE 0 END,p2_p3_claimed=p2_p3_claimed+CASE WHEN p_priority IN ('P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER') THEN p_count ELSE 0 END,updated_at=now() WHERE quota_date_utc=d;
 RETURN true;
END $$;
CREATE FUNCTION public.op_reserve_delivery_envelope(p_envelope text,p_action text,p_template uuid,p_recipients jsonb,p_priority public.email_priority,p_class text,p_expires timestamptz DEFAULT NULL,p_channel text DEFAULT 'app_outbox') RETURNS jsonb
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
   IF existing.idempotency_key<>r->>'key' OR existing.template_version_id<>p_template OR existing.provider_action<>p_action OR existing.priority_tier<>p_priority OR existing.credential_class<>p_class OR existing.channel_kind<>p_channel OR existing.expires_at IS DISTINCT FROM p_expires OR existing.recipient_email IS DISTINCT FROM r->>'email' THEN RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH' USING ERRCODE='23514'; END IF;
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
-- Generic workers cannot claim auth/OTP; their trusted in-memory caller supplies ID.
CREATE FUNCTION public.op_begin_delivery(p_id uuid,p_inline boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date; q public.email_outbox_queue; lease uuid:=gen_random_uuid();
BEGIN
 d:=public.op_mail_gate(); SELECT * INTO q FROM public.email_outbox_queue WHERE id=p_id FOR UPDATE;
 IF q.id IS NULL THEN RETURN jsonb_build_object('status','NOT_FOUND'); END IF;
 IF q.reservation_state='accepted' THEN RETURN jsonb_build_object('status','ACCEPTED'); END IF;
 IF q.reservation_state IN ('sending','unknown') THEN RETURN jsonb_build_object('status','PENDING_RECONCILIATION'); END IF;
 IF q.reservation_state<>'reserved' THEN RETURN jsonb_build_object('status','DENIED'); END IF;
 IF q.quota_date_claimed IS NULL THEN
  IF q.credential_class<>'none' OR q.provider_action<>'application_transaction' THEN RAISE EXCEPTION 'UNFUNDED_DELIVERY_INVALID' USING ERRCODE='23514'; END IF;
  IF public.op_reserve_delivery_envelope(q.envelope_key,q.provider_action,q.template_version_id,jsonb_build_array(jsonb_build_object('key',q.idempotency_key,'email',q.recipient_email)),q.priority_tier,q.credential_class,q.expires_at,q.channel_kind)->>'status'='QUOTA_EXHAUSTED' THEN RETURN jsonb_build_object('status','QUOTA_EXHAUSTED'); END IF;
 END IF;
 IF q.credential_class IN ('auth','attendance_otp') AND NOT p_inline THEN RETURN jsonb_build_object('status','INLINE_REQUIRED'); END IF;
 IF q.scheduled_for>now() OR q.next_attempt_at>now() THEN RETURN jsonb_build_object('status','NOT_DUE'); END IF;
 IF q.expires_at<=now() THEN
  UPDATE public.email_outbox_queue SET reservation_state='expired',queue_status='expired_skipped',credential_payload_ciphertext=NULL WHERE id=q.id;
  RETURN jsonb_build_object('status','EXPIRED');
 END IF;
 IF q.recipient_email IS NOT NULL AND EXISTS(SELECT 1 FROM public.email_suppressions WHERE email=q.recipient_email) THEN
  UPDATE public.email_outbox_queue SET reservation_state='proven_not_sent',queue_status='suppressed_skipped',credential_payload_ciphertext=NULL WHERE id=q.id;
  RETURN jsonb_build_object('status','SUPPRESSED');
 END IF;
 -- Prior-day unresolved rows were carried when today's ledger was initialized.
 UPDATE public.email_outbox_queue SET quota_date_claimed=d,reservation_state='sending',queue_status='processing',lease_token=lease,locked_until=now()+interval '2 minutes',attempt_count=attempt_count+1 WHERE id=q.id;
 RETURN jsonb_build_object('status','SEND','id',q.id,'lease',lease,'quota_date',d);
END $$;
CREATE FUNCTION public.op_record_delivery(p_id uuid,p_lease uuid,p_outcome text,p_message_id text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.email_outbox_queue; d date;
BEGIN
 d:=public.op_mail_gate(); SELECT * INTO q FROM public.email_outbox_queue WHERE id=p_id FOR UPDATE;
 IF q.id IS NULL OR q.lease_token IS DISTINCT FROM p_lease OR p_outcome NOT IN ('accepted','unknown','proven_not_sent') THEN RAISE EXCEPTION 'INVALID_DELIVERY_RESULT' USING ERRCODE='42501'; END IF;
 IF q.reservation_state='accepted' THEN RETURN 'ACCEPTED'; END IF;
 IF q.reservation_state NOT IN ('sending','unknown') THEN RAISE EXCEPTION 'INVALID_DELIVERY_STATE' USING ERRCODE='23514'; END IF;
 IF p_message_id IS NOT NULL AND (length(p_message_id)>256 OR p_message_id !~ '^[A-Za-z0-9<>@._:+-]+$') THEN RAISE EXCEPTION 'INVALID_PROVIDER_METADATA' USING ERRCODE='23514'; END IF;
 UPDATE public.email_outbox_queue SET reservation_state=p_outcome,queue_status=CASE p_outcome WHEN 'accepted' THEN 'accepted_by_provider' WHEN 'unknown' THEN 'unknown_pending_reconcile' ELSE 'dead_letter' END,
 provider_message_id=p_message_id,sent_at=CASE WHEN p_outcome='accepted' THEN now() ELSE NULL END,locked_until=NULL,credential_payload_ciphertext=CASE WHEN p_outcome IN ('accepted','proven_not_sent') THEN NULL ELSE credential_payload_ciphertext END,last_error=CASE WHEN p_outcome='unknown' THEN 'PROVIDER_OUTCOME_UNKNOWN' ELSE NULL END WHERE id=q.id;
 UPDATE public.email_daily_quota_ledger SET unknown_in_flight=(SELECT count(*) FROM public.email_outbox_queue WHERE reservation_state='unknown' AND quota_date_claimed=d),updated_at=now() WHERE quota_date_utc=d;
 PERFORM public.append_security_audit('delivery_'||p_outcome,'email_outbox',q.id::text);
 RETURN upper(p_outcome);
END $$;
-- Auth/OTP unknowns are never retried automatically. Stale sending leases remain
-- charged and block resend even if no worker result was recorded.
CREATE FUNCTION public.op_delivery_webhook(p_id uuid,p_message_id text,p_state text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.email_outbox_queue;
BEGIN
 PERFORM public.op_require_server(); SELECT * INTO q FROM public.email_outbox_queue WHERE id=p_id FOR UPDATE;
 IF q.id IS NULL OR q.reservation_state<>'accepted' OR q.provider_message_id IS DISTINCT FROM p_message_id OR p_state NOT IN ('delivered','soft_bounced','hard_bounced') THEN RAISE EXCEPTION 'INVALID_DELIVERY_EVENT' USING ERRCODE='23514'; END IF;
 IF q.queue_status IN ('delivered','hard_bounced') THEN RETURN; END IF;
 UPDATE public.email_outbox_queue SET queue_status=p_state WHERE id=q.id;
 IF p_state='hard_bounced' AND q.recipient_email IS NOT NULL THEN INSERT INTO public.email_suppressions(email,reason) VALUES(q.recipient_email,'hard_bounce') ON CONFLICT(email) DO NOTHING; END IF;
END $$;
DO $$ DECLARE f regprocedure; BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('op_mail_gate','op_claim_brevo_units','op_reserve_delivery_envelope','op_begin_delivery','op_record_delivery','op_delivery_webhook') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner',f); END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.op_reserve_delivery_envelope(text,text,uuid,jsonb,public.email_priority,text,timestamptz,text),public.op_begin_delivery(uuid,boolean),public.op_record_delivery(uuid,uuid,text,text),public.op_delivery_webhook(uuid,text,text) TO service_role;
COMMIT;

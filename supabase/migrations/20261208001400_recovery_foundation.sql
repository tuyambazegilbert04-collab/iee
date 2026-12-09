BEGIN;
SET LOCAL lock_timeout='5s';
-- Dedicated non-login SQL capabilities, never assignable to browser/API roles.
CREATE ROLE privacy_executor NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE recovery_executor NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE migration_executor NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO privacy_executor,recovery_executor,migration_executor;
DO $$ BEGIN EXECUTE format('GRANT privacy_executor,recovery_executor,migration_executor TO %I WITH SET TRUE',current_user);END $$;
CREATE TABLE public.communication_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text NOT NULL UNIQUE CHECK(email=lower(btrim(email)) AND length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 full_name text NOT NULL CHECK(length(btrim(full_name)) BETWEEN 2 AND 160),campus_or_college text,
 marketing_consent_status text NOT NULL DEFAULT 'none' CHECK(marketing_consent_status IN ('none','pending_double_opt_in','opted_in','unsubscribed')),
 topic_preferences jsonb NOT NULL DEFAULT '{"events":true,"news":true,"opportunities":true}' CHECK(jsonb_typeof(topic_preferences)='object'),
 double_opt_in_token_hash text UNIQUE CHECK(double_opt_in_token_hash ~ '^[a-f0-9]{64}$'),double_opt_in_expires_at timestamptz,
 preference_token_hash text NOT NULL UNIQUE CHECK(preference_token_hash ~ '^[a-f0-9]{64}$'),consent_source text,consent_recorded_at timestamptz,last_engaged_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.internal_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),recipient_user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
 dedupe_key text UNIQUE,severity text NOT NULL DEFAULT 'info' CHECK(severity IN ('info','warning','critical')),
 category text NOT NULL,title text NOT NULL,body text NOT NULL,action_href text,
 read_at timestamptz,expires_at timestamptz NOT NULL DEFAULT(now()+interval '90 days'),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.pii_erasure_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),target_manifest jsonb NOT NULL CHECK(jsonb_typeof(target_manifest)='array' AND pg_column_size(target_manifest)<=1048576),
 manifest_sha256 text NOT NULL CHECK(manifest_sha256 ~ '^[a-f0-9]{64}$'),policy_version text NOT NULL CHECK(policy_version='erasure-v1'),effective_before timestamptz NOT NULL,
 erasure_reason text NOT NULL CHECK(erasure_reason IN ('retention_expiry','subject_erasure_request')),
 state text NOT NULL CHECK(state IN ('prepared','journaled','applied')),journal_sequence bigint UNIQUE CHECK(journal_sequence>0),journal_commit_sha text,journal_receipt_signature text,
 prepared_at timestamptz NOT NULL DEFAULT now(),journaled_at timestamptz,applied_at timestamptz,
 CHECK(state='prepared' OR(journal_sequence IS NOT NULL AND journal_commit_sha IS NOT NULL AND journal_receipt_signature IS NOT NULL))
);
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['communication_contacts','internal_notifications','pii_erasure_ledger'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',t);
  EXECUTE format('CREATE TRIGGER immutable_id BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id()',t);
 END LOOP;
END $$;
CREATE FUNCTION public.recovery_require(p_mode text DEFAULT 'privacy') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actual text:=coalesce(nullif(current_setting('role',true),'none'),session_user);
BEGIN
 IF actual NOT IN ('postgres','supabase_admin','recovery_executor') AND NOT(p_mode='privacy' AND actual='privacy_executor') AND NOT(p_mode='migration' AND actual='migration_executor') THEN RAISE EXCEPTION 'RECOVERY_IDENTITY_REQUIRED' USING ERRCODE='42501';END IF;
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN RAISE EXCEPTION 'RECOVERY_RETRY_READ_COMMITTED' USING ERRCODE='40001';END IF;
END $$;
-- Internal operational state, not an additional public-domain table. Database
-- CONNECT is revoked before import; the driver sets this flag before any release.
CREATE SCHEMA recovery_runtime;
REVOKE ALL ON SCHEMA recovery_runtime FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor;
CREATE TABLE recovery_runtime.control(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),is_isolated boolean NOT NULL DEFAULT false);
INSERT INTO recovery_runtime.control(singleton,is_isolated) VALUES(true,false);
ALTER TABLE recovery_runtime.control ENABLE ROW LEVEL SECURITY;
ALTER TABLE recovery_runtime.control FORCE ROW LEVEL SECURITY;
REVOKE ALL ON recovery_runtime.control FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor;
CREATE FUNCTION public.recovery_isolated() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT is_isolated FROM recovery_runtime.control WHERE singleton),true)
$$;
CREATE FUNCTION public.recovery_set_isolation(p_isolated boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.recovery_require('recovery');
 IF p_isolated IS NULL THEN RAISE EXCEPTION 'RECOVERY_STATE_INVALID' USING ERRCODE='23514';END IF;
 UPDATE recovery_runtime.control SET is_isolated=p_isolated WHERE singleton;
 IF NOT FOUND THEN RAISE EXCEPTION 'RECOVERY_STATE_MISSING' USING ERRCODE='23514';END IF;
END $$;
CREATE FUNCTION public.recovery_gate() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(94112822);PERFORM pg_advisory_xact_lock(512006);PERFORM pg_advisory_xact_lock(512011);PERFORM pg_advisory_xact_lock(512014);
END $$;
CREATE FUNCTION public.recovery_manifest_valid(m jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE t jsonb;k text;
BEGIN
 IF jsonb_typeof(m) IS DISTINCT FROM 'array' OR jsonb_array_length(m) NOT BETWEEN 1 AND 10000 OR octet_length(m::text)>1048576 THEN RETURN false;END IF;
 FOR t IN SELECT value FROM jsonb_array_elements(m) LOOP
  IF jsonb_typeof(t)<>'object' OR NOT(t ?& ARRAY['table','pk','mask']) OR(t-ARRAY['table','pk','mask'])<>'{}' OR t->>'mask' NOT IN ('pii-v1','mail-body-v1') OR jsonb_typeof(t->'pk')<>'object' THEN RETURN false;END IF;
  k:=t->>'table';
  IF t->>'mask'='mail-body-v1' AND k<>'public.email_outbox_queue' THEN RETURN false;END IF;
  IF k IN ('public.form_submissions','public.event_registrations','public.attendance_records','public.attendance_corrections','public.attendance_email_challenges','public.communication_contacts','public.internal_notifications','public.email_outbox_queue') THEN
   IF((t->'pk')-'id')<>'{}' OR coalesce(t#>>'{pk,id}','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN false;END IF;
  ELSIF k IN ('legacy_archive.contact_messages_raw','legacy_archive.events_raw','legacy_archive.updates_raw','legacy_archive.contact_messages_v0_table','legacy_archive.events_v0_table','legacy_archive.updates_v0_table') THEN
   IF((t->'pk')-'id')<>'{}' OR coalesce(t#>>'{pk,id}','') !~ '^-?[0-9]{1,19}$' THEN RETURN false;END IF;PERFORM(t#>>'{pk,id}')::bigint;
  ELSE RETURN false;END IF;
 END LOOP;
 RETURN(SELECT count(*)=count(DISTINCT value) FROM jsonb_array_elements(m));
EXCEPTION WHEN numeric_value_out_of_range OR invalid_text_representation THEN RETURN false;
END $$;
CREATE FUNCTION public.recovery_target_quarantined(p_table text,p_id text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.recovery_isolated() OR EXISTS(SELECT 1 FROM public.pii_erasure_ledger l WHERE l.state<>'applied' AND l.target_manifest @> jsonb_build_array(jsonb_build_object('table',p_table,'pk',jsonb_build_object('id',p_id))))
$$;
CREATE INDEX erasure_pending_targets ON public.pii_erasure_ledger USING gin(target_manifest) WHERE state<>'applied';
CREATE FUNCTION public.recovery_ledger_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'ERASURE_INTENT_IMMUTABLE' USING ERRCODE='42501';END IF;
 IF(to_jsonb(NEW)-ARRAY['state','journal_sequence','journal_commit_sha','journal_receipt_signature','journaled_at','applied_at']) IS DISTINCT FROM(to_jsonb(OLD)-ARRAY['state','journal_sequence','journal_commit_sha','journal_receipt_signature','journaled_at','applied_at']) OR
 (OLD.state='applied' AND NEW IS DISTINCT FROM OLD) OR(OLD.state='journaled' AND NEW.state NOT IN ('journaled','applied')) OR(OLD.state='prepared' AND NEW.state NOT IN ('prepared','journaled')) OR
 (OLD.state<>'prepared' AND(NEW.journal_sequence,NEW.journal_commit_sha,NEW.journal_receipt_signature,NEW.journaled_at) IS DISTINCT FROM(OLD.journal_sequence,OLD.journal_commit_sha,OLD.journal_receipt_signature,OLD.journaled_at)) THEN RAISE EXCEPTION 'ERASURE_INTENT_IMMUTABLE' USING ERRCODE='42501';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recovery_ledger_immutable BEFORE UPDATE OR DELETE ON public.pii_erasure_ledger FOR EACH ROW EXECUTE FUNCTION public.recovery_ledger_immutable();
-- Queue uncertainty must remain charged after privacy scrubbing. Retention is not
-- evidence that a provider call was never sent.
DO $$ DECLARE c text;BEGIN
 SELECT conname INTO STRICT c FROM pg_constraint WHERE conrelid='public.email_outbox_queue'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%credential_payload_ciphertext IS NOT NULL%' AND pg_get_constraintdef(oid) LIKE '%registration_pass%';
 EXECUTE format('ALTER TABLE public.email_outbox_queue DROP CONSTRAINT %I',c);
END $$;
ALTER TABLE public.email_outbox_queue ADD CONSTRAINT registration_pass_payload_or_scrubbed CHECK(credential_class<>'registration_pass' OR(credential_payload_ciphertext IS NOT NULL AND credential_key_version IS NOT NULL AND expires_at IS NOT NULL) OR reservation_state IN ('accepted','expired','proven_not_sent') OR pii_scrubbed_at IS NOT NULL);
-- Non-PII request digest makes preparation retries exact even after redaction.
ALTER TABLE public.pii_erasure_ledger ADD COLUMN scope_sha256 text NOT NULL CHECK(scope_sha256 ~ '^[a-f0-9]{64}$');
CREATE FUNCTION public.recovery_prepare_erasure(p_operation uuid,p_scope jsonb,p_effective timestamptz,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.pii_erasure_ledger;scope_digest text;emails text[];subs uuid[];regs uuid[];att uuid[];m jsonb;field text;ids jsonb;v jsonb;
BEGIN
 PERFORM public.recovery_require();PERFORM public.recovery_gate();
 IF p_operation IS NULL OR p_effective IS NULL OR p_effective>statement_timestamp() OR p_reason NOT IN ('subject_erasure_request','retention_expiry') OR p_reason IS NULL OR jsonb_typeof(p_scope) IS DISTINCT FROM 'object' OR octet_length(p_scope::text)>65536 OR p_scope='{}' THEN RAISE EXCEPTION 'INVALID_ERASURE_SCOPE' USING ERRCODE='23514';END IF;
 FOR field,ids IN SELECT key,value FROM jsonb_each(p_scope) LOOP
  IF field NOT IN ('submission_ids','registration_ids','attendance_ids','contact_ids','notification_ids','outbox_ids','outbox_body_ids','legacy_contact_ids','legacy_event_ids','legacy_update_ids') OR jsonb_typeof(ids)<>'array' OR jsonb_array_length(ids)>256 THEN RAISE EXCEPTION 'INVALID_ERASURE_SCOPE' USING ERRCODE='23514';END IF;
  FOR v IN SELECT value FROM jsonb_array_elements(ids) LOOP
   IF jsonb_typeof(v)<>'string' THEN RAISE EXCEPTION 'INVALID_ERASURE_KEY' USING ERRCODE='23514';END IF;
   IF field LIKE 'legacy_%' THEN PERFORM(v#>>'{}')::bigint;ELSE PERFORM(v#>>'{}')::uuid;END IF;
  END LOOP;
 END LOOP;
 scope_digest:=encode(extensions.digest(p_scope::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.pii_erasure_ledger WHERE id=p_operation FOR UPDATE;
 IF FOUND THEN
  IF prior.scope_sha256<>scope_digest OR prior.effective_before<>p_effective OR prior.erasure_reason<>p_reason THEN RAISE EXCEPTION 'ERASURE_OPERATION_CONFLICT' USING ERRCODE='23514';END IF;
  RETURN jsonb_build_object('id',prior.id,'manifest_text',prior.target_manifest::text,'manifest_sha256',prior.manifest_sha256,'scope_sha256',scope_digest,'policy_version',prior.policy_version,'effective_before',prior.effective_before,'reason',prior.erasure_reason,'state',prior.state);
 END IF;
 SELECT array_agg(DISTINCT email) INTO emails FROM(
  SELECT submitter_email email FROM public.form_submissions WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'submission_ids','[]'))) AND submitted_at<=p_effective
  UNION SELECT email FROM public.event_registrations WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'registration_ids','[]'))) AND registered_at<=p_effective
  UNION SELECT email FROM public.attendance_records WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'attendance_ids','[]'))) AND checked_in_at<=p_effective
  UNION SELECT email FROM public.communication_contacts WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'contact_ids','[]'))) AND created_at<=p_effective
  UNION SELECT lower(btrim(payload->>'email')) FROM legacy_archive.contact_messages_raw WHERE legacy_id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'legacy_contact_ids','[]')))
 )q WHERE email IS NOT NULL;
 SELECT array_agg(id) INTO subs FROM public.form_submissions s WHERE submitted_at<=p_effective AND(submitter_email=ANY(emails) OR id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'submission_ids','[]'))) OR id IN(SELECT submission_id FROM public.event_registrations WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'registration_ids','[]')))) OR id IN(SELECT submission_id FROM public.attendance_records WHERE id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'attendance_ids','[]')))));
 SELECT array_agg(id) INTO regs FROM public.event_registrations WHERE registered_at<=p_effective AND(email=ANY(emails) OR submission_id=ANY(subs) OR id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'registration_ids','[]'))));
 SELECT array_agg(id) INTO att FROM public.attendance_records WHERE checked_in_at<=p_effective AND(email=ANY(emails) OR submission_id=ANY(subs) OR registration_id=ANY(regs) OR id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'attendance_ids','[]'))));
 SELECT jsonb_agg(DISTINCT target ORDER BY target) INTO m FROM(
  SELECT jsonb_build_object('table','public.form_submissions','pk',jsonb_build_object('id',id::text),'mask','pii-v1') target FROM unnest(subs)id
  UNION ALL SELECT jsonb_build_object('table','public.event_registrations','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM unnest(regs)id
  UNION ALL SELECT jsonb_build_object('table','public.attendance_records','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM unnest(att)id
  UNION ALL SELECT jsonb_build_object('table','public.attendance_corrections','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM public.attendance_corrections WHERE attendance_id=ANY(att)
  UNION ALL SELECT jsonb_build_object('table','public.attendance_email_challenges','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM public.attendance_email_challenges WHERE registration_id=ANY(regs)
  UNION ALL SELECT jsonb_build_object('table','public.communication_contacts','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM public.communication_contacts WHERE created_at<=p_effective AND(email=ANY(emails) OR id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'contact_ids','[]'))))
  UNION ALL SELECT jsonb_build_object('table','public.email_outbox_queue','pk',jsonb_build_object('id',id::text),'mask','pii-v1') FROM public.email_outbox_queue WHERE created_at<=p_effective AND(recipient_email=ANY(emails) OR id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'outbox_ids','[]'))))
  UNION ALL SELECT jsonb_build_object('table','public.email_outbox_queue','pk',jsonb_build_object('id',id::text),'mask','mail-body-v1') FROM public.email_outbox_queue WHERE created_at<=p_effective AND id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'outbox_body_ids','[]'))) AND NOT coalesce(recipient_email=ANY(coalesce(emails,ARRAY[]::text[])),false) AND id::text NOT IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'outbox_ids','[]')))
  UNION ALL SELECT jsonb_build_object('table','public.internal_notifications','pk',jsonb_build_object('id',n.id::text),'mask','pii-v1') FROM public.internal_notifications n WHERE created_at<=p_effective AND(id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'notification_ids','[]'))) OR recipient_user_id IN(SELECT id FROM public.user_profiles WHERE email=ANY(emails)) OR EXISTS(SELECT 1 FROM unnest(subs)k WHERE position(k::text in coalesce(n.action_href,''))>0))
  UNION ALL SELECT jsonb_build_object('table','legacy_archive.'||kind||suffix,'pk',jsonb_build_object('id',r.legacy_id::text),'mask','pii-v1') FROM(
   SELECT 'contact_messages' kind,legacy_id FROM legacy_archive.contact_messages_raw r WHERE lower(btrim(payload->>'email'))=ANY(emails) OR legacy_id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'legacy_contact_ids','[]'))) OR legacy_id IN(SELECT legacy_bigint_id FROM legacy_archive.id_mappings WHERE legacy_table='contact_messages' AND target_uuid=ANY(subs))
   UNION ALL SELECT 'events',legacy_id FROM legacy_archive.events_raw WHERE legacy_id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'legacy_event_ids','[]')))
   UNION ALL SELECT 'updates',legacy_id FROM legacy_archive.updates_raw WHERE legacy_id::text IN(SELECT value FROM jsonb_array_elements_text(coalesce(p_scope->'legacy_update_ids','[]')))
  )r CROSS JOIN unnest(ARRAY['_raw','_v0_table'])suffix WHERE suffix='_raw' OR to_regclass('legacy_archive.'||kind||suffix) IS NOT NULL
 )targets;
 IF NOT public.recovery_manifest_valid(m) THEN RAISE EXCEPTION 'EMPTY_OR_UNSUPPORTED_ERASURE_PLAN' USING ERRCODE='23514';END IF;
 INSERT INTO public.pii_erasure_ledger(id,target_manifest,manifest_sha256,scope_sha256,policy_version,effective_before,erasure_reason,state) VALUES(p_operation,m,encode(extensions.digest(m::text,'sha256'),'hex'),scope_digest,'erasure-v1',p_effective,p_reason,'prepared') RETURNING * INTO prior;
 RETURN jsonb_build_object('id',prior.id,'manifest_text',prior.target_manifest::text,'manifest_sha256',prior.manifest_sha256,'scope_sha256',scope_digest,'policy_version',prior.policy_version,'effective_before',prior.effective_before,'reason',prior.erasure_reason,'state',prior.state);
END $$;
CREATE FUNCTION public.recovery_context_matches(p_table text,p_id text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE op uuid;
BEGIN
 op:=nullif(current_setting('app.erasure_operation',true),'')::uuid;
 RETURN EXISTS(SELECT 1 FROM public.pii_erasure_ledger WHERE id=op AND state IN ('journaled','applied') AND target_manifest @> jsonb_build_array(jsonb_build_object('table',p_table,'pk',jsonb_build_object('id',p_id))));
EXCEPTION WHEN invalid_text_representation THEN RETURN false;END $$;
CREATE FUNCTION public.recovery_guard_pii() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j jsonb;oldj jsonb;id_text text;destructive boolean:=false;privileged boolean;
BEGIN
 IF TG_OP='DELETE' THEN j:=to_jsonb(OLD);ELSE j:=to_jsonb(NEW);END IF;
 id_text:=coalesce(j->>'id',j->>'legacy_id');
 privileged:=coalesce(nullif(current_setting('role',true),'none'),session_user) IN ('postgres','supabase_admin','privacy_executor','recovery_executor');
 IF public.recovery_target_quarantined(TG_TABLE_SCHEMA||'.'||TG_TABLE_NAME,id_text) AND NOT privileged THEN RAISE EXCEPTION 'PII_ERASURE_PENDING' USING ERRCODE='42501';END IF;
 IF TG_OP='INSERT' AND TG_TABLE_NAME='attendance_corrections' AND public.recovery_target_quarantined('public.attendance_records',j->>'attendance_id') AND NOT privileged THEN RAISE EXCEPTION 'PII_ERASURE_PENDING' USING ERRCODE='42501';END IF;
 IF TG_OP='INSERT' AND TG_TABLE_NAME='attendance_records' AND(public.recovery_target_quarantined('public.event_registrations',j->>'registration_id') OR public.recovery_target_quarantined('public.form_submissions',j->>'submission_id')) AND NOT privileged THEN RAISE EXCEPTION 'PII_ERASURE_PENDING' USING ERRCODE='42501';END IF;
 IF TG_OP='DELETE' THEN destructive:=true;
 ELSIF TG_OP='UPDATE' THEN
  oldj:=to_jsonb(OLD);
  destructive:=(j ? 'anonymized_at' AND j->>'anonymized_at' IS NOT NULL AND oldj->>'anonymized_at' IS NULL) OR(TG_TABLE_SCHEMA='legacy_archive' AND j IS DISTINCT FROM oldj);
 END IF;
 IF destructive AND NOT public.recovery_context_matches(TG_TABLE_SCHEMA||'.'||TG_TABLE_NAME,id_text) THEN RAISE EXCEPTION 'DURABLE_ERASURE_RECEIPT_REQUIRED' USING ERRCODE='42501';END IF;
 IF TG_OP='DELETE' THEN RETURN OLD;END IF;RETURN NEW;
END $$;
DO $$ DECLARE t text;original text;BEGIN
 FOREACH t IN ARRAY ARRAY['form_submissions','event_registrations','attendance_records','attendance_corrections','attendance_email_challenges','communication_contacts','internal_notifications','email_outbox_queue'] LOOP
  EXECUTE format('CREATE TRIGGER recovery_pii_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.recovery_guard_pii()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
  EXECUTE format('CREATE TRIGGER recovery_legacy_guard BEFORE UPDATE OR DELETE ON legacy_archive.%I FOR EACH ROW EXECUTE FUNCTION public.recovery_guard_pii()',t||'_raw');
  original:=t||'_v0_table';IF to_regclass('legacy_archive.'||original) IS NOT NULL THEN EXECUTE format('CREATE TRIGGER recovery_legacy_guard BEFORE UPDATE OR DELETE ON legacy_archive.%I FOR EACH ROW EXECUTE FUNCTION public.recovery_guard_pii()',original);END IF;
 END LOOP;
END $$;
-- Restrictive read gates cover public projections and staff table reads. These
-- do not pretend PostgreSQL superuser access is a public authorization boundary.
DO $$ DECLARE t record;BEGIN
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='id' AND NOT attisdropped) LOOP
  EXECUTE format('CREATE POLICY recovery_read_gate ON public.%I AS RESTRICTIVE FOR SELECT TO anon,authenticated,projection_owner USING (NOT public.recovery_isolated())',t.relname);
 END LOOP;
END $$;
CREATE FUNCTION public.recovery_import_intent(p_operation uuid,p_manifest jsonb,p_digest text,p_scope_digest text,p_policy text,p_effective timestamptz,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.pii_erasure_ledger;
BEGIN
 PERFORM public.recovery_require('recovery');PERFORM public.recovery_gate();
 IF p_policy IS DISTINCT FROM 'erasure-v1' OR NOT public.recovery_manifest_valid(p_manifest) OR p_digest IS DISTINCT FROM encode(extensions.digest(p_manifest::text,'sha256'),'hex') OR p_scope_digest IS NULL OR p_scope_digest !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'UNVERIFIED_RECOVERY_INTENT' USING ERRCODE='23514';END IF;
 SELECT * INTO l FROM public.pii_erasure_ledger WHERE id=p_operation FOR UPDATE;
 IF FOUND THEN
  IF(l.manifest_sha256,l.scope_sha256,l.policy_version,l.effective_before,l.erasure_reason) IS DISTINCT FROM(p_digest,p_scope_digest,p_policy,p_effective,p_reason) THEN RAISE EXCEPTION 'ERASURE_OPERATION_CONFLICT' USING ERRCODE='23514';END IF;RETURN;
 END IF;
 INSERT INTO public.pii_erasure_ledger(id,target_manifest,manifest_sha256,scope_sha256,policy_version,effective_before,erasure_reason,state) VALUES(p_operation,p_manifest,p_digest,p_scope_digest,p_policy,p_effective,p_reason,'prepared');
END $$;
-- Trusted recovery driver verifies Ed25519 entry/head signatures, chain, current
-- independent checkpoint and durable CAS acknowledgement BEFORE this SQL call.
-- Only dedicated NOLOGIN SQL capabilities may pass that verified receipt.
CREATE FUNCTION public.recovery_apply_erasure(p_operation uuid,p_receipt jsonb,p_replay boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.pii_erasure_ledger;t jsonb;k text;u uuid;b bigint;redacted_payload jsonb;c record;assignment text;receipt_time timestamptz:=statement_timestamp();
BEGIN
 PERFORM public.recovery_require();PERFORM public.recovery_gate();
 SELECT * INTO l FROM public.pii_erasure_ledger WHERE id=p_operation FOR UPDATE;
 IF l.id IS NULL OR jsonb_typeof(p_receipt) IS DISTINCT FROM 'object' OR(p_receipt-ARRAY['operation_id','manifest_sha256','sequence','commit_sha','signature','policy_version'])<>'{}' OR p_receipt->>'operation_id' IS DISTINCT FROM p_operation::text OR p_receipt->>'manifest_sha256' IS DISTINCT FROM l.manifest_sha256 OR p_receipt->>'policy_version' IS DISTINCT FROM l.policy_version OR coalesce(p_receipt->>'sequence','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_receipt->>'commit_sha','') !~ '^([a-f0-9]{40}|[a-f0-9]{64})$' OR coalesce(p_receipt->>'signature','') !~ '^[A-Za-z0-9+/]{86}==$' THEN RAISE EXCEPTION 'DURABLE_ERASURE_RECEIPT_REQUIRED' USING ERRCODE='42501';END IF;
 IF l.state<>'prepared' THEN
  IF(l.journal_sequence,l.journal_commit_sha,l.journal_receipt_signature) IS DISTINCT FROM((p_receipt->>'sequence')::bigint,p_receipt->>'commit_sha',p_receipt->>'signature') THEN RAISE EXCEPTION 'ERASURE_RECEIPT_CONFLICT' USING ERRCODE='23514';END IF;
  IF l.state='applied' AND NOT p_replay THEN RETURN;END IF;
 ELSE
  UPDATE public.pii_erasure_ledger SET state='journaled',journal_sequence=(p_receipt->>'sequence')::bigint,journal_commit_sha=p_receipt->>'commit_sha',journal_receipt_signature=p_receipt->>'signature',journaled_at=receipt_time WHERE id=l.id;
 END IF;
 PERFORM set_config('app.erasure_operation',p_operation::text,true);
 FOR t IN SELECT value FROM jsonb_array_elements(l.target_manifest) ORDER BY value->>'table',value#>>'{pk,id}' LOOP
  k:=t->>'table';
  IF t->>'mask'='mail-body-v1' AND k<>'public.email_outbox_queue' THEN RAISE EXCEPTION 'UNKNOWN_ERASURE_POLICY' USING ERRCODE='23514';END IF;
  IF k LIKE 'public.%' THEN
   u:=(t#>>'{pk,id}')::uuid;
   CASE k
    WHEN 'public.form_submissions' THEN UPDATE public.form_submissions SET submitter_name='[REDACTED]',submitter_email=NULL,responses_json='{}',reviewer_notes=NULL,campus_or_college=NULL,inquiry_category=NULL,anonymized_at=coalesce(anonymized_at,receipt_time) WHERE id=u;
    WHEN 'public.event_registrations' THEN UPDATE public.event_registrations SET full_name='[REDACTED]',email=NULL,campus_or_college=NULL,ticket_reference='erased:'||id::text,checkin_pass_token_hash=encode(extensions.digest('erased:'||id::text,'sha256'),'hex'),pass_generation=pass_generation+1,pass_revoked_at=receipt_time,anonymized_at=coalesce(anonymized_at,receipt_time) WHERE id=u AND anonymized_at IS NULL;
    WHEN 'public.attendance_records' THEN UPDATE public.attendance_records SET full_name='[REDACTED]',email=NULL,phone_normalized=NULL,campus_or_college=NULL,academic_department=NULL,academic_program=NULL,year_of_study=NULL,key_takeaway=NULL,feedback=NULL,custom_responses_json='{}',anonymized_at=coalesce(anonymized_at,receipt_time) WHERE id=u;
    WHEN 'public.attendance_corrections' THEN UPDATE public.attendance_corrections SET reason='[REDACTED]',before_json='{"redacted_fields":["participant_data"]}',after_json='{"redacted_fields":["participant_data"]}',pii_redacted_at=coalesce(pii_redacted_at,receipt_time) WHERE id=u;
    WHEN 'public.attendance_email_challenges' THEN UPDATE public.attendance_email_challenges SET code_hash=encode(extensions.digest('erased:'||id::text,'sha256'),'hex'),superseded_at=receipt_time WHERE id=u;
    WHEN 'public.communication_contacts' THEN DELETE FROM public.communication_contacts WHERE id=u;
    WHEN 'public.internal_notifications' THEN UPDATE public.internal_notifications SET title='[REDACTED]',body='[REDACTED]',action_href=NULL WHERE id=u;
    WHEN 'public.email_outbox_queue' THEN
     IF t->>'mask'='mail-body-v1' THEN UPDATE public.email_outbox_queue SET rendered_html=NULL,rendered_text=NULL WHERE id=u;
     ELSE UPDATE public.email_outbox_queue SET recipient_email=NULL,recipient_name=NULL,subject='[REDACTED]',rendered_html=NULL,rendered_text=NULL,reply_to_email=NULL,headers_json='{}',credential_payload_ciphertext=NULL,pii_scrubbed_at=receipt_time,reservation_state=CASE WHEN reservation_state IN ('sending','unknown') THEN 'unknown' WHEN reservation_state='accepted' THEN 'accepted' ELSE 'expired' END,queue_status=CASE WHEN reservation_state IN ('sending','unknown') THEN 'unknown_pending_reconcile' WHEN reservation_state='accepted' THEN queue_status ELSE 'expired_skipped' END,lease_token=gen_random_uuid(),locked_until=NULL,last_error='ERASURE_RECONCILIATION_REQUIRED' WHERE id=u AND(pii_scrubbed_at IS NULL OR recipient_email IS NOT NULL OR recipient_name IS NOT NULL OR rendered_html IS NOT NULL OR credential_payload_ciphertext IS NOT NULL);END IF;
    ELSE RAISE EXCEPTION 'UNKNOWN_ERASURE_POLICY' USING ERRCODE='23514';
   END CASE;
  ELSE
   b:=(t#>>'{pk,id}')::bigint;
   IF k IN ('legacy_archive.contact_messages_raw','legacy_archive.events_raw','legacy_archive.updates_raw') THEN
    redacted_payload:=jsonb_build_object('id',b,'erased',true);
    CASE k
     WHEN 'legacy_archive.contact_messages_raw' THEN UPDATE legacy_archive.contact_messages_raw SET payload=redacted_payload,payload_sha256=encode(extensions.digest(redacted_payload::text,'sha256'),'hex') WHERE legacy_id=b;
     WHEN 'legacy_archive.events_raw' THEN UPDATE legacy_archive.events_raw SET payload=redacted_payload,payload_sha256=encode(extensions.digest(redacted_payload::text,'sha256'),'hex') WHERE legacy_id=b;
     WHEN 'legacy_archive.updates_raw' THEN UPDATE legacy_archive.updates_raw SET payload=redacted_payload,payload_sha256=encode(extensions.digest(redacted_payload::text,'sha256'),'hex') WHERE legacy_id=b;
    END CASE;
   ELSIF k IN ('legacy_archive.contact_messages_v0_table','legacy_archive.events_v0_table','legacy_archive.updates_v0_table') THEN
    IF to_regclass(k) IS NULL THEN RAISE EXCEPTION 'UNKNOWN_LEGACY_RECOVERY_SHAPE' USING ERRCODE='23514';END IF;
    assignment:='';
    FOR c IN SELECT attname,atttypid,attnotnull FROM pg_attribute WHERE attrelid=to_regclass(k) AND attnum>0 AND NOT attisdropped AND attname NOT IN ('id','created_at') ORDER BY attnum LOOP
     assignment:=assignment||CASE WHEN assignment='' THEN '' ELSE ',' END||format('%I=',c.attname);
     IF NOT c.attnotnull THEN assignment:=assignment||'NULL';
     ELSIF c.atttypid IN ('text'::regtype,'varchar'::regtype,'bpchar'::regtype,'extensions.citext'::regtype) THEN assignment:=assignment||quote_literal('[REDACTED]');
     ELSIF c.atttypid IN ('json'::regtype,'jsonb'::regtype) THEN assignment:=assignment||quote_literal('{}');
     ELSIF c.atttypid IN ('int2'::regtype,'int4'::regtype,'int8'::regtype,'numeric'::regtype) THEN assignment:=assignment||'0';
     ELSIF c.atttypid='bool'::regtype THEN assignment:=assignment||'false';
     ELSE RAISE EXCEPTION 'UNKNOWN_LEGACY_RECOVERY_SHAPE' USING ERRCODE='23514';END IF;
    END LOOP;
    IF assignment<>'' THEN EXECUTE format('UPDATE %s SET %s WHERE id=$1',k,assignment) USING b;END IF;
   ELSE RAISE EXCEPTION 'UNKNOWN_ERASURE_POLICY' USING ERRCODE='23514';END IF;
  END IF;
 END LOOP;
 UPDATE public.pii_erasure_ledger SET state='applied',applied_at=receipt_time WHERE id=l.id AND state<>'applied';
 PERFORM set_config('app.erasure_operation','',true);
 IF l.state<>'applied' THEN PERFORM public.append_security_audit('journaled_erasure_applied','pii_erasure_ledger',l.id::text);END IF;
END $$;
CREATE FUNCTION public.migration_classify_legacy(p_table text,p_id bigint,p_classification text,p_target_table text DEFAULT NULL,p_target uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m legacy_archive.id_mappings;payload_hash text;actual_hash text;
BEGIN
 PERFORM public.recovery_require('migration');PERFORM public.recovery_gate();
 IF p_table NOT IN ('contact_messages','events','updates') OR p_classification NOT IN ('known_dev_fixture','migrated_record') OR(p_classification='known_dev_fixture' AND(p_target IS NOT NULL OR p_target_table IS NOT NULL)) OR(p_classification='migrated_record' AND(p_target IS NULL OR p_target_table IS NULL)) THEN RAISE EXCEPTION 'INVALID_CLASSIFIED_MIGRATION' USING ERRCODE='23514';END IF;
 SELECT * INTO m FROM legacy_archive.id_mappings WHERE legacy_table=p_table AND legacy_bigint_id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'LEGACY_KEY_NOT_PRESERVED' USING ERRCODE='23503';END IF;
 IF m.classification IS NOT NULL THEN
  IF(m.classification,m.target_table,m.target_uuid) IS DISTINCT FROM(p_classification,p_target_table,p_target) THEN RAISE EXCEPTION 'LEGACY_MAPPING_CONFLICT' USING ERRCODE='23514';END IF;RETURN m.target_uuid;
 END IF;
 CASE p_table
  WHEN 'contact_messages' THEN SELECT payload_sha256,encode(extensions.digest(payload::text,'sha256'),'hex') INTO payload_hash,actual_hash FROM legacy_archive.contact_messages_raw WHERE legacy_id=p_id FOR SHARE;
  WHEN 'events' THEN SELECT payload_sha256,encode(extensions.digest(payload::text,'sha256'),'hex') INTO payload_hash,actual_hash FROM legacy_archive.events_raw WHERE legacy_id=p_id FOR SHARE;
  WHEN 'updates' THEN SELECT payload_sha256,encode(extensions.digest(payload::text,'sha256'),'hex') INTO payload_hash,actual_hash FROM legacy_archive.updates_raw WHERE legacy_id=p_id FOR SHARE;
 END CASE;
 IF payload_hash IS NULL OR payload_hash<>actual_hash THEN RAISE EXCEPTION 'LEGACY_RECONCILIATION_FAILED' USING ERRCODE='23514';END IF;
 IF p_classification='migrated_record' THEN
  IF p_table='contact_messages' AND p_target_table='form_submissions' THEN PERFORM 1 FROM public.form_submissions WHERE id=p_target AND anonymized_at IS NULL FOR KEY SHARE;
  ELSIF p_table='events' AND p_target_table='events' THEN PERFORM 1 FROM public.events WHERE id=p_target AND publication_status='draft' AND published_at IS NULL FOR KEY SHARE;
  ELSIF p_table='updates' AND p_target_table='news_articles' THEN PERFORM 1 FROM public.news_articles WHERE id=p_target AND publication_status='draft' AND published_at IS NULL FOR KEY SHARE;
  ELSE RAISE EXCEPTION 'INVALID_LEGACY_TARGET' USING ERRCODE='23514';END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'VERIFIED_DRAFT_TARGET_REQUIRED' USING ERRCODE='23503';END IF;
 END IF;
 UPDATE legacy_archive.id_mappings SET classification=p_classification,target_table=p_target_table,target_uuid=p_target WHERE legacy_table=p_table AND legacy_bigint_id=p_id;
 PERFORM public.append_security_audit('legacy_classified','legacy_mapping',p_table||':'||p_id::text);RETURN p_target;
END $$;
CREATE FUNCTION public.migration_backfill_contact(p_id bigint,p_form uuid,p_version integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE raw jsonb;f public.forms;schema_doc jsonb;answers jsonb;result uuid;mapping legacy_archive.id_mappings;
BEGIN
 PERFORM public.recovery_require('migration');PERFORM public.recovery_gate();
 SELECT * INTO mapping FROM legacy_archive.id_mappings WHERE legacy_table='contact_messages' AND legacy_bigint_id=p_id FOR UPDATE;
 IF mapping.classification IS NOT NULL THEN
  IF mapping.classification<>'migrated_record' OR mapping.target_table<>'form_submissions' OR NOT EXISTS(SELECT 1 FROM public.form_submissions WHERE id=mapping.target_uuid AND form_id=p_form AND form_version=p_version) THEN RAISE EXCEPTION 'LEGACY_MAPPING_CONFLICT' USING ERRCODE='23514';END IF;RETURN mapping.target_uuid;
 END IF;
 SELECT payload INTO raw FROM legacy_archive.contact_messages_raw WHERE legacy_id=p_id FOR SHARE;
 SELECT * INTO f FROM public.forms WHERE id=p_form FOR SHARE;
 SELECT schema_json INTO schema_doc FROM public.form_versions WHERE form_id=p_form AND version=p_version;
 answers:=jsonb_build_object('full_name',btrim(raw->>'name'),'email',lower(btrim(raw->>'email')),'message',raw->>'message');
 IF raw IS NULL OR f.id IS NULL OR f.form_purpose<>'contact_inquiry' OR NOT coalesce(public.op_valid_form_answers(schema_doc,answers),false) THEN RAISE EXCEPTION 'LEGACY_NORMALIZATION_REQUIRES_REVIEW' USING ERRCODE='23514';END IF;
 INSERT INTO public.form_submissions(form_id,form_version,submitter_email,submitter_name,responses_json,submitted_at,retention_expires_at)
 VALUES(f.id,p_version,answers->>'email',answers->>'full_name',answers,(raw->>'created_at')::timestamptz,(raw->>'created_at')::timestamptz+interval '24 months') RETURNING id INTO result;
 PERFORM public.migration_classify_legacy('contact_messages',p_id,'migrated_record','form_submissions',result);RETURN result;
END $$;
CREATE FUNCTION public.migration_reconcile_legacy() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE kind text;missing bigint;bad bigint;report jsonb:='{}';n bigint;
BEGIN
 PERFORM public.recovery_require('migration');PERFORM public.recovery_gate();
 FOREACH kind IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
  EXECUTE format('SELECT count(*),count(*) FILTER(WHERE payload_sha256<>encode(extensions.digest(payload::text,''sha256''),''hex'')) FROM legacy_archive.%I',kind||'_raw') INTO n,bad;
  EXECUTE format('SELECT count(*) FROM legacy_archive.%I r FULL JOIN legacy_archive.id_mappings m ON m.legacy_table=$1 AND m.legacy_bigint_id=r.legacy_id WHERE (m.legacy_table=$1 OR m.legacy_table IS NULL) AND(r.legacy_id IS NULL OR m.legacy_bigint_id IS NULL)',kind||'_raw') INTO missing USING kind;
  IF missing<>0 OR bad<>0 THEN RAISE EXCEPTION 'LEGACY_RECONCILIATION_FAILED' USING ERRCODE='23514';END IF;
  IF to_regclass('legacy_archive.'||kind||'_v0_table') IS NOT NULL THEN
   EXECUTE format('SELECT count(*) FROM legacy_archive.%I r FULL JOIN legacy_archive.%I o ON r.legacy_id=o.id WHERE r.legacy_id IS NULL OR o.id IS NULL',kind||'_raw',kind||'_v0_table') INTO missing;
   EXECUTE format('SELECT count(*) FROM legacy_archive.%I r JOIN legacy_archive.%I o ON r.legacy_id=o.id WHERE (NOT(r.payload ? ''erased'') AND r.payload_sha256<>encode(extensions.digest(to_jsonb(o)::text,''sha256''),''hex'')) OR(r.payload ? ''erased'' AND EXISTS(SELECT 1 FROM jsonb_each(to_jsonb(o)-ARRAY[''id'',''created_at'']) e WHERE e.value NOT IN (''null''::jsonb,''"[REDACTED]"''::jsonb,''0''::jsonb,''false''::jsonb,''{}''::jsonb)))',kind||'_raw',kind||'_v0_table') INTO bad;
   IF missing<>0 OR bad<>0 THEN RAISE EXCEPTION 'LEGACY_ORIGINAL_RECONCILIATION_FAILED' USING ERRCODE='23514';END IF;
  END IF;
  report:=report||jsonb_build_object(kind,jsonb_build_object('preserved_rows',n,'unclassified',(SELECT count(*) FROM legacy_archive.id_mappings WHERE legacy_table=kind AND classification IS NULL)));
 END LOOP;RETURN report;
END $$;
-- Restore reconciliation invalidates proof capabilities and makes old delivery
-- reservations uncertain rather than granting any blind retry/refund.
CREATE FUNCTION public.recovery_invalidate_restored_capabilities() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.recovery_require('recovery');PERFORM public.recovery_gate();
 IF NOT public.recovery_isolated() THEN RAISE EXCEPTION 'RESTORE_NOT_ISOLATED' USING ERRCODE='42501';END IF;
 UPDATE public.session_qr_tokens SET revoked_at=coalesce(revoked_at,now()),revoke_reason='Recovery invalidation';
 UPDATE public.event_registrations SET pass_revoked_at=coalesce(pass_revoked_at,now());
 UPDATE public.attendance_email_challenges SET superseded_at=coalesce(superseded_at,now());
 UPDATE public.email_outbox_queue SET reservation_state=CASE WHEN quota_date_claimed IS NOT NULL AND reservation_state IN ('reserved','sending','unknown') THEN 'unknown' WHEN reservation_state='accepted' THEN 'accepted' ELSE 'expired' END,
 queue_status=CASE WHEN quota_date_claimed IS NOT NULL AND reservation_state IN ('reserved','sending','unknown') THEN 'unknown_pending_reconcile' WHEN reservation_state='accepted' THEN queue_status ELSE 'expired_skipped' END,
 lease_token=gen_random_uuid(),locked_until=NULL,credential_payload_ciphertext=NULL,pii_scrubbed_at=coalesce(pii_scrubbed_at,now()),last_error='RECOVERY_RECONCILIATION_REQUIRED' WHERE last_error IS DISTINCT FROM 'RECOVERY_RECONCILIATION_REQUIRED';
END $$;
CREATE FUNCTION public.recovery_retention_scope(p_asof timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 PERFORM public.recovery_require();
 IF p_asof IS NULL OR p_asof>statement_timestamp() THEN RAISE EXCEPTION 'INVALID_RETENTION_CUTOFF' USING ERRCODE='23514';END IF;
 result:=jsonb_build_object(
  'submission_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.form_submissions WHERE anonymized_at IS NULL AND least(retention_expires_at,submitted_at+interval '24 months',coalesce(resolved_at+interval '12 months','infinity'))<=p_asof),'[]'),
  'registration_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.event_registrations WHERE anonymized_at IS NULL AND registered_at+interval '24 months'<=p_asof),'[]'),
  'attendance_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.attendance_records WHERE anonymized_at IS NULL AND checked_in_at+interval '24 months'<=p_asof),'[]'),
  'notification_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.internal_notifications WHERE expires_at<=p_asof AND(body<>'[REDACTED]' OR title<>'[REDACTED]')),'[]'),
  'outbox_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.email_outbox_queue WHERE created_at+interval '90 days'<=p_asof AND pii_scrubbed_at IS NULL),'[]'),
  'outbox_body_ids',coalesce((SELECT jsonb_agg(id::text) FROM public.email_outbox_queue WHERE created_at+interval '30 days'<=p_asof AND created_at+interval '90 days'>p_asof AND(rendered_html IS NOT NULL OR rendered_text IS NOT NULL)),'[]'),
  'legacy_contact_ids',coalesce((SELECT jsonb_agg(legacy_id::text) FROM legacy_archive.contact_messages_raw WHERE NOT(payload ? 'erased') AND(payload->>'created_at')::timestamptz+interval '24 months'<=p_asof),'[]'));
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO result FROM jsonb_each(result) WHERE jsonb_array_length(value)>0;
 RETURN result;
END $$;
CREATE FUNCTION public.recovery_anchor_retention() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.retention_expires_at:=least(NEW.retention_expires_at,NEW.submitted_at+interval '24 months',coalesce(NEW.resolved_at+interval '12 months','infinity'));
 RETURN NEW;
END $$;
CREATE TRIGGER recovery_anchor_retention BEFORE INSERT OR UPDATE OF review_status,resolved_at,retention_expires_at ON public.form_submissions FOR EACH ROW EXECUTE FUNCTION public.recovery_anchor_retention();
CREATE OR REPLACE FUNCTION public.get_staff_submission(p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.has_admin_permission('contact.view_pii') THEN RAISE EXCEPTION 'PII MFA permission required' USING ERRCODE='42501';END IF;
 IF public.recovery_target_quarantined('public.form_submissions',p_id::text) THEN RAISE EXCEPTION 'PII_ERASURE_PENDING' USING ERRCODE='42501';END IF;
 SELECT to_jsonb(s) INTO result FROM public.form_submissions s WHERE id=p_id;
 PERFORM public.append_security_audit('pii.submission_viewed','form_submission',p_id::text);RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.op_begin_delivery(p_id uuid,p_inline boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d date; q public.email_outbox_queue; lease uuid:=gen_random_uuid();
BEGIN
 PERFORM public.op_require_server();IF public.recovery_isolated() THEN RETURN jsonb_build_object('status','RECOVERY_QUARANTINED');END IF;
 d:=public.op_mail_gate(); SELECT * INTO q FROM public.email_outbox_queue WHERE id=p_id FOR UPDATE;
 IF q.id IS NOT NULL AND public.recovery_target_quarantined('public.email_outbox_queue',q.id::text) THEN RETURN jsonb_build_object('status','ERASURE_PENDING');END IF;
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
DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND(p.proname LIKE 'recovery\_%' ESCAPE '\' OR p.proname LIKE 'migration\_%' ESCAPE '\') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',f);END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.recovery_isolated() TO anon,authenticated,projection_owner;
GRANT EXECUTE ON FUNCTION public.recovery_prepare_erasure(uuid,jsonb,timestamptz,text),public.recovery_apply_erasure(uuid,jsonb,boolean),public.recovery_retention_scope(timestamptz) TO privacy_executor,recovery_executor;
GRANT EXECUTE ON FUNCTION public.recovery_set_isolation(boolean),public.recovery_import_intent(uuid,jsonb,text,text,text,timestamptz,text),public.recovery_invalidate_restored_capabilities() TO recovery_executor;
GRANT EXECUTE ON FUNCTION public.migration_classify_legacy(text,bigint,text,text,uuid),public.migration_backfill_contact(bigint,uuid,integer),public.migration_reconcile_legacy() TO migration_executor,recovery_executor;
COMMIT;

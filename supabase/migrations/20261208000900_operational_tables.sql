-- Phase 5.2D: approved operational inventory and necessary real FK prerequisites.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TABLE public.communication_campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
 campaign_kind text NOT NULL CHECK(campaign_kind IN ('direct_1to1','segment_batch','scheduled_newsletter')),
 template_version_id uuid NOT NULL REFERENCES public.email_template_versions(id) ON DELETE RESTRICT,
 segment_filter_json jsonb NOT NULL CHECK(jsonb_typeof(segment_filter_json)='object'),
 priority_tier public.email_priority NOT NULL DEFAULT 'P3_CAMPAIGN_NEWSLETTER',
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','scheduled','sending','paused_quota','completed','cancelled')),
 scheduled_for timestamptz, total_recipients integer NOT NULL DEFAULT 0 CHECK(total_recipients>=0),
 sent_count integer NOT NULL DEFAULT 0 CHECK(sent_count>=0), delivered_count integer NOT NULL DEFAULT 0 CHECK(delivered_count>=0), failed_count integer NOT NULL DEFAULT 0 CHECK(failed_count>=0),
 related_submission_id uuid REFERENCES public.form_submissions(id) ON DELETE SET NULL,
 created_by uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
 approved_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE public.automation_workflows (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, is_enabled boolean NOT NULL DEFAULT false,
 trigger_type text NOT NULL CHECK(trigger_type IN ('form.submitted','event_registration.confirmed','event_registration.waitlisted','attendance.checked_in','event.offset_minutes','submission.status_changed','system.quota_threshold_crossed')),
 conditions_json jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(conditions_json)='object'),
 offset_minutes integer NOT NULL DEFAULT 0 CHECK(offset_minutes BETWEEN -43200 AND 43200),
 action_type text NOT NULL CHECK(action_type IN ('send_approved_template_version','notify_admin_role','route_submission_queue')),
 template_version_id uuid REFERENCES public.email_template_versions(id) ON DELETE RESTRICT,
 target_role public.admin_role, route_reviewer_id uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 updated_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(action_type<>'send_approved_template_version' OR template_version_id IS NOT NULL)
);
CREATE TABLE public.automation_executions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_id uuid NOT NULL REFERENCES public.automation_workflows(id) ON DELETE CASCADE,
 correlation_key text NOT NULL CHECK(length(correlation_key) BETWEEN 1 AND 256), due_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','processing','completed','cancelled','failed')),
 outbox_item_id uuid, last_error text, executed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(workflow_id,correlation_key)
);
CREATE TABLE public.email_suppressions (
 email text PRIMARY KEY CHECK(email=lower(btrim(email)) AND length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 reason text NOT NULL CHECK(reason IN ('hard_bounce','spam_complaint','manual_block')), provider_event_id text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.session_qr_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'), token_prefix text NOT NULL CHECK(length(token_prefix) BETWEEN 1 AND 12),
 token_mode text NOT NULL DEFAULT 'static_window' CHECK(token_mode IN ('static_window','rotating_projector')),
 rotation_interval_seconds smallint CHECK(rotation_interval_seconds BETWEEN 30 AND 600), rotation_secret_encrypted text,
 expires_at timestamptz NOT NULL, revoked_at timestamptz, revoked_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL, revoke_reason text,
 created_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK(expires_at>created_at)
);
CREATE TABLE public.event_registrations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 submission_id uuid NOT NULL UNIQUE REFERENCES public.form_submissions(id) ON DELETE RESTRICT,
 email text, full_name text NOT NULL CHECK(length(btrim(full_name)) BETWEEN 2 AND 180), campus_or_college text,
 registration_status text NOT NULL DEFAULT 'confirmed' CHECK(registration_status IN ('confirmed','waitlisted','cancelled','declined')),
 ticket_reference text NOT NULL UNIQUE, checkin_pass_token_hash text NOT NULL UNIQUE CHECK(checkin_pass_token_hash ~ '^[a-f0-9]{64}$'),
 pass_generation bigint NOT NULL DEFAULT 1 CHECK(pass_generation>0), pass_issued_at timestamptz NOT NULL DEFAULT now(), pass_expires_at timestamptz NOT NULL,
 pass_revoked_at timestamptz, accommodation_note_redacted_at timestamptz, anonymized_at timestamptz,
 registered_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(anonymized_at IS NOT NULL OR email IS NOT NULL), CHECK(email IS NULL OR (email=lower(btrim(email)) AND length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
 CHECK(pass_expires_at>pass_issued_at), UNIQUE(event_id,id)
);
CREATE UNIQUE INDEX registration_active_email ON public.event_registrations(event_id,email) WHERE registration_status IN ('confirmed','waitlisted') AND anonymized_at IS NULL;
CREATE TABLE public.attendance_email_challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE CASCADE,
 registration_id uuid NOT NULL REFERENCES public.event_registrations(id) ON DELETE CASCADE,
 code_hash text NOT NULL CHECK(code_hash ~ '^[a-f0-9]{64}$'), key_version text NOT NULL CHECK(length(key_version) BETWEEN 1 AND 64),
 purpose text NOT NULL DEFAULT 'attendance_checkin' CHECK(purpose='attendance_checkin'), generation bigint NOT NULL CHECK(generation>0),
 superseded_at timestamptz, delivery_key text NOT NULL UNIQUE CHECK(delivery_key ~ '^[a-f0-9]{64}$'), flow_token_hash text NOT NULL UNIQUE CHECK(flow_token_hash ~ '^[a-f0-9]{64}$'),
 attempt_count smallint NOT NULL DEFAULT 0 CHECK(attempt_count BETWEEN 0 AND 5), expires_at timestamptz NOT NULL DEFAULT(now()+interval '10 minutes'),
 consumed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), CHECK(expires_at>created_at AND expires_at<=created_at+interval '10 minutes'),
 UNIQUE(session_id,registration_id,generation)
);
CREATE TABLE public.attendance_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid NOT NULL REFERENCES public.event_sessions(id) ON DELETE RESTRICT,
 event_id uuid, registration_id uuid, submission_id uuid UNIQUE REFERENCES public.form_submissions(id) ON DELETE RESTRICT,
 qr_token_id uuid REFERENCES public.session_qr_tokens(id) ON DELETE SET NULL,
 full_name text NOT NULL CHECK(length(btrim(full_name)) BETWEEN 2 AND 180), email text,
 enforce_phone_uniqueness boolean NOT NULL DEFAULT false, phone_normalized text CHECK(phone_normalized ~ '^\+?[0-9]{7,18}$'),
 participant_type text NOT NULL, campus_or_college text, academic_department text, academic_program text, year_of_study text,
 key_takeaway text, feedback text, custom_responses_json jsonb CHECK(pg_column_size(custom_responses_json)<=65536),
 identity_assurance text NOT NULL CHECK(identity_assurance IN ('ticket_verified','email_otp_verified','officer_verified','self_asserted_walkin')),
 attendance_status text NOT NULL DEFAULT 'present' CHECK(attendance_status IN ('present','excused','voided')),
 checkin_source text NOT NULL CHECK(checkin_source IN ('public_qr','officer_manual')), recorded_by uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
 idempotency_key uuid, checked_in_at timestamptz NOT NULL DEFAULT now(), anonymized_at timestamptz,
 FOREIGN KEY(session_id,event_id) REFERENCES public.event_sessions(id,event_id),
 FOREIGN KEY(event_id,registration_id) REFERENCES public.event_registrations(event_id,id),
 CHECK(registration_id IS NULL OR(event_id IS NOT NULL AND identity_assurance IN ('ticket_verified','email_otp_verified','officer_verified'))),
 CHECK(anonymized_at IS NOT NULL OR email IS NOT NULL),
 CHECK(email IS NULL OR(email=lower(btrim(email)) AND length(email) BETWEEN 5 AND 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
 CHECK(NOT enforce_phone_uniqueness OR anonymized_at IS NOT NULL OR phone_normalized IS NOT NULL)
);
CREATE UNIQUE INDEX attendance_unique_active_email_idx ON public.attendance_records(session_id,email) WHERE attendance_status='present' AND anonymized_at IS NULL;
CREATE UNIQUE INDEX attendance_unique_active_phone_idx ON public.attendance_records(session_id,phone_normalized) WHERE attendance_status='present' AND enforce_phone_uniqueness AND phone_normalized IS NOT NULL AND anonymized_at IS NULL;
CREATE UNIQUE INDEX attendance_idempotency_idx ON public.attendance_records(session_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE TABLE public.attendance_corrections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), attendance_id uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
 correction_type text NOT NULL CHECK(correction_type IN ('manual_insert','field_edit','status_void','status_restore','retention_redaction')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 10 AND 500), before_json jsonb, after_json jsonb NOT NULL,
 pii_redacted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.email_daily_quota_ledger (
 quota_date_utc date PRIMARY KEY DEFAULT((now() AT TIME ZONE 'UTC')::date), provider_daily_limit smallint NOT NULL DEFAULT 300 CHECK(provider_daily_limit>0),
 standard_ceiling smallint NOT NULL DEFAULT 290, p0_reserved smallint NOT NULL DEFAULT 50 CHECK(p0_reserved>=0), p1_reserved smallint NOT NULL DEFAULT 100 CHECK(p1_reserved>=0), p2_p3_cap smallint NOT NULL DEFAULT 140 CHECK(p2_p3_cap>=0),
 p0_claimed smallint NOT NULL DEFAULT 0 CHECK(p0_claimed>=0), p1_claimed smallint NOT NULL DEFAULT 0 CHECK(p1_claimed>=0), p2_p3_claimed smallint NOT NULL DEFAULT 0 CHECK(p2_p3_claimed>=0),
 unknown_in_flight smallint NOT NULL DEFAULT 0 CHECK(unknown_in_flight>=0), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(standard_ceiling BETWEEN 1 AND provider_daily_limit), CHECK(p0_claimed+p1_claimed+p2_p3_claimed<=provider_daily_limit),
 CHECK(unknown_in_flight<=p0_claimed+p1_claimed+p2_p3_claimed)
);
CREATE TABLE public.email_outbox_queue (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quota_date_claimed date REFERENCES public.email_daily_quota_ledger(quota_date_utc),
 envelope_key text NOT NULL CHECK(envelope_key ~ '^[a-f0-9]{64}$'), recipient_ordinal smallint NOT NULL CHECK(recipient_ordinal>0), provider_action text,
 reservation_state text NOT NULL CHECK(reservation_state IN ('reserved','sending','accepted','unknown','proven_not_sent','expired')),
 credential_class text NOT NULL DEFAULT 'none' CHECK(credential_class IN ('none','auth','attendance_otp','registration_pass')),
 credential_payload_ciphertext text, credential_key_version text,
 channel_kind text NOT NULL DEFAULT 'app_outbox' CHECK(channel_kind IN ('auth_hook_audit','test_preview','app_outbox')),
 campaign_id uuid REFERENCES public.communication_campaigns(id) ON DELETE SET NULL,
 automation_execution_id uuid REFERENCES public.automation_executions(id) ON DELETE SET NULL,
 template_version_id uuid NOT NULL REFERENCES public.email_template_versions(id) ON DELETE RESTRICT, priority_tier public.email_priority NOT NULL,
 recipient_email text, recipient_name text, subject text NOT NULL, rendered_html text, rendered_text text,
 reply_to_email text, headers_json jsonb NOT NULL DEFAULT '{}' CHECK(headers_json='{}'::jsonb),
 idempotency_key text NOT NULL UNIQUE CHECK(idempotency_key ~ '^[a-f0-9]{64}$'),
 queue_status text NOT NULL DEFAULT 'queued' CHECK(queue_status IN ('queued','processing','unknown_pending_reconcile','accepted_by_provider','delivered','soft_bounced','hard_bounced','suppressed_skipped','expired_skipped','failed_retryable','dead_letter')),
 expires_at timestamptz, provider_message_id text, lease_token uuid, locked_until timestamptz,
 attempt_count smallint NOT NULL DEFAULT 0 CHECK(attempt_count>=0), max_attempts smallint NOT NULL DEFAULT 5 CHECK(max_attempts BETWEEN 1 AND 10),
 scheduled_for timestamptz NOT NULL DEFAULT now(), next_attempt_at timestamptz NOT NULL DEFAULT now(),
 last_error text, sent_at timestamptz, pii_scrubbed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(envelope_key,recipient_ordinal),
 CHECK(credential_class='none' OR(rendered_html IS NULL AND rendered_text IS NULL)),
 CHECK(credential_class NOT IN ('auth','attendance_otp') OR(recipient_email IS NULL AND recipient_name IS NULL AND rendered_html IS NULL AND rendered_text IS NULL AND credential_payload_ciphertext IS NULL)),
 CHECK(channel_kind<>'auth_hook_audit' OR(credential_class='auth' AND priority_tier='P0_CRITICAL' AND recipient_email IS NULL AND recipient_name IS NULL AND rendered_html IS NULL AND rendered_text IS NULL AND credential_payload_ciphertext IS NULL)),
 CHECK(credential_class<>'registration_pass' OR(credential_payload_ciphertext IS NOT NULL AND credential_key_version IS NOT NULL AND expires_at IS NOT NULL) OR reservation_state IN ('accepted','expired','proven_not_sent'))
);
ALTER TABLE public.automation_executions ADD FOREIGN KEY(outbox_item_id) REFERENCES public.email_outbox_queue(id) ON DELETE SET NULL;
CREATE TABLE public.media_deletion_queue (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), media_asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
 asset_version_id uuid NOT NULL REFERENCES public.media_asset_versions(id) ON DELETE CASCADE,
 imagekit_file_id text NOT NULL UNIQUE, imagekit_file_path text NOT NULL,
 reason text NOT NULL CHECK(reason IN ('manual_trash_purge','auto_unreferenced_orphan','obsolete_version_prune','abandoned_upload_168h')),
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','completed','failed_retryable','dead_letter')),
 lease_token uuid, locked_until timestamptz, attempt_count smallint NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 next_attempt_at timestamptz NOT NULL DEFAULT now(), last_error text, completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(media_asset_id,asset_version_id) REFERENCES public.media_asset_versions(media_asset_id,id)
);
CREATE TABLE public.api_rate_limits (
 scope_key text NOT NULL, client_hash text NOT NULL CHECK(client_hash ~ '^[a-f0-9]{64}$'),
 window_started_at timestamptz NOT NULL DEFAULT now(), hit_count integer NOT NULL DEFAULT 1 CHECK(hit_count>=0), PRIMARY KEY(scope_key,client_hash)
);
-- Deny by default, including trusted API service: writes go through bounded RPCs.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['communication_campaigns','automation_workflows','automation_executions','email_suppressions','session_qr_tokens','event_registrations','attendance_email_challenges','attendance_records','attendance_corrections','email_daily_quota_ledger','email_outbox_queue','media_deletion_queue','api_rate_limits'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role,projection_owner',t);
  IF t NOT IN ('email_suppressions','email_daily_quota_ledger','api_rate_limits') THEN
   EXECUTE format('CREATE TRIGGER immutable_id BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.immutable_row_id()',t);
  END IF;
 END LOOP;
END $$;
CREATE INDEX operational_outbox_dispatch ON public.email_outbox_queue(queue_status,next_attempt_at) WHERE reservation_state IN ('reserved','sending','unknown');
CREATE INDEX operational_outbox_day ON public.email_outbox_queue(quota_date_claimed,reservation_state);
CREATE INDEX operational_media_dispatch ON public.media_deletion_queue(status,next_attempt_at);
CREATE INDEX operational_challenge_lookup ON public.attendance_email_challenges(session_id,registration_id);
CREATE INDEX operational_attendance_registration ON public.attendance_records(event_id,registration_id);
CREATE INDEX operational_qr_session ON public.session_qr_tokens(session_id);
COMMIT;

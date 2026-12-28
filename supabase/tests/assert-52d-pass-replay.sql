BEGIN;
DO $$ DECLARE t uuid:=(SELECT id FROM operational_fixture.ids WHERE k='template_version'); recipients jsonb:='[{"key":"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","email":"replay@example.invalid","ciphertext":"synthetic-aead-A","key_version":"synthetic-key-1"}]'; r jsonb; again jsonb; send jsonb; target uuid; before_state text; after_state text; failed boolean; changed jsonb;
BEGIN
 r:=public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,recipients,'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');target:=(r#>>'{ids,0}')::uuid;
 again:=public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,recipients,'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');
 IF again->'ids'<>r->'ids' OR again->>'status'<>'EXISTING' THEN RAISE EXCEPTION 'Identical registration-pass replay rejected'; END IF;
 FOR changed IN SELECT jsonb_set(recipients,'{0,ciphertext}','"synthetic-aead-B"') UNION ALL SELECT jsonb_set(recipients,'{0,key_version}','"synthetic-key-2"') LOOP
  SELECT md5((SELECT jsonb_agg(to_jsonb(q) ORDER BY id)::text FROM public.email_outbox_queue q)||(SELECT jsonb_agg(to_jsonb(l) ORDER BY quota_date_utc)::text FROM public.email_daily_quota_ledger l)||(SELECT jsonb_agg(to_jsonb(a) ORDER BY id)::text FROM public.audit_activity_logs a)) INTO before_state;
  failed:=false;BEGIN PERFORM public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,changed,'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');
  EXCEPTION WHEN check_violation THEN IF SQLERRM<>'IDEMPOTENCY_PAYLOAD_MISMATCH' THEN RAISE; END IF;failed:=true;END;
  SELECT md5((SELECT jsonb_agg(to_jsonb(q) ORDER BY id)::text FROM public.email_outbox_queue q)||(SELECT jsonb_agg(to_jsonb(l) ORDER BY quota_date_utc)::text FROM public.email_daily_quota_ledger l)||(SELECT jsonb_agg(to_jsonb(a) ORDER BY id)::text FROM public.audit_activity_logs a)) INTO after_state;
  IF NOT failed OR before_state IS DISTINCT FROM after_state THEN RAISE EXCEPTION 'Conflicting encrypted payload accepted/mutated state'; END IF;
 END LOOP;
 -- Normal acceptance scrubs ciphertext; the fingerprint keeps replay identity.
 send:=public.op_begin_delivery(target);PERFORM public.op_record_delivery(target,(send->>'lease')::uuid,'accepted','synthetic-pass@provider.invalid');
 IF(SELECT credential_payload_ciphertext IS NOT NULL OR credential_payload_fingerprint IS NULL FROM public.email_outbox_queue WHERE id=target) THEN RAISE EXCEPTION 'Ciphertext retention/identity mismatch'; END IF;
 again:=public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,recipients,'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');IF again->'ids'<>r->'ids' THEN RAISE EXCEPTION 'Accepted identical replay failed'; END IF;
 failed:=false;BEGIN PERFORM public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,jsonb_set(recipients,'{0,ciphertext}','"synthetic-aead-B"'),'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'Accepted conflicting ciphertext replayed'; END IF;
 -- A genuinely new delivery generation/key gets a new envelope and reservation;
 -- the previous credential identity is never overwritten.
 changed:=jsonb_set(jsonb_set(jsonb_set(recipients,'{0,ciphertext}','"synthetic-aead-B"'),'{0,key_version}','"synthetic-key-2"'),'{0,key}',to_jsonb(repeat('f',64)));
 again:=public.op_reserve_delivery_envelope(repeat('c',64),'registration_pass',t,changed,'P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');IF again->>'status'<>'RESERVED' OR again->'ids'=r->'ids' THEN RAISE EXCEPTION 'Separate authorized delivery generation failed'; END IF;
END $$;
ROLLBACK;

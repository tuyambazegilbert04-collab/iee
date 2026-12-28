BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); f uuid:=(SELECT id FROM operational_fixture.ids WHERE k='walkin_form'); r jsonb; again jsonb; failed boolean:=false;
BEGIN
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64));IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'raw email claimed registration'; END IF;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"  Registered@Example.Invalid "}','50000000-0000-4000-8000-000000000001',repeat('e',64),repeat('f',64),repeat('b',64));
 IF r->>'status'<>'ADMITTED' THEN RAISE EXCEPTION 'valid pass rejected'; END IF;
 again:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}','50000000-0000-4000-8000-000000000001',repeat('e',64),repeat('f',64),repeat('b',64));IF again->>'id'<>r->>'id' OR again->>'status'<>'EXISTING' THEN RAISE EXCEPTION 'attendance retry duplicated'; END IF;
 IF(SELECT count(*) FROM public.attendance_records WHERE session_id=s)<>1 OR(SELECT identity_assurance<>'ticket_verified' OR email<>'registered@example.invalid' FROM public.attendance_records WHERE id=(r->>'id')::uuid) THEN RAISE EXCEPTION 'identity derived incorrectly'; END IF;
 BEGIN UPDATE public.event_sessions SET checkin_form_id=(SELECT id FROM operational_fixture.ids WHERE k='registration_form') WHERE id=s;EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'historical form reassigned'; END IF;
 UPDATE public.event_sessions SET checkin_status='closed' WHERE id=s;
 IF(SELECT count(*) FROM public.attendance_records WHERE session_id=s)<>1 THEN RAISE EXCEPTION 'closing lost history'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); challenge_id uuid:=gen_random_uuid(); v uuid:=(SELECT id FROM operational_fixture.ids WHERE k='template_version'); r jsonb; failed boolean:=false; tries integer;
BEGIN
 r:=public.op_issue_attendance_challenge(challenge_id,s,repeat('a',64),'registered@example.invalid',repeat('e',64),repeat('f',64),repeat('c',64),repeat('d',64),'test-key',1,repeat('7',64),v);IF r->>'status'<>'ISSUED' THEN RAISE EXCEPTION 'challenge issuance failed'; END IF;
 r:=public.op_issue_attendance_challenge(challenge_id,s,repeat('a',64),'registered@example.invalid',repeat('e',64),repeat('f',64),repeat('c',64),repeat('d',64),'test-key',1,repeat('7',64),v);IF r->>'status'<>'EXISTING' THEN RAISE EXCEPTION 'challenge issue retry duplicated'; END IF;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('0',64));IF r->>'status'<>'DENIED' OR(SELECT attempt_count<>1 FROM public.attendance_email_challenges WHERE id=challenge_id) THEN RAISE EXCEPTION 'wrong OTP failed without durable attempt'; END IF;
 SELECT hit_count INTO tries FROM public.api_rate_limits WHERE scope_key='otp_verify_email:'||s AND client_hash=repeat('e',64);IF tries<>1 THEN RAISE EXCEPTION 'invalid attempt rolled back'; END IF;
 -- Force the later attendance write to fail: correct proof must remain unused.
 UPDATE public.event_sessions SET duplicate_policy='prevent_by_email_and_phone' WHERE id=s;
 BEGIN PERFORM public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('c',64));EXCEPTION WHEN check_violation THEN failed:=true;END;
 IF NOT failed OR(SELECT consumed_at IS NOT NULL FROM public.attendance_email_challenges WHERE attendance_email_challenges.id=challenge_id) OR EXISTS(SELECT 1 FROM public.attendance_records WHERE session_id=s) THEN RAISE EXCEPTION 'failed admission consumed proof'; END IF;
 UPDATE public.event_sessions SET duplicate_policy='prevent_by_email' WHERE id=s;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}','50000000-0000-4000-8000-000000000002',repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('c',64));IF r->>'status'<>'ADMITTED' OR(SELECT consumed_at IS NULL FROM public.attendance_email_challenges WHERE attendance_email_challenges.id=challenge_id) THEN RAISE EXCEPTION 'OTP admission failed'; END IF;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('c',64));IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'OTP replay admitted'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); r jsonb; failed boolean:=false;
BEGIN
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Walkin One","email":"walkin1@example.invalid","phone":"250780000001"}',gen_random_uuid(),repeat('1',64),repeat('2',64));IF r->>'status'<>'ADMITTED' THEN RAISE EXCEPTION 'walkin one failed'; END IF;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Walkin Two","email":"walkin2@example.invalid","phone":"250780000001"}',gen_random_uuid(),repeat('3',64),repeat('2',64));IF r->>'status'<>'ADMITTED' THEN RAISE EXCEPTION 'optional shared phone denied'; END IF;
 BEGIN UPDATE public.event_sessions SET duplicate_policy='prevent_by_email_and_phone' WHERE id=s;EXCEPTION WHEN unique_violation THEN failed:=true;END;IF NOT failed OR(SELECT duplicate_policy<>'prevent_by_email' FROM public.event_sessions WHERE id=s) THEN RAISE EXCEPTION 'unsafe phone policy committed'; END IF;
 UPDATE public.session_qr_tokens SET revoked_at=now() WHERE session_id=s;
 failed:=false;BEGIN PERFORM public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Walkin Three","email":"walkin3@example.invalid"}',gen_random_uuid(),repeat('4',64),repeat('2',64));EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'revoked QR admitted'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); v uuid:=(SELECT id FROM operational_fixture.ids WHERE k='template_version'); ch uuid:=gen_random_uuid(); r jsonb; i integer; count_attempts integer;
BEGIN
 r:=public.op_issue_attendance_challenge(ch,s,repeat('a',64),'registered@example.invalid',repeat('e',64),repeat('f',64),repeat('c',64),repeat('d',64),'test-key',1,repeat('7',64),v);
 IF r->>'status'<>'ISSUED' THEN RAISE EXCEPTION 'issuance failed'; END IF;
 r:=public.op_issue_attendance_challenge(gen_random_uuid(),s,repeat('a',64),'registered@example.invalid',repeat('e',64),repeat('f',64),repeat('c',64),repeat('8',64),'test-key',2,repeat('8',64),v);
 IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'cooldown bypass'; END IF;
 FOR i IN 1..5 LOOP
  r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('0',64));
  IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'wrong code accepted'; END IF;
 END LOOP;
 SELECT attempt_count INTO count_attempts FROM public.attendance_email_challenges WHERE id=ch;IF count_attempts<>5 THEN RAISE EXCEPTION 'failed guesses not durable'; END IF;
 -- Replacement must not reset the cumulative verification budget.
 UPDATE public.api_rate_limits SET window_started_at=now()-interval '61 seconds' WHERE scope_key='otp_issue_60:'||s;
 r:=public.op_issue_attendance_challenge(gen_random_uuid(),s,repeat('a',64),'registered@example.invalid',repeat('e',64),repeat('f',64),repeat('c',64),repeat('8',64),'test-key',2,repeat('8',64),v);
 IF r->>'status'<>'ISSUED' OR(SELECT superseded_at IS NULL FROM public.attendance_email_challenges WHERE id=ch) THEN RAISE EXCEPTION 'new generation did not supersede'; END IF;
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('8',64),repeat('c',64));IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'replacement reset attempts'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); ch uuid:=gen_random_uuid(); r jsonb;
BEGIN
 INSERT INTO public.attendance_email_challenges(id,session_id,registration_id,code_hash,key_version,generation,delivery_key,flow_token_hash,created_at,expires_at) VALUES(ch,s,(SELECT id FROM operational_fixture.ids WHERE k='registration'),repeat('c',64),'test-key',1,repeat('7',64),repeat('d',64),now()-interval '11 minutes',now()-interval '1 minute');
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),NULL,repeat('d',64),repeat('c',64));IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'expired OTP accepted'; END IF;
 UPDATE public.event_registrations SET pass_generation=pass_generation+1,checkin_pass_token_hash=repeat('9',64) WHERE id=(SELECT id FROM operational_fixture.ids WHERE k='registration');
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),repeat('b',64));IF r->>'status'<>'DENIED' THEN RAISE EXCEPTION 'rotated pass accepted'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE f uuid:=(SELECT id FROM operational_fixture.ids WHERE k='registration_form'); e uuid:=(SELECT id FROM operational_fixture.ids WHERE k='event'); sub uuid; reg uuid; failed boolean:=false;
BEGIN
 sub:=public.op_submit_form(f,1,'{"full_name":"Capacity Person","email":"capacity@example.invalid"}',gen_random_uuid());
 UPDATE public.events SET capacity=1,waitlist_enabled=false WHERE id=e;
 BEGIN PERFORM public.op_register_event(e,sub,repeat('e',64),'SYNTH002');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'event capacity exceeded'; END IF;
 UPDATE public.events SET waitlist_enabled=true WHERE id=e;
 reg:=public.op_register_event(e,sub,repeat('e',64),'SYNTH002');IF(SELECT registration_status<>'waitlisted' FROM public.event_registrations WHERE id=reg) THEN RAISE EXCEPTION 'waitlist incorrect'; END IF;
 IF public.op_register_event(e,sub,repeat('e',64),'SYNTH002')<>reg THEN RAISE EXCEPTION 'registration retry not idempotent'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); r jsonb; q uuid;
BEGIN
 UPDATE public.forms SET confirmation_template_id=(SELECT id FROM operational_fixture.ids WHERE k='template') WHERE id=(SELECT id FROM operational_fixture.ids WHERE k='walkin_form');
 UPDATE public.event_sessions SET send_confirmation_email=true WHERE id=s;
 INSERT INTO public.email_daily_quota_ledger(quota_date_utc,p0_claimed) VALUES(current_date,300);
 r:=public.op_admit_attendance(s,repeat('a',64),'{"full_name":"Registered Person","email":"registered@example.invalid"}',gen_random_uuid(),repeat('e',64),repeat('f',64),repeat('b',64));
 IF r->>'status'<>'ADMITTED' THEN RAISE EXCEPTION 'mail quota blocked attendance'; END IF;
 SELECT id INTO q FROM public.email_outbox_queue WHERE recipient_email='registered@example.invalid';
 IF q IS NULL OR public.op_begin_delivery(q)->>'status'<>'QUOTA_EXHAUSTED' OR(SELECT quota_date_claimed IS NOT NULL FROM public.email_outbox_queue WHERE id=q) THEN RAISE EXCEPTION 'queued confirmation spent exhausted quota'; END IF;
 UPDATE public.email_daily_quota_ledger SET p0_claimed=0 WHERE quota_date_utc=current_date;
 r:=public.op_begin_delivery(q);
 IF r->>'status'<>'SEND' OR(SELECT p1_claimed<>1 FROM public.email_daily_quota_ledger WHERE quota_date_utc=current_date) THEN RAISE EXCEPTION 'deferred confirmation not reserved on dispatch'; END IF;
END $$;
ROLLBACK;

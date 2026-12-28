-- Runs only on the disposable pre-0013 schema. Both counterexamples roll back.
BEGIN;
CREATE TEMP TABLE defect_target AS SELECT id FROM public.attendance_records WHERE session_id=(SELECT id FROM operational_fixture.ids WHERE k='session');
GRANT SELECT ON defect_target TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000103","aal":"aal2"}',true);
SELECT public.op_correct_attendance((SELECT id FROM defect_target),'voided','Synthetic outside-scope counterexample');
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.attendance_records WHERE id=(SELECT id FROM defect_target) AND attendance_status='voided') OR EXISTS(SELECT 1 FROM public.staff_resource_assignments WHERE user_id='10000000-0000-4000-8000-000000000103') THEN RAISE EXCEPTION 'D1 reproduction invalid'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE t uuid:=(SELECT id FROM operational_fixture.ids WHERE k='template_version'); r jsonb; again jsonb;
BEGIN
 r:=public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,'[{"key":"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","email":"replay@example.invalid","ciphertext":"synthetic-aead-A","key_version":"synthetic-key-1"}]','P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');
 again:=public.op_reserve_delivery_envelope(repeat('d',64),'registration_pass',t,'[{"key":"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","email":"replay@example.invalid","ciphertext":"synthetic-aead-B","key_version":"synthetic-key-2"}]','P1_TRANSACTIONAL','registration_pass',now()+interval '1 hour');
 IF r->>'status'<>'RESERVED' OR again->>'status'<>'EXISTING' OR again->'ids'<>r->'ids' THEN RAISE EXCEPTION 'D2 reproduction invalid'; END IF;
END $$;
ROLLBACK;

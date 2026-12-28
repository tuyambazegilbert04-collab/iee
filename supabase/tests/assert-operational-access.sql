BEGIN;
DO $$ DECLARE r text; t text; f regprocedure;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner'] LOOP
  FOREACH t IN ARRAY ARRAY['session_qr_tokens','event_registrations','attendance_email_challenges','attendance_records','attendance_corrections','email_daily_quota_ledger','email_outbox_queue','media_deletion_queue','api_rate_limits','communication_campaigns','automation_workflows','automation_executions','email_suppressions'] LOOP
   IF has_table_privilege(r,'public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE,SELECT') THEN RAISE EXCEPTION 'raw operational access % %',r,t; END IF;
  END LOOP;
 END LOOP;
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'op\_%' ESCAPE '\' LOOP
  IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('projection_owner',f,'EXECUTE') THEN RAISE EXCEPTION 'operational anonymous execution %',f; END IF;
 END LOOP;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000101","aal":"aal1"}',true);
DO $$ DECLARE failed boolean:=false; BEGIN
 BEGIN PERFORM public.op_media_delete('50000000-0000-4000-8000-000000000000','manual_trash_purge');EXCEPTION WHEN insufficient_privilege THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'aal1 purge not denied'; END IF;
END $$;
ROLLBACK;
BEGIN;
-- Own session and inherited event scope both permit officers; unrelated Viewer
-- or Coordinator state must not turn the broad read helper into write authority.
UPDATE public.event_sessions SET created_by='10000000-0000-4000-8000-000000000104' WHERE id=(SELECT id FROM operational_fixture.ids WHERE k='session');
GRANT USAGE ON SCHEMA operational_fixture TO authenticated;
GRANT SELECT ON operational_fixture.ids TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000104","aal":"aal1"}',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.op_create_qr((SELECT id FROM operational_fixture.ids WHERE k='session'),now()+interval '30 minutes');
 IF length(r->>'token')<>64 THEN RAISE EXCEPTION 'own-session officer denied'; END IF;
 PERFORM public.op_revoke_qr((r->>'id')::uuid);
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000106","aal":"aal2"}',true);
DO $$ DECLARE failed boolean:=false;BEGIN
 BEGIN PERFORM public.op_create_qr((SELECT id FROM operational_fixture.ids WHERE k='session'),now()+interval '30 minutes');EXCEPTION WHEN insufficient_privilege THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'viewer created QR'; END IF;
END $$;
ROLLBACK;

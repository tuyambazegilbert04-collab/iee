BEGIN;
CREATE FUNCTION pg_temp.reject(statement text,expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE statement;
 EXCEPTION WHEN OTHERS THEN IF SQLSTATE=expected THEN RETURN;END IF;RAISE;
 END;
 RAISE EXCEPTION 'PROVIDER_TEST_EXPECTED_REJECTION';
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.reject(text,text) TO anon,authenticated,service_role;
DO $$ DECLARE r text;t text;BEGIN
 FOREACH t IN ARRAY ARRAY['provider_quota_snapshots','external_api_cache'] LOOP
  IF NOT(SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid=('public.'||t)::regclass) THEN RAISE EXCEPTION 'RLS absent';END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner','privacy_executor','recovery_executor','migration_executor'] LOOP
   IF has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN RAISE EXCEPTION 'Provider table grant leaked';END IF;
  END LOOP;
 END LOOP;
END $$;
SET LOCAL ROLE anon;
SELECT pg_temp.reject('SELECT * FROM public.provider_quota_snapshots','42501');
SELECT pg_temp.reject('SELECT public.get_provider_quota_snapshots()','42501');
SELECT pg_temp.reject($q$SELECT public.op_get_external_cache('unknown')$q$,'42501');
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT pg_temp.reject('SELECT * FROM public.provider_quota_snapshots','42501');
SELECT pg_temp.reject('DELETE FROM public.external_api_cache','42501');
SELECT pg_temp.reject($q$SELECT public.op_quota_numbers_valid('{}')$q$,'42501');
SELECT pg_temp.reject('SELECT public.get_provider_quota_snapshots()','42501');
RESET ROLE;
-- All staff roles/assurance levels and missing/forged identities.
DO $$ DECLARE n integer;aal text;BEGIN
 FOREACH n IN ARRAY ARRAY[101,102,103,104,105,106,999] LOOP
  FOREACH aal IN ARRAY ARRAY['aal1','aal2'] LOOP
   PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','10000000-0000-4000-8000-'||lpad(n::text,12,'0'),'aal',aal,'user_metadata',jsonb_build_object('role','ADMIN','aal','aal2'))::text,true);
   EXECUTE 'SET LOCAL ROLE authenticated';
   -- Existing security fixture's role assignments are authoritative, not fixture numbers.
   IF public.has_admin_permission('system.manage') THEN
    PERFORM public.get_provider_quota_snapshots();
   ELSE
    PERFORM pg_temp.reject('SELECT public.get_provider_quota_snapshots()','42501');
   END IF;
   PERFORM pg_temp.reject($q$SELECT public.op_get_external_cache('unknown')$q$,'42501');
   PERFORM pg_temp.reject($q$SELECT public.op_store_provider_snapshot('brevo','{}','{}','unconfigured',NULL,now())$q$,'42501');
   PERFORM pg_temp.reject('SELECT * FROM public.external_api_cache','42501');
   EXECUTE 'RESET ROLE';
  END LOOP;
 END LOOP;
END $$;
-- Explicitly demonstrate an active Admin aal2 positive and aal1 negative.
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',(SELECT r.user_id FROM public.user_role_assignments r JOIN public.user_profiles p ON p.id=r.user_id WHERE r.role='ADMIN' AND p.is_active LIMIT 1),'aal','aal2')::text,true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'Admin fixture absent';END IF;PERFORM public.get_provider_quota_snapshots();END $$;
SELECT set_config('request.jwt.claims',jsonb_set(current_setting('request.jwt.claims')::jsonb,'{aal}','"aal1"')::text,true);
SELECT pg_temp.reject('SELECT public.get_provider_quota_snapshots()','42501');
RESET ROLE;
ROLLBACK;

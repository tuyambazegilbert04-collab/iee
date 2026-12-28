SET timezone='UTC';
DO $test$
DECLARE t text; source_count bigint; archived_count bigint; bad_count bigint;
BEGIN
  IF EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='legacy_archive'
    AND has_schema_privilege('anon',oid,'USAGE')) THEN RAISE EXCEPTION 'Archive schema exposed'; END IF;
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='legacy_archive' AND c.relkind='r'
    AND (has_table_privilege('anon',c.oid,'SELECT') OR has_table_privilege('authenticated',c.oid,'SELECT')
      OR has_table_privilege('service_role',c.oid,'SELECT'))) THEN RAISE EXCEPTION 'Archive table exposed'; END IF;
  IF has_any_column_privilege('authenticated','legacy_archive.contact_messages_raw','SELECT') THEN
    RAISE EXCEPTION 'Archive raw column exposed'; END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='projection_owner'
    AND (rolcanlogin OR rolinherit OR rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls))
    OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='projection_owner') THEN RAISE EXCEPTION 'Unsafe projection role'; END IF;
  IF EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname IN ('anon','authenticated','service_role')
    AND (pg_has_role(r.oid,'projection_owner','MEMBER') OR pg_has_role(r.oid,'projection_owner','SET'))) THEN
    RAISE EXCEPTION 'Projection role directly/indirectly assumable'; END IF;
  IF EXISTS(SELECT 1 FROM legacy_archive.id_mappings WHERE classification IS NOT NULL OR target_uuid IS NOT NULL) THEN
    RAISE EXCEPTION 'Invented classification/backfill'; END IF;
  FOREACH t IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
    IF to_regclass('public.'||t) IS NOT NULL THEN RAISE EXCEPTION 'Public collision: %',t; END IF;
    IF to_regclass('legacy_archive.'||t||'_v0_table') IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM legacy_archive.%I',t||'_v0_table') INTO source_count;
      EXECUTE format('SELECT count(*) FROM legacy_archive.%I',t||'_raw') INTO archived_count;
      EXECUTE format('SELECT count(*) FROM legacy_archive.%I s FULL JOIN legacy_archive.%I r ON s.id=r.legacy_id
        WHERE s.id IS NULL OR r.legacy_id IS NULL OR to_jsonb(s) IS DISTINCT FROM r.payload
        OR r.payload_sha256 IS DISTINCT FROM encode(extensions.digest(convert_to(r.payload::text,''UTF8''),''sha256''),''hex'')',
        t||'_v0_table',t||'_raw') INTO bad_count;
      IF source_count<>3 OR archived_count<>3 OR bad_count<>0 THEN RAISE EXCEPTION 'Preservation mismatch: %',t; END IF;
      IF (SELECT count(*) FROM legacy_archive.id_mappings WHERE legacy_table=t)<>3 THEN RAISE EXCEPTION 'Mappings lost'; END IF;
      IF NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='legacy_archive' AND c.relname=t||'_v0_table' AND c.relrowsecurity AND c.relforcerowsecurity)
        THEN RAISE EXCEPTION 'Quarantine RLS missing'; END IF;
      IF has_any_column_privilege('authenticated','legacy_archive.'||t||'_v0_table','SELECT') THEN
        RAISE EXCEPTION 'Original column grant survived'; END IF;
    END IF;
  END LOOP;
END
$test$;
-- New objects must default closed for the actual migration owner.
CREATE FUNCTION public.synthetic_default_probe() RETURNS integer LANGUAGE sql AS 'SELECT 1';
CREATE TABLE public.synthetic_default_table(id integer);
DO $test$
BEGIN
 IF has_function_privilege('anon','public.synthetic_default_probe()','EXECUTE')
   OR has_function_privilege('authenticated','public.synthetic_default_probe()','EXECUTE')
   OR has_table_privilege('anon','public.synthetic_default_table','SELECT')
   OR has_table_privilege('service_role','public.synthetic_default_table','SELECT')
   OR has_schema_privilege('anon','public','CREATE') THEN
   RAISE EXCEPTION 'Unsafe future defaults'; END IF;
END
$test$;
DROP FUNCTION public.synthetic_default_probe();
DROP TABLE public.synthetic_default_table;

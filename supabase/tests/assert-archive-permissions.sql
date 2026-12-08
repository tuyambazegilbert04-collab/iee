-- Synthetic local cluster only. Roll back probe memberships and schema grants.
BEGIN;
CREATE ROLE synthetic_anon_inheritor NOLOGIN INHERIT;
CREATE ROLE synthetic_authenticated_inheritor NOLOGIN INHERIT;
CREATE ROLE synthetic_service_inheritor NOLOGIN INHERIT;
GRANT anon TO synthetic_anon_inheritor;
GRANT authenticated TO synthetic_authenticated_inheritor;
GRANT service_role TO synthetic_service_inheritor;
DO $test$
DECLARE
  actor text;
  obj record;
BEGIN
  IF NOT pg_has_role('synthetic_anon_inheritor','anon','USAGE')
    OR NOT pg_has_role('synthetic_authenticated_inheritor','authenticated','USAGE')
    OR NOT pg_has_role('synthetic_service_inheritor','service_role','USAGE') THEN
    RAISE EXCEPTION 'Inheritance fixture not active'; END IF;
  FOREACH actor IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner',
    'synthetic_anon_inheritor','synthetic_authenticated_inheritor','synthetic_service_inheritor'] LOOP
    IF pg_has_role(actor,'projection_owner','MEMBER') AND actor<>'projection_owner' THEN
      RAISE EXCEPTION 'Projection owner membership leaked to %',actor; END IF;
    IF has_schema_privilege(actor,'legacy_archive','USAGE') OR has_schema_privilege(actor,'legacy_archive','CREATE') THEN
      RAISE EXCEPTION 'Archive schema privilege leaked to %',actor;
    END IF;
    FOR obj IN SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='legacy_archive' AND c.relkind='r' LOOP
      IF has_table_privilege(actor,obj.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_any_column_privilege(actor,obj.oid,'SELECT,INSERT,UPDATE,REFERENCES') THEN
        RAISE EXCEPTION 'Archive table/column privilege leaked to %',actor;
      END IF;
    END LOOP;
    FOR obj IN SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='legacy_archive' AND c.relkind='S' LOOP
      IF has_sequence_privilege(actor,obj.oid,'SELECT,USAGE,UPDATE') THEN
        RAISE EXCEPTION 'Archive sequence privilege leaked to %',actor;
      END IF;
    END LOOP;
  END LOOP;
END
$test$;
-- Only a transactional test grant: prove table/column/sequence denials even
-- after namespace access is available. Nothing is committed or added to migrations.
GRANT USAGE ON SCHEMA legacy_archive TO anon,authenticated,service_role,projection_owner,
  synthetic_anon_inheritor,synthetic_authenticated_inheritor,synthetic_service_inheritor;
CREATE TEMP TABLE archive_denial_cases(statement text NOT NULL);
INSERT INTO archive_denial_cases
SELECT statement FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN LATERAL (VALUES
  (format('SELECT * FROM legacy_archive.%I',c.relname)),
  (format('INSERT INTO legacy_archive.%I DEFAULT VALUES',c.relname)),
  (format('UPDATE legacy_archive.%I SET %I=%I',c.relname,
    (SELECT attname FROM pg_attribute WHERE attrelid=c.oid AND attnum=1),
    (SELECT attname FROM pg_attribute WHERE attrelid=c.oid AND attnum=1))),
  (format('DELETE FROM legacy_archive.%I',c.relname)),
  (format('TRUNCATE legacy_archive.%I',c.relname))
) AS operations(statement)
WHERE n.nspname='legacy_archive' AND c.relkind='r';
INSERT INTO archive_denial_cases
SELECT statement FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN LATERAL (VALUES
 (format('SELECT last_value FROM legacy_archive.%I',c.relname)),
 (format('SELECT nextval(%L::regclass)','legacy_archive.'||c.relname)),
 (format('SELECT setval(%L::regclass,1)','legacy_archive.'||c.relname))
) AS operations(statement)
WHERE n.nspname='legacy_archive' AND c.relkind='S';
DO $test$
DECLARE actor text; item record; denied boolean; attempts integer:=0;
BEGIN
  FOREACH actor IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner',
    'synthetic_anon_inheritor','synthetic_authenticated_inheritor','synthetic_service_inheritor'] LOOP
    FOR item IN SELECT statement FROM archive_denial_cases LOOP
      denied:=false;
      BEGIN
        EXECUTE format('SET LOCAL ROLE %I',actor);
        EXECUTE item.statement;
      EXCEPTION WHEN insufficient_privilege THEN denied:=true;
      END;
      RESET ROLE;
      IF NOT denied THEN RAISE EXCEPTION 'Unauthorized operation succeeded: %: %',actor,item.statement; END IF;
      attempts:=attempts+1;
    END LOOP;
  END LOOP;
  IF attempts<>308 THEN RAISE EXCEPTION 'Incomplete populated archive matrix: % attempts, expected 308',attempts; END IF;
  RAISE NOTICE 'PASS 308 explicit denials: 7 identities x (7 tables x 5 operations + 3 sequences x 3 operations)';
END
$test$;
ROLLBACK;

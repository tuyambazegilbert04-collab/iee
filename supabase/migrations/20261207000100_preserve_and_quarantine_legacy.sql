-- 0001: first migration; executed atomically by the migration runner.
-- No classification/backfill/PII deletion occurs in Phase 5.2A.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL timezone = 'UTC';
SELECT pg_catalog.pg_advisory_xact_lock(512001);
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Existing archive objects require operator reconciliation, never overwrite.
CREATE SCHEMA legacy_archive;
REVOKE ALL ON SCHEMA legacy_archive FROM PUBLIC;
CREATE TABLE legacy_archive.contact_messages_raw (
  legacy_id bigint PRIMARY KEY,
  payload jsonb NOT NULL,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  preserved_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  CHECK ((payload->>'id')::bigint = legacy_id)
);
CREATE TABLE legacy_archive.events_raw
  (LIKE legacy_archive.contact_messages_raw INCLUDING ALL);
CREATE TABLE legacy_archive.updates_raw
  (LIKE legacy_archive.contact_messages_raw INCLUDING ALL);
CREATE TABLE legacy_archive.id_mappings (
  legacy_table text NOT NULL CHECK (legacy_table IN ('contact_messages','events','updates')),
  legacy_bigint_id bigint NOT NULL,
  classification text CHECK (classification IN ('known_dev_fixture','migrated_record')),
  target_table text,
  target_uuid uuid,
  PRIMARY KEY (legacy_table, legacy_bigint_id),
  UNIQUE (target_table, target_uuid),
  CHECK ((target_table IS NULL) = (target_uuid IS NULL))
);
ALTER TABLE legacy_archive.contact_messages_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.contact_messages_raw FORCE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.events_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.events_raw FORCE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.updates_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.updates_raw FORCE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.id_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE legacy_archive.id_mappings FORCE ROW LEVEL SECURITY;
COMMENT ON TABLE legacy_archive.id_mappings IS
  'Unclassified preservation inventory; target mapping/classification deferred to reviewed backfill.';

DO $preserve$
DECLARE
  source_name text;
  source_oid oid;
  raw_name text;
  row_total bigint;
  raw_total bigint;
  bad_total bigint;
  policy_row record;
  grant_row record;
  crypto_schema text;
BEGIN
  SELECT n.nspname INTO STRICT crypto_schema FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='pgcrypto';
  -- Lock all sources before copying any, in a fixed order. No concurrent writes
  -- can slip between snapshot reconciliation and quarantine.
  FOREACH source_name IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
    source_oid := pg_catalog.to_regclass(format('public.%I', source_name));
    IF source_oid IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid=source_oid AND relkind='r' AND relowner=current_user::regrole)
        OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute
          WHERE attrelid=source_oid AND attname='id' AND atttypid='bigint'::regtype
            AND attnotnull AND NOT attisdropped)
        OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
          WHERE conrelid=source_oid AND contype='p' AND conkey=ARRAY[
            (SELECT attnum FROM pg_catalog.pg_attribute WHERE attrelid=source_oid AND attname='id')])
      THEN
        RAISE EXCEPTION 'Unexpected legacy shape: public.% (expected ordinary bigint-id primary-key table)', source_name;
      END IF;
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', source_name);
      IF EXISTS (SELECT 1 FROM pg_catalog.pg_depend d
        JOIN pg_catalog.pg_rewrite r ON r.oid=d.objid
        WHERE d.classid='pg_rewrite'::regclass AND d.refobjid=source_oid
          AND r.ev_class<>source_oid) THEN
        RAISE EXCEPTION 'Dependent legacy view requires explicit quarantine: %',source_name;
      END IF;
    END IF;
  END LOOP;

  FOREACH source_name IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
    source_oid := pg_catalog.to_regclass(format('public.%I', source_name));
    IF source_oid IS NULL THEN CONTINUE; END IF;
    raw_name := source_name || '_raw';
    EXECUTE format('INSERT INTO legacy_archive.%I (legacy_id,payload,payload_sha256)
      SELECT s.id,to_jsonb(s),encode(%I.digest(convert_to(to_jsonb(s)::text,''UTF8''),''sha256''),''hex'')
      FROM public.%I s', raw_name, crypto_schema, source_name);
    EXECUTE format('SELECT count(*) FROM public.%I',source_name) INTO row_total;
    EXECUTE format('SELECT count(*) FROM legacy_archive.%I',raw_name) INTO raw_total;
    EXECUTE format('SELECT count(*) FROM public.%I s FULL JOIN legacy_archive.%I r ON r.legacy_id=s.id
      WHERE s.id IS NULL OR r.legacy_id IS NULL OR r.payload IS DISTINCT FROM to_jsonb(s)
        OR r.payload_sha256 IS DISTINCT FROM encode(%I.digest(convert_to(to_jsonb(s)::text,''UTF8''),''sha256''),''hex'')',
      source_name,raw_name,crypto_schema) INTO bad_total;
    IF row_total <> raw_total OR bad_total <> 0 THEN
      RAISE EXCEPTION 'Legacy reconciliation failed: %',source_name;
    END IF;
    EXECUTE format('INSERT INTO legacy_archive.id_mappings(legacy_table,legacy_bigint_id)
      SELECT %L,id FROM public.%I',source_name,source_name);

    -- Revoke every non-owner table/column grant (including PUBLIC/service_role),
    -- not merely named anon/authenticated grants. Preserve all rows and FKs.
    FOR grant_row IN SELECT DISTINCT a.grantee FROM pg_catalog.pg_class c,
      LATERAL pg_catalog.aclexplode(c.relacl) a WHERE c.oid=source_oid AND a.grantee<>c.relowner
    LOOP
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %s',source_name,
        CASE WHEN grant_row.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(grant_row.grantee)) END);
    END LOOP;
    FOR grant_row IN SELECT at.attname,a.grantee FROM pg_catalog.pg_attribute at
      JOIN pg_catalog.pg_class c ON c.oid=at.attrelid,
      LATERAL pg_catalog.aclexplode(at.attacl) a
      WHERE at.attrelid=source_oid AND a.grantee<>c.relowner
    LOOP
      EXECUTE format('REVOKE ALL (%I) ON TABLE public.%I FROM %s',grant_row.attname,source_name,
        CASE WHEN grant_row.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_catalog.pg_get_userbyid(grant_row.grantee)) END);
    END LOOP;
    FOR policy_row IN SELECT polname FROM pg_catalog.pg_policy WHERE polrelid=source_oid LOOP
      EXECUTE format('DROP POLICY %I ON public.%I',policy_row.polname,source_name);
    END LOOP;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',source_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',source_name);
    -- SET SCHEMA moves owned identity sequences and indexes with their table.
    EXECUTE format('ALTER TABLE public.%I SET SCHEMA legacy_archive',source_name);
    EXECUTE format('ALTER TABLE legacy_archive.%I RENAME TO %I',source_name,source_name||'_v0_table');
  END LOOP;
  -- Explicitly remove inherited/default API grants on all new archive objects.
  FOR grant_row IN SELECT rolname FROM pg_catalog.pg_roles
    WHERE oid<> (SELECT nspowner FROM pg_catalog.pg_namespace WHERE nspname='legacy_archive')
  LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA legacy_archive FROM %I',grant_row.rolname);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA legacy_archive FROM %I',grant_row.rolname);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA legacy_archive FROM %I',grant_row.rolname);
  END LOOP;
  REVOKE ALL ON ALL TABLES IN SCHEMA legacy_archive FROM PUBLIC;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA legacy_archive FROM PUBLIC;
END
$preserve$;
ALTER DEFAULT PRIVILEGES IN SCHEMA legacy_archive REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA legacy_archive REVOKE ALL ON SEQUENCES FROM PUBLIC;

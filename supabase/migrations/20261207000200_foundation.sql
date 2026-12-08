-- 0002: no application tables/auth records/initial administrators.
SET LOCAL lock_timeout = '5s';
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA extensions;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA extensions FROM PUBLIC;
DO $roles$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=api_role) THEN
      EXECUTE format('REVOKE CREATE ON SCHEMA public FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES REVOKE ALL ON SEQUENCES FROM %I',api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I',api_role);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='projection_owner') THEN
    RAISE EXCEPTION 'projection_owner already exists: inspect privileges before migration';
  END IF;
  CREATE ROLE projection_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB
    NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  GRANT USAGE ON SCHEMA public, extensions TO projection_owner;
END
$roles$;
-- PostgreSQL's global PUBLIC EXECUTE default must be revoked globally;
-- a per-schema REVOKE cannot undo that default. Applies to this migration owner.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC;
CREATE TYPE public.publication_status AS ENUM ('draft','in_review','approved','published','archived');
CREATE TYPE public.admin_role AS ENUM ('ADMIN','APPROVER','EDITOR','COORDINATOR','VIEWER');
CREATE TYPE public.community_tier AS ENUM ('confirmed_sb_chapter','confirmed_affinity_group','global_ieee_society','regional_collaboration');
CREATE TYPE public.event_scope AS ENUM ('IEEE UR SB','IEEE Region 8','IEEE Global');
CREATE TYPE public.media_provider AS ENUM ('imagekit','flickr','static_repo');
CREATE TYPE public.media_lifecycle AS ENUM ('uploading','active','archived','trashed','pending_remote_delete','purged','abandoned_cleaned');
CREATE TYPE public.email_priority AS ENUM ('P0_CRITICAL','P1_TRANSACTIONAL','P2_SCHEDULED_REMINDER','P3_CAMPAIGN_NEWSLETTER');

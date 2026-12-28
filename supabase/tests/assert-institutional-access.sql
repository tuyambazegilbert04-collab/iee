BEGIN;
CREATE ROLE synthetic_content_inheritor NOLOGIN INHERIT;
GRANT anon,authenticated,service_role TO synthetic_content_inheritor;
CREATE TEMP TABLE content_denial_cases(statement text NOT NULL);
INSERT INTO content_denial_cases SELECT statement FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN LATERAL (VALUES
 (format('SELECT * FROM public.%I',c.relname)),
 (format('INSERT INTO public.%I DEFAULT VALUES',c.relname)),
 (format('UPDATE public.%I SET %I=%I',c.relname,(SELECT attname FROM pg_attribute WHERE attrelid=c.oid AND attnum=1),(SELECT attname FROM pg_attribute WHERE attrelid=c.oid AND attnum=1))),
 (format('DELETE FROM public.%I',c.relname)),(format('TRUNCATE public.%I',c.relname))) operations(statement)
WHERE n.nspname='public' AND c.relkind='r' AND c.relname<>'synthetic_event_links';
DO $$ DECLARE actor text; obj record; item record; denied boolean; attempts integer:=0; BEGIN
 IF NOT pg_has_role('synthetic_content_inheritor','anon','USAGE')
  OR NOT pg_has_role('synthetic_content_inheritor','authenticated','USAGE')
  OR NOT pg_has_role('synthetic_content_inheritor','service_role','USAGE') THEN RAISE EXCEPTION 'Content inheritance fixture inactive'; END IF;
 FOREACH actor IN ARRAY ARRAY['anon','authenticated','service_role','synthetic_content_inheritor'] LOOP
  FOR obj IN SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relname<>'synthetic_event_links' LOOP
   IF has_table_privilege(actor,obj.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    OR has_any_column_privilege(actor,obj.oid,'SELECT,INSERT,UPDATE,REFERENCES') THEN RAISE EXCEPTION 'Content ACL leak'; END IF;
   IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=obj.oid AND relrowsecurity AND relforcerowsecurity)
    OR EXISTS(SELECT 1 FROM pg_policy WHERE polrelid=obj.oid) THEN RAISE EXCEPTION 'Content policy prematurely active'; END IF;
  END LOOP;
  FOR obj IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
   ('validate_form_schema_json','lock_content_owner','validate_content_revision_owner','validate_and_fence_media_reference','sync_direct_media_reference','guard_content_delete','cleanup_content_owner','immutable_row_id','immutable_published_version','anchor_submission_resolution','guard_media_reference_mutation','guard_protected_reference_delete','pin_revision_cover','immutable_media_version') LOOP
   IF has_function_privilege(actor,obj.oid,'EXECUTE') THEN RAISE EXCEPTION 'Internal function exposed'; END IF;
  END LOOP;
  FOR item IN SELECT statement FROM content_denial_cases LOOP
   denied:=false;
   BEGIN EXECUTE format('SET LOCAL ROLE %I',actor); EXECUTE item.statement;
   EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
   RESET ROLE;
   IF NOT denied THEN RAISE EXCEPTION 'Unauthorized content operation: % %',actor,item.statement; END IF;
   attempts:=attempts+1;
  END LOOP;
 END LOOP;
 IF attempts<>460 THEN RAISE EXCEPTION 'Expected 460 attempts for 23 tables, got %',attempts; END IF;
END $$;
ROLLBACK;

BEGIN;
DO $$ DECLARE r text;t text;before_rows integer;before_mappings jsonb;backfilled_id uuid;failed boolean:=false;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner','authenticator'] LOOP
  FOREACH t IN ARRAY ARRAY['privacy_executor','recovery_executor','migration_executor'] LOOP
   IF pg_has_role(r,t,'MEMBER') OR pg_has_role(r,t,'USAGE') OR pg_has_role(r,t,'SET') THEN RAISE EXCEPTION 'Recovery capability assumable by API';END IF;
  END LOOP;
 END LOOP;
 IF has_table_privilege('authenticated','recovery_runtime.control','SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('service_role','recovery_runtime.control','SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Recovery isolation flag exposed';END IF;
 FOREACH t IN ARRAY ARRAY['communication_contacts','internal_notifications','pii_erasure_ledger'] LOOP
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner','privacy_executor','recovery_executor','migration_executor'] LOOP
   IF has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') THEN RAISE EXCEPTION 'Recovery raw table grant';END IF;
  END LOOP;
 END LOOP;
 SELECT count(*) INTO before_rows FROM legacy_archive.contact_messages_raw;
 backfilled_id:=public.migration_backfill_contact(1,(SELECT id FROM recovery_fixture.ids WHERE k='contact_form'),1);
 IF public.migration_backfill_contact(1,(SELECT id FROM recovery_fixture.ids WHERE k='contact_form'),1)<>backfilled_id OR(SELECT count(*) FROM legacy_archive.contact_messages_raw)<>before_rows THEN RAISE EXCEPTION 'Legacy backfill not idempotent/preserving';END IF;
 PERFORM public.migration_classify_legacy('contact_messages',42,'known_dev_fixture');PERFORM public.migration_classify_legacy('contact_messages',42,'known_dev_fixture');
 PERFORM public.migration_reconcile_legacy();
 BEGIN PERFORM public.migration_classify_legacy('contact_messages',1,'known_dev_fixture');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'Mapping conflict overwritten';END IF;
 failed:=false;BEGIN DELETE FROM public.form_submissions WHERE id=(SELECT id FROM recovery_fixture.ids WHERE k='submission');EXCEPTION WHEN insufficient_privilege THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'Unjournaled deletion accepted';END IF;
END $$;
ROLLBACK;

BEGIN;
DO $$ DECLARE a uuid:=(SELECT id FROM operational_fixture.ids WHERE k='asset'); v1 uuid:=(SELECT id FROM operational_fixture.ids WHERE k='v1'); v2 uuid:=(SELECT id FROM operational_fixture.ids WHERE k='v2'); v3 uuid:=(SELECT id FROM operational_fixture.ids WHERE k='v3'); q jsonb; failed boolean; x uuid;
BEGIN
 PERFORM public.op_media_delete(a,'obsolete_version_prune',v1);
 IF(SELECT current_version_id<>v3 OR lifecycle_state<>'active' FROM public.media_assets WHERE id=a) THEN RAISE EXCEPTION 'prune changed parent'; END IF;
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'obsolete_version_prune',v2);EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'previous version lost'; END IF;
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'obsolete_version_prune',v3);EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'current version lost'; END IF;
 q:=public.op_claim_media_deletion();PERFORM public.op_complete_media_deletion((q->>'id')::uuid,(q->>'lease')::uuid,204);PERFORM public.op_complete_media_deletion((q->>'id')::uuid,(q->>'lease')::uuid,404);
 IF(SELECT lifecycle_state<>'purged' FROM public.media_asset_versions WHERE id=v1) OR(SELECT lifecycle_state<>'active' FROM public.media_assets WHERE id=a) THEN RAISE EXCEPTION 'version-only completion wrong'; END IF;
 INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role,is_protected) VALUES(a,'event',(SELECT id FROM operational_fixture.ids WHERE k='event'),'inline_body',true);
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'auto_unreferenced_orphan');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'protected referenced asset deleted'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE a uuid:=(SELECT id FROM operational_fixture.ids WHERE k='asset'); failed boolean; q jsonb;
BEGIN
 UPDATE public.media_assets SET lifecycle_state='trashed',trashed_at=now()-interval '60 days',auto_delete_when_unreferenced=true WHERE id=a;
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'auto_unreferenced_orphan');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'automatic trash purge'; END IF;
 PERFORM public.op_media_delete(a,'manual_trash_purge');
 failed:=false;BEGIN INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role) VALUES(a,'event',(SELECT id FROM operational_fixture.ids WHERE k='event'),'inline_body');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'post-fence attach succeeded'; END IF;
 LOOP q:=public.op_claim_media_deletion();EXIT WHEN q IS NULL;PERFORM public.op_complete_media_deletion((q->>'id')::uuid,(q->>'lease')::uuid,404);END LOOP;
 IF(SELECT lifecycle_state<>'purged' OR bytes<>0 FROM public.media_assets WHERE id=a) THEN RAISE EXCEPTION 'purge did not finish'; END IF;
END $$;
ROLLBACK;
BEGIN;
DO $$ DECLARE a uuid:=gen_random_uuid(); failed boolean;
BEGIN
 INSERT INTO public.media_assets(id,provider,category_folder,title,mime_type,created_at,pending_upload_expires_at) VALUES(a,'imagekit','gallery','Synthetic abandoned','image/jpeg',now()-interval '169 hours',now()-interval '1 hour');
 PERFORM public.op_media_delete(a,'abandoned_upload_168h');IF(SELECT lifecycle_state<>'abandoned_cleaned' FROM public.media_assets WHERE id=a) THEN RAISE EXCEPTION 'expired upload retained'; END IF;
 UPDATE public.media_assets SET lifecycle_state='uploading',created_at=now(),pending_upload_expires_at=now()+interval '168 hours' WHERE id=a;
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'abandoned_upload_168h');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'fresh upload deleted'; END IF;
 UPDATE public.media_assets SET provider='flickr',lifecycle_state='active' WHERE id=a;
 failed:=false;BEGIN PERFORM public.op_media_delete(a,'manual_trash_purge');EXCEPTION WHEN check_violation THEN failed:=true;END;IF NOT failed THEN RAISE EXCEPTION 'external asset deleted'; END IF;
END $$;
ROLLBACK;

BEGIN;
CREATE FUNCTION pg_temp.test_id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$ SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.reject(statement text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE statement;
    SET CONSTRAINTS ALL IMMEDIATE;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE=expected THEN RETURN; END IF;
    RAISE EXCEPTION 'Expected %, got %: %',expected,SQLSTATE,SQLERRM;
  END;
  RAISE EXCEPTION 'Invalid operation succeeded: %',statement;
END $$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' AND NOT c.convalidated) THEN RAISE EXCEPTION 'Unvalidated relationship'; END IF;
 IF EXISTS(SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relkind='r' AND a.attname='id' AND c.relname<>'synthetic_event_links' AND a.atttypid<>'uuid'::regtype) THEN RAISE EXCEPTION 'Non UUID content identifier'; END IF;
END $$;
-- Real, exact and composite FKs, not unvalidated UUID columns.
SELECT pg_temp.reject($q$UPDATE public.gallery_items SET album_id='00000000-0000-4000-8000-000000000999'$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET event_id='00000000-0000-4000-8000-000000000999'$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_form_id='00000000-0000-4000-8000-000000000999'$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.projects SET source_submission_id='00000000-0000-4000-8000-000000000999'$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.media_assets SET current_version_id='00000000-0000-4000-8000-000000000005' WHERE id='00000000-0000-4000-8000-000000000002'$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.forms SET published_version=999$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.email_templates SET approved_version=999$q$,'23503');
SELECT pg_temp.reject($q$DELETE FROM public.leadership_terms$q$,'23503');
SELECT pg_temp.reject($q$DELETE FROM public.events$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.events SET title=NULL$q$,'23502');
SELECT pg_temp.reject($q$UPDATE public.officer_profiles SET term_id=NULL$q$,'23502');
SELECT pg_temp.reject($q$UPDATE public.events SET ends_at=starts_at$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET attendance_closes_at=attendance_opens_at$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.events SET registration_mode='internal_form',registration_form_id=NULL$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.leadership_terms(slug,label) VALUES('synthetic-historical','Duplicate')$q$,'23505');
SELECT pg_temp.reject($q$INSERT INTO public.gallery_items(album_id,media_asset_id,caption) SELECT album_id,media_asset_id,'Duplicate synthetic caption' FROM public.gallery_items$q$,'23505');
SELECT pg_temp.reject($q$UPDATE public.user_profiles SET email=' BAD@example.invalid '$q$,'23514');
-- Publication timestamp is mandatory; future scheduling is allowed but NOT exposed.
UPDATE public.projects SET team_consent_confirmed=true;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['leadership_terms','officer_profiles','site_settings','technical_communities','gallery_albums','events','news_articles','projects','research_entries','opportunities','resources','gallery_items'] LOOP
    PERFORM pg_temp.reject(format('UPDATE public.%I SET publication_status=''published'',published_at=NULL',t),'23514');
  END LOOP;
END $$;
SELECT pg_temp.reject($q$UPDATE public.officer_profiles SET publication_status='published',published_at=now(),portrait_consent_status='missing'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.technical_communities SET publication_status='published',published_at=now(),affiliation_tier='confirmed_sb_chapter',charter_verified=false$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.projects SET publication_status='published',published_at=now(),team_consent_confirmed=false$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.research_entries SET entry_type='verified_student_publication',external_url=NULL$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.research_entries SET entry_type='verified_student_publication',external_url='https://example.invalid/fake'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.news_articles SET has_detail_page=true,body_md='Too short'$q$,'23514');
UPDATE public.events SET publication_status='published',published_at='2099-01-01Z';
UPDATE public.events SET publication_status='archived';
-- Account-free mandatory identity; immutable versions and bounded schemas.
SELECT pg_temp.reject($q$UPDATE public.forms SET draft_schema_json='{"version":1,"fields":[]}'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET draft_schema_json=jsonb_set(draft_schema_json,'{fields,0,required}','false')$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET draft_schema_json=jsonb_set(draft_schema_json,'{allow_anonymous}','true')$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.form_versions SET privacy_notice_text='Changed immutable snapshot'$q$,'23514');
SELECT pg_temp.reject($q$DELETE FROM public.form_versions$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.email_template_versions SET compiled_sanitized_html='<p>Changed</p>'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.form_submissions SET submitter_email=NULL$q$,'23514');
UPDATE public.form_submissions SET review_status='resolved';
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.form_submissions WHERE resolved_at IS NULL) THEN RAISE EXCEPTION 'Resolution not anchored'; END IF; END $$;
SELECT pg_temp.reject($q$UPDATE public.forms SET draft_schema_json=jsonb_set(draft_schema_json,'{fields,0,visible}','false')$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET draft_schema_json=jsonb_set(draft_schema_json,'{fields,1,condition}','{"fieldId":"missing","operator":"equals","value":"x"}')$q$,'23514');
-- Concrete owner and exact media-version integrity; synchronization is transactional.
SELECT pg_temp.reject($q$INSERT INTO public.content_revisions(entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json) VALUES('event','00000000-0000-4000-8000-000000000999',1,'draft','{}')$q$,'23503');
SELECT pg_temp.reject($q$UPDATE public.content_revisions SET entity_id='00000000-0000-4000-8000-000000000999'$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.media_references(media_asset_id,asset_version_id,owner_type,owner_id,reference_role) VALUES('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000005','site_setting','00000000-0000-4000-8000-000000000012','brand_lockup')$q$,'23503');
-- Revision covers must be pinned automatically, without an explicit graph insert.
SELECT pg_temp.reject($q$UPDATE public.media_asset_versions SET imagekit_file_id='overwrite-history'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.media_asset_versions SET lifecycle_state='pending_remote_delete' WHERE id='00000000-0000-4000-8000-000000000004'$q$,'23514');
INSERT INTO public.media_asset_versions(id,media_asset_id,version_number,imagekit_file_id,imagekit_file_path,bytes)
 VALUES(pg_temp.test_id(28),pg_temp.test_id(2),2,'synthetic-v2','/synthetic/v2.jpg',100);
UPDATE public.media_assets SET current_version_id=pg_temp.test_id(28) WHERE id=pg_temp.test_id(2);
SELECT pg_temp.reject($q$DELETE FROM public.media_asset_versions WHERE id='00000000-0000-4000-8000-000000000004'$q$,'23503');

DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.media_references WHERE owner_type='content_revision' AND asset_version_id=pg_temp.test_id(4)) THEN RAISE EXCEPTION 'Snapshot not pinned'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.media_references WHERE owner_type='event' AND owner_id=pg_temp.test_id(15)) THEN RAISE EXCEPTION 'Direct field not synchronized'; END IF;
END $$;
UPDATE public.media_assets SET lifecycle_state='pending_remote_delete' WHERE id=pg_temp.test_id(3);
SELECT pg_temp.reject($q$UPDATE public.events SET cover_media_id='00000000-0000-4000-8000-000000000003'$q$,'23514');
DO $$ BEGIN
 IF (SELECT cover_media_id FROM public.events WHERE id=pg_temp.test_id(15))<>pg_temp.test_id(2)
   OR NOT EXISTS(SELECT 1 FROM public.media_references WHERE owner_type='event' AND media_asset_id=pg_temp.test_id(2)) THEN RAISE EXCEPTION 'Failed write detached graph'; END IF;
END $$;
INSERT INTO public.site_settings(id,key,category,value_json) VALUES(pg_temp.test_id(99),'synthetic_temporary','institutional_blocks','{}');
INSERT INTO public.content_revisions(entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json)
 VALUES('site_setting',pg_temp.test_id(99),1,'draft','{}');
DELETE FROM public.site_settings WHERE id=pg_temp.test_id(99);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.content_revisions WHERE entity_id=pg_temp.test_id(99)) THEN RAISE EXCEPTION 'Owner cleanup orphan'; END IF; END $$;
INSERT INTO public.site_settings(id,key,category,value_json) VALUES(pg_temp.test_id(99),'synthetic_protected','institutional_blocks','{}');
INSERT INTO public.content_revisions(entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json,is_protected_milestone)
 VALUES('site_setting',pg_temp.test_id(99),1,'draft','{}',true);
SELECT pg_temp.reject($q$DELETE FROM public.site_settings WHERE id='00000000-0000-4000-8000-000000000099'$q$,'23514');
SELECT pg_temp.reject($q$DELETE FROM public.content_revisions WHERE is_protected_milestone$q$,'23514');
-- Source and archive invariants remain intact after adding the new UUID events.
DO $$ BEGIN
 IF (SELECT count(*) FROM legacy_archive.events_raw) NOT IN (0,3)
   OR EXISTS(SELECT 1 FROM legacy_archive.id_mappings WHERE classification IS NOT NULL) THEN RAISE EXCEPTION 'Legacy modified'; END IF;
 IF (SELECT project_stage FROM public.projects WHERE id=pg_temp.test_id(18))<>'concept'
   OR NOT EXISTS(SELECT 1 FROM public.user_profiles WHERE campus_or_college='Synthetic UR campus outside CST')
   OR NOT EXISTS(SELECT 1 FROM public.leadership_terms WHERE is_historical_baseline AND governance_note LIKE '%CST%') THEN RAISE EXCEPTION 'Institutional provenance/scope lost'; END IF;
END $$;
ROLLBACK;

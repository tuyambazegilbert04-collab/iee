BEGIN;
CREATE FUNCTION pg_temp.sid(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.reject(statement text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN BEGIN EXECUTE statement; EXCEPTION WHEN OTHERS THEN IF SQLSTATE=expected THEN RETURN; END IF; RAISE EXCEPTION 'Expected %, got %: %',expected,SQLSTATE,SQLERRM; END;
 RAISE EXCEPTION 'Security violation succeeded: %',statement;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.reject(text,text) TO authenticated,anon,service_role;
-- R1 parent eligibility and external-provider attribution, with no network reads.
INSERT INTO public.media_assets(id,provider,lifecycle_state,category_folder,title,mime_type,static_asset_key)
 VALUES('10000000-0000-4000-8000-000000000140','static_repo','active','portraits','Synthetic parent-test portrait','image/jpeg','synthetic/portrait.jpg');
INSERT INTO public.media_assets(id,provider,lifecycle_state,category_folder,title,mime_type,flickr_static_url,source_page_url,attribution_credit)
 VALUES('10000000-0000-4000-8000-000000000142','flickr','active','gallery','Synthetic external reference','image/jpeg','https://live.staticflickr.com/synthetic.jpg','https://www.flickr.com/photos/ieeerwanda/synthetic/','Synthetic attribution');
INSERT INTO public.leadership_terms(id,slug,label) VALUES('10000000-0000-4000-8000-000000000141','synthetic-parent-term','Synthetic term');
INSERT INTO public.officer_profiles(term_id,role_title,responsibility_summary,portrait_media_id,portrait_consent_status,publication_status,published_at)
 VALUES('10000000-0000-4000-8000-000000000141','Synthetic test role','Synthetic test responsibility','10000000-0000-4000-8000-000000000140','verified_consented','published','2026-01-01Z');
INSERT INTO public.gallery_items(album_id,media_asset_id,caption,publication_status,published_at)
 VALUES('00000000-0000-4000-8000-000000000014','10000000-0000-4000-8000-000000000142','Synthetic parent gallery test','published','2026-01-01Z');
SET LOCAL ROLE anon;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.get_public_media(ARRAY['10000000-0000-4000-8000-000000000140','10000000-0000-4000-8000-000000000142']::uuid[])) THEN RAISE EXCEPTION 'Draft parent media leaked'; END IF; END $$;
RESET ROLE;
UPDATE public.leadership_terms SET publication_status='published',published_at='2026-01-01Z' WHERE id='10000000-0000-4000-8000-000000000141';
UPDATE public.gallery_albums SET publication_status='published',published_at='2026-01-01Z' WHERE id='00000000-0000-4000-8000-000000000014';
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.get_public_media(ARRAY['10000000-0000-4000-8000-000000000140','10000000-0000-4000-8000-000000000142']::uuid[]))<>2 THEN RAISE EXCEPTION 'Published parents did not enable safe media'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.get_public_media(ARRAY['10000000-0000-4000-8000-000000000142']::uuid[]) WHERE source_page_url='https://www.flickr.com/photos/ieeerwanda/synthetic/' AND attribution_credit='Synthetic attribution') THEN RAISE EXCEPTION 'Flickr attribution lost'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.officer_profiles_public_v WHERE term_id='10000000-0000-4000-8000-000000000141') THEN RAISE EXCEPTION 'Safe officer view blocked'; END IF;
END $$;
RESET ROLE;
-- Five roles, database-authoritative claims, and explicit aal1/aal2 permissions.
DO $$ DECLARE n integer; expected public.admin_role; BEGIN
 FOR n IN 101..106 LOOP
  expected:=CASE n WHEN 101 THEN 'ADMIN' WHEN 102 THEN 'ADMIN' WHEN 103 THEN 'APPROVER' WHEN 104 THEN 'EDITOR' WHEN 105 THEN 'COORDINATOR' ELSE 'VIEWER' END;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.sid(n),'aal','aal1','role','ADMIN','user_metadata',jsonb_build_object('role','ADMIN'))::text,true);
  SET LOCAL ROLE authenticated;
  IF public.current_active_role() IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Claim role spoofed database role'; END IF;
  IF public.has_admin_permission('content.publish') OR public.has_admin_permission('team.manage') OR public.has_admin_permission('contact.view_pii') THEN RAISE EXCEPTION 'aal1 elevated'; END IF;
  IF public.has_admin_permission('content.edit') IS DISTINCT FROM (n IN (101,102,103,104)) THEN RAISE EXCEPTION 'Editorial capability mismatch'; END IF;
  IF public.has_admin_permission('events.manage') IS DISTINCT FROM (n<>106) THEN RAISE EXCEPTION 'Operations capability mismatch'; END IF;
  IF public.has_admin_permission('imaginary.permission') THEN RAISE EXCEPTION 'Unknown permission allowed'; END IF;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.sid(n),'aal','aal2')::text,true);
  SET LOCAL ROLE authenticated;
  IF public.has_admin_permission('content.publish') IS DISTINCT FROM (n IN (101,102,103))
   OR public.has_admin_permission('team.manage') IS DISTINCT FROM (n IN (101,102))
   OR public.has_admin_permission('contact.view_pii') IS DISTINCT FROM (n IN (101,102,103)) THEN RAISE EXCEPTION 'aal2 permission mismatch'; END IF;
  RESET ROLE;
 END LOOP;
END $$;
DO $$ DECLARE doc jsonb; BEGIN
 FOR doc IN SELECT value FROM jsonb_array_elements('[{"aal":"aal2"},{"sub":"not-a-uuid","aal":"aal2"},{"sub":"10000000-0000-4000-8000-000000000107","aal":"aal2"},{"sub":"10000000-0000-4000-8000-000000000108","aal":"aal2"}]') LOOP
  PERFORM set_config('request.jwt.claims',doc::text,true); SET LOCAL ROLE authenticated;
  IF public.current_active_role() IS NOT NULL OR public.has_admin_permission('team.manage') THEN RAISE EXCEPTION 'Missing/inactive/invalid identity authorized'; END IF; RESET ROLE;
 END LOOP;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000104","aal":"aal1"}',true);
SET LOCAL ROLE authenticated;
UPDATE public.events SET title='Synthetic editor changed own draft' WHERE id='10000000-0000-4000-8000-000000000120';
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE id='10000000-0000-4000-8000-000000000120' AND title='Synthetic editor changed own draft') THEN RAISE EXCEPTION 'Own draft update did not occur'; END IF;
 IF EXISTS(SELECT 1 FROM public.events_public_v WHERE id='10000000-0000-4000-8000-000000000120') THEN RAISE EXCEPTION 'Staff public view included draft'; END IF;
 IF EXISTS(SELECT 1 FROM public.events WHERE id='10000000-0000-4000-8000-000000000121') THEN RAISE EXCEPTION 'Cross-resource draft exposed'; END IF;
END $$;
SELECT pg_temp.reject($q$UPDATE public.events SET publication_status='published',published_at=now() WHERE id='10000000-0000-4000-8000-000000000120'$q$,'42501');
SELECT pg_temp.reject($q$UPDATE public.events SET created_by='10000000-0000-4000-8000-000000000101' WHERE id='10000000-0000-4000-8000-000000000120'$q$,'42501');
SELECT pg_temp.reject($q$UPDATE public.user_profiles SET is_active=false WHERE id='10000000-0000-4000-8000-000000000104'$q$,'42501');
SELECT pg_temp.reject($q$INSERT INTO public.user_role_assignments(user_id,role) VALUES('10000000-0000-4000-8000-000000000104','ADMIN')$q$,'42501');
SELECT pg_temp.reject($q$SELECT consent_evidence_note FROM public.officer_profiles$q$,'42501');
SELECT pg_temp.reject($q$SELECT * FROM public.site_settings$q$,'42501');
SELECT pg_temp.reject($q$SELECT * FROM public.media_assets$q$,'42501');
SELECT pg_temp.reject($q$SELECT public.get_staff_submission('00000000-0000-4000-8000-000000000009')$q$,'42501');
SELECT pg_temp.reject($q$SELECT public.finalize_admin_invitation('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000104','Synthetic')$q$,'42501');
RESET ROLE;
DO $$ BEGIN
 IF (SELECT updated_by FROM public.events WHERE id='10000000-0000-4000-8000-000000000120')<>'10000000-0000-4000-8000-000000000104'::uuid THEN RAISE EXCEPTION 'Audit actor not derived'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_activity_logs WHERE actor_user_id='10000000-0000-4000-8000-000000000104' AND action='content.updated') THEN RAISE EXCEPTION 'Audit absent'; END IF;
END $$;
-- Scoped coordinator RPC, viewer denial, and override MFA.
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000105","aal":"aal1"}',true);
SET LOCAL ROLE authenticated;
SELECT public.update_staff_session('00000000-0000-4000-8000-000000000016','{"title":"Synthetic assigned operation"}');
SELECT pg_temp.reject($q$SELECT public.update_staff_session('10000000-0000-4000-8000-000000000124','{"title":"Wrong resource"}')$q$,'42501');
SELECT pg_temp.reject($q$SELECT public.update_staff_session('00000000-0000-4000-8000-000000000016','{"attendance_override_until":null}')$q$,'42501');
SELECT pg_temp.reject($q$SELECT public.update_staff_session('00000000-0000-4000-8000-000000000016','{"created_by":null}')$q$,'42501');
RESET ROLE;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000106","aal":"aal2"}',true);
SET LOCAL ROLE authenticated;
SELECT pg_temp.reject($q$SELECT public.update_staff_session('00000000-0000-4000-8000-000000000016','{"title":"Viewer write"}')$q$,'42501');
RESET ROLE;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000103","aal":"aal2"}',true);
SET LOCAL ROLE authenticated;
UPDATE public.events SET publication_status='published',published_at='2026-01-01Z' WHERE id='10000000-0000-4000-8000-000000000120';
SELECT pg_temp.reject($q$UPDATE public.events SET published_at='2099-01-01Z' WHERE id='10000000-0000-4000-8000-000000000120'$q$,'23514');
SELECT public.get_staff_submission('00000000-0000-4000-8000-000000000009');
SELECT pg_temp.reject($q$SELECT public.set_staff_role('10000000-0000-4000-8000-000000000104','ADMIN','Unauthorized promotion')$q$,'42501');
RESET ROLE;
SELECT set_config('request.jwt.claims','{}',true);
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.events_public_v WHERE id='00000000-0000-4000-8000-000000000015')<>1 THEN RAISE EXCEPTION 'Positive public read failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.events_public_v WHERE id IN ('10000000-0000-4000-8000-000000000121','10000000-0000-4000-8000-000000000122','10000000-0000-4000-8000-000000000123')) THEN RAISE EXCEPTION 'Draft/archived/future leaked'; END IF;
 IF (SELECT count(*) FROM public.get_public_settings(ARRAY['branch_identity','synthetic_identity']))<>1 THEN RAISE EXCEPTION 'Public settings projection failed'; END IF;
 IF (SELECT count(*) FROM public.get_public_media(ARRAY['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003']::uuid[]))<>1 THEN RAISE EXCEPTION 'Public media eligibility failed'; END IF;
 IF EXISTS(SELECT 1 FROM public.get_public_media(array_fill('00000000-0000-4000-8000-000000000002'::uuid,ARRAY[51]))) THEN RAISE EXCEPTION 'Unbounded RPC'; END IF;
END $$;
SELECT pg_temp.reject($q$SELECT consent_evidence_note FROM public.officer_profiles_public_v$q$,'42703');
SELECT pg_temp.reject($q$SELECT public.is_publicly_visible_media('00000000-0000-4000-8000-000000000002')$q$,'42501');
SELECT pg_temp.reject($q$SELECT * FROM legacy_archive.events_raw$q$,'42501');
SELECT pg_temp.reject($q$SELECT * FROM public.admin_invitations$q$,'42501');
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.content_revisions WHERE entity_type='event' AND entity_id='10000000-0000-4000-8000-000000000120'
  AND status_at_snapshot='published' AND created_by='10000000-0000-4000-8000-000000000103') THEN RAISE EXCEPTION 'Authorized publication snapshot absent'; END IF;
 IF EXISTS(SELECT 1 FROM public.content_revisions WHERE snapshot_json ?| ARRAY['team_members_json','source_submission_id','created_by','approved_by']) THEN RAISE EXCEPTION 'Private metadata copied into editorial snapshot'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000101","aal":"aal2"}',true);
SET LOCAL ROLE authenticated;
UPDATE public.officer_profiles SET portrait_consent_status='verified_consented' WHERE id='00000000-0000-4000-8000-000000000011';
UPDATE public.officer_profiles SET consent_verified_at='2099-01-01Z' WHERE id='00000000-0000-4000-8000-000000000011';
RESET ROLE;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM public.officer_profiles WHERE id='00000000-0000-4000-8000-000000000011' AND consent_verified_by='10000000-0000-4000-8000-000000000101' AND consent_verified_at<=now()) THEN RAISE EXCEPTION 'Consent verifier/time forged'; END IF; END $$;
SELECT set_config('request.jwt.claims','{}',true);
-- Safety of private settings when incorrectly marked public.
SELECT pg_temp.reject($q$UPDATE public.site_settings SET is_public=true WHERE key='synthetic_identity'$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.site_settings SET value_json='{"secret":"synthetic"}' WHERE key='branch_identity'$q$,'23514');
DO $$ BEGIN
 IF has_schema_privilege('projection_owner','public','CREATE') OR EXISTS(SELECT 1 FROM pg_roles WHERE rolname='projection_owner' AND (rolcanlogin OR rolbypassrls OR rolsuper)) THEN RAISE EXCEPTION 'Projection owner unsafe'; END IF;
 IF pg_has_role('anon','projection_owner','MEMBER') OR pg_has_role('authenticated','projection_owner','SET') THEN RAISE EXCEPTION 'Projection role assumable'; END IF;
END $$;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
   AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND p.prosrc ~* 'set_config[[:space:]]*\(') THEN
  RAISE EXCEPTION 'Callable claim-context setter detected'; END IF;
END $$;
ROLLBACK;

-- Synthetic fixture only. This script is never an automatic Supabase seed.
CREATE FUNCTION pg_temp.test_id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$ SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
INSERT INTO auth.users(id,email) VALUES(pg_temp.test_id(1),'synthetic@example.invalid');
INSERT INTO public.user_profiles(id,email,full_name,campus_or_college,academic_department)
 VALUES(pg_temp.test_id(1),'synthetic@example.invalid','Synthetic Officer','Synthetic UR campus outside CST','Synthetic department');
INSERT INTO public.media_assets(id,provider,lifecycle_state,category_folder,title,mime_type)
 VALUES(pg_temp.test_id(2),'imagekit','active','events','Synthetic asset','image/jpeg'),
 (pg_temp.test_id(3),'imagekit','active','portraits','Synthetic portrait','image/jpeg');
INSERT INTO public.media_asset_versions(id,media_asset_id,version_number,imagekit_file_id,imagekit_file_path,bytes)
 VALUES(pg_temp.test_id(4),pg_temp.test_id(2),1,'synthetic-1','/synthetic/1.jpg',100),
 (pg_temp.test_id(5),pg_temp.test_id(3),1,'synthetic-2','/synthetic/2.jpg',100);
UPDATE public.media_assets SET current_version_id=CASE id WHEN pg_temp.test_id(2) THEN pg_temp.test_id(4) ELSE pg_temp.test_id(5) END;
INSERT INTO public.email_templates(id,slug,name,category,editor_mode,draft_subject)
 VALUES(pg_temp.test_id(6),'synthetic-template','Synthetic template','event_lifecycle','custom_html','Synthetic');
INSERT INTO public.email_template_versions(id,template_id,version,subject_template,compiled_sanitized_html,plain_text_template,approved_by)
 VALUES(pg_temp.test_id(7),pg_temp.test_id(6),1,'Synthetic','<p>Synthetic</p>','Synthetic',pg_temp.test_id(1));
UPDATE public.email_templates SET approved_version=1,status='approved';
INSERT INTO public.forms(id,slug,title,form_purpose,draft_schema_json)
 VALUES(pg_temp.test_id(8),'synthetic-attendance','Synthetic attendance','session_attendance',
 '{"version":1,"fields":[{"id":"full_name","type":"SHORT_TEXT","label":"Full name","order":0,"visible":true,"required":true,"validation":{"minLength":2,"maxLength":160}},{"id":"email","type":"EMAIL","label":"Email","order":1,"visible":true,"required":true,"validation":{"minLength":5,"maxLength":254}}]}');
INSERT INTO public.form_versions(form_id,version,schema_json,privacy_notice_text)
 SELECT id,1,draft_schema_json,'Synthetic privacy notice for local test data only.' FROM public.forms;
UPDATE public.forms SET published_version=1,status='published',published_at='2026-01-01Z';
INSERT INTO public.form_submissions(id,form_id,form_version,submitter_email,submitter_name,responses_json,retention_expires_at)
 VALUES(pg_temp.test_id(9),pg_temp.test_id(8),1,'synthetic@example.invalid','Synthetic Submitter','{}','2030-01-01Z');
INSERT INTO public.leadership_terms(id,slug,label,is_historical_baseline,governance_note)
 VALUES(pg_temp.test_id(10),'synthetic-historical','Synthetic historical term',true,'Synthetic CST provenance note; no verified identity claimed.');
INSERT INTO public.officer_profiles(id,term_id,role_title,responsibility_summary,portrait_media_id,portrait_consent_status)
 VALUES(pg_temp.test_id(11),pg_temp.test_id(10),'Synthetic historical role','Synthetic historical responsibilities',pg_temp.test_id(3),'historical_owner_authorized');
INSERT INTO public.site_settings(id,key,category,value_json)
 VALUES(pg_temp.test_id(12),'synthetic_identity','identity','{"university":"Synthetic UR-wide fixture"}');
INSERT INTO public.technical_communities(id,slug,name,affiliation_tier,tier_badge_label,summary)
 VALUES(pg_temp.test_id(13),'synthetic-society','Synthetic global society','global_ieee_society','Global IEEE society','Synthetic society description, not a local chapter.');
INSERT INTO public.gallery_albums(id,slug,title,summary,category,cover_media_id)
 VALUES(pg_temp.test_id(14),'synthetic-gallery','Synthetic gallery','Synthetic gallery description','synthetic',pg_temp.test_id(2));
INSERT INTO public.events(id,slug,title,summary,category,host_campus,starts_at,ends_at,venue_name,cover_media_id,gallery_album_id)
 VALUES(pg_temp.test_id(15),'synthetic-event','Synthetic event','Synthetic event description for migration testing','synthetic','Synthetic UR-wide campus','2027-01-01 10:00Z','2027-01-01 12:00Z','Synthetic venue',pg_temp.test_id(2),pg_temp.test_id(14));
UPDATE public.gallery_albums SET event_id=pg_temp.test_id(15);
INSERT INTO public.event_sessions(id,event_id,title,session_type,location,session_date,start_time,end_time,attendance_opens_at,attendance_closes_at,checkin_form_id)
 VALUES(pg_temp.test_id(16),pg_temp.test_id(15),'Synthetic session','WORKSHOP','Synthetic venue','2027-01-01','10:00','12:00','2027-01-01 10:00Z','2027-01-01 12:00Z',pg_temp.test_id(8));
INSERT INTO public.news_articles(id,slug,title,excerpt,category,related_event_id,related_album_id)
 VALUES(pg_temp.test_id(17),'synthetic-news','Synthetic news','Synthetic news excerpt for relationship tests','synthetic',pg_temp.test_id(15),pg_temp.test_id(14));
INSERT INTO public.projects(id,slug,title,summary,technical_domain,project_stage,source_submission_id,host_campus_or_college)
 VALUES(pg_temp.test_id(18),'synthetic-project','Synthetic concept','Synthetic proposed focus track','synthetic','concept',pg_temp.test_id(9),'Synthetic UR college outside CST');
INSERT INTO public.research_entries(id,slug,title,entry_type,summary,source_submission_id)
 VALUES(pg_temp.test_id(19),'synthetic-research','Synthetic research guide','reading_guide','Synthetic guide, no student publication claim',pg_temp.test_id(9));
INSERT INTO public.opportunities(id,slug,name,category,summary,external_url)
 VALUES(pg_temp.test_id(20),'synthetic-opportunity','Synthetic opportunity','synthetic','Synthetic opportunity description','https://example.invalid/opportunity');
INSERT INTO public.resources(id,slug,anchor_id,title,category,summary,media_asset_id)
 VALUES(pg_temp.test_id(21),'synthetic-resource','synthetic-resource','Synthetic resource','synthetic','Synthetic resource description',pg_temp.test_id(2));
INSERT INTO public.gallery_items(id,album_id,media_asset_id,caption)
 VALUES(pg_temp.test_id(22),pg_temp.test_id(14),pg_temp.test_id(2),'Synthetic gallery caption');
INSERT INTO public.content_revisions(id,entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json)
 VALUES(pg_temp.test_id(23),'event',pg_temp.test_id(15),1,'draft','{"title":"Synthetic event"}');

-- Synthetic SQL identity claims/records only. Genuine Auth tests are separate.
CREATE FUNCTION pg_temp.sid(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
INSERT INTO auth.users(id,email,email_confirmed_at)
 SELECT pg_temp.sid(n),'security-'||n||'@example.invalid',CASE WHEN n=109 THEN NULL ELSE now() END FROM generate_series(101,110) n;
INSERT INTO public.user_profiles(id,email,full_name,is_active)
 SELECT pg_temp.sid(n),'security-'||n||'@example.invalid','Synthetic Security Role '||n,n<>108 FROM generate_series(101,108) n WHERE n<>107;
INSERT INTO public.user_role_assignments(user_id,role)
 SELECT pg_temp.sid(n),r::public.admin_role FROM (VALUES(101,'ADMIN'),(102,'ADMIN'),(103,'APPROVER'),(104,'EDITOR'),(105,'COORDINATOR'),(106,'VIEWER'),(108,'EDITOR')) choice(n,r);
INSERT INTO public.events(id,slug,title,summary,category,starts_at,ends_at,venue_name,created_by,publication_status,published_at)
 SELECT pg_temp.sid(n),'security-event-'||n,'Synthetic security event '||n,'Synthetic event description for authorization testing','synthetic','2027-01-01 10:00Z','2027-01-01 12:00Z','Synthetic venue',
 CASE WHEN n=120 THEN pg_temp.sid(104) ELSE pg_temp.sid(101) END,
 CASE WHEN n=122 THEN 'archived'::public.publication_status WHEN n=123 THEN 'published'::public.publication_status ELSE 'draft'::public.publication_status END,
 CASE WHEN n=123 THEN '2099-01-01Z'::timestamptz ELSE NULL END FROM generate_series(120,123) n;
INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by)
 VALUES(pg_temp.sid(105),'event_session','00000000-0000-4000-8000-000000000016',pg_temp.sid(101));
INSERT INTO public.event_sessions(id,event_id,title,session_type,location,session_date,start_time,end_time,attendance_opens_at,attendance_closes_at,checkin_form_id)
 VALUES(pg_temp.sid(124),'00000000-0000-4000-8000-000000000015','Synthetic unassigned session','WORKSHOP','Synthetic venue','2027-01-01','10:00','12:00','2027-01-01 10:00Z','2027-01-01 12:00Z','00000000-0000-4000-8000-000000000008');
UPDATE public.events SET publication_status='published',published_at='2026-01-01Z' WHERE id='00000000-0000-4000-8000-000000000015';
UPDATE public.media_assets SET delivery_visibility='private_restricted' WHERE id='00000000-0000-4000-8000-000000000003';
UPDATE public.media_asset_versions SET lifecycle_state='active' WHERE id='00000000-0000-4000-8000-000000000005';
INSERT INTO public.site_settings(id,key,category,value_json,is_public,publication_status,published_at)
 VALUES(pg_temp.sid(125),'branch_identity','identity','{"display_name":"Synthetic IEEE UR-wide identity","working_identity":true}',true,'published','2026-01-01Z');

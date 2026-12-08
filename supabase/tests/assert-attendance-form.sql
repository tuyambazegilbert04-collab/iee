BEGIN;
CREATE FUNCTION pg_temp.test_id(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE
AS $$ SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
CREATE FUNCTION pg_temp.reject(statement text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE statement;
 EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE=expected THEN RETURN; END IF;
  RAISE EXCEPTION 'Expected %, got %: %',expected,SQLSTATE,SQLERRM;
 END;
 RAISE EXCEPTION 'Invalid attendance operation succeeded: %',statement;
END $$;
CREATE FUNCTION pg_temp.copy_session(n integer, form_n integer, status text) RETURNS void LANGUAGE sql AS $$
 INSERT INTO public.event_sessions SELECT (jsonb_populate_record(NULL::public.event_sessions,
  to_jsonb(s)||jsonb_build_object('id',pg_temp.test_id(n),'checkin_form_id',pg_temp.test_id(form_n),'checkin_status',status))).*
 FROM public.event_sessions s WHERE id=pg_temp.test_id(16)
$$;
INSERT INTO public.forms(id,slug,title,form_purpose,draft_schema_json)
 SELECT pg_temp.test_id(n),'synthetic-form-'||n,'Synthetic lifecycle form',purpose,f.draft_schema_json
 FROM public.forms f CROSS JOIN (VALUES(301,'session_attendance'),(302,'general_institutional'),
 (303,'session_attendance'),(304,'session_attendance')) choice(n,purpose) WHERE f.id=pg_temp.test_id(8);
INSERT INTO public.form_versions(form_id,version,schema_json,privacy_notice_text,published_at)
 SELECT id,1,draft_schema_json,'Synthetic privacy notice for lifecycle tests only.','2026-01-01Z'
 FROM public.forms WHERE id IN (pg_temp.test_id(302),pg_temp.test_id(303),pg_temp.test_id(304));
UPDATE public.forms SET status=CASE WHEN id=pg_temp.test_id(303) THEN 'archived' ELSE 'published' END,
 published_version=1,published_at=CASE WHEN id=pg_temp.test_id(304) THEN '2099-01-01Z'::timestamptz ELSE '2026-01-01Z'::timestamptz END
 WHERE id IN(pg_temp.test_id(302),pg_temp.test_id(303),pg_temp.test_id(304));
-- Legitimate draft configuration, including a draft/general or archived form.
SELECT pg_temp.copy_session(311,301,'draft');
SELECT pg_temp.copy_session(312,302,'draft');
SELECT pg_temp.copy_session(313,303,'draft');
SELECT pg_temp.copy_session(314,8,'scheduled');
SELECT pg_temp.copy_session(315,8,'open');
-- INSERT eligibility and FK failures.
SELECT pg_temp.reject('SELECT pg_temp.copy_session(321,301,''open'')','23514');
SELECT pg_temp.reject('SELECT pg_temp.copy_session(322,302,''scheduled'')','23514');
SELECT pg_temp.reject('SELECT pg_temp.copy_session(323,303,''open'')','23514');
SELECT pg_temp.reject('SELECT pg_temp.copy_session(324,304,''open'')','23514');
SELECT pg_temp.reject('SELECT pg_temp.copy_session(325,999,''open'')','23503');
SELECT pg_temp.reject('SELECT pg_temp.copy_session(326,999,''draft'')','23503');
-- UPDATE activation and reassignment, including future-publication rejection.
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_status='open' WHERE id=pg_temp.test_id(311)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_status='scheduled' WHERE id=pg_temp.test_id(312)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_form_id=pg_temp.test_id(302) WHERE id=pg_temp.test_id(315)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_form_id=pg_temp.test_id(999) WHERE id=pg_temp.test_id(315)$q$,'23503');
-- Reopening a closed session by override is an active lifecycle transition.
UPDATE public.event_sessions SET checkin_status='closed' WHERE id=pg_temp.test_id(311);
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET attendance_override_until=statement_timestamp()+interval '1 hour' WHERE id=pg_temp.test_id(311)$q$,'23514');
UPDATE public.event_sessions SET checkin_form_id=pg_temp.test_id(8),attendance_override_until=statement_timestamp()+interval '1 hour' WHERE id=pg_temp.test_id(311);
-- Active forms cannot change type, be unpublished/archived or lose a real version.
SELECT pg_temp.reject($q$UPDATE public.forms SET form_purpose='general_institutional' WHERE id=pg_temp.test_id(8)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET status='draft' WHERE id=pg_temp.test_id(8)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET status='archived' WHERE id=pg_temp.test_id(8)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET published_at='2099-01-01Z' WHERE id=pg_temp.test_id(8)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET published_version=999 WHERE id=pg_temp.test_id(8)$q$,'23514');
SELECT pg_temp.reject($q$UPDATE public.forms SET published_version=NULL WHERE id=pg_temp.test_id(8)$q$,'23514');
-- A missing version cannot be hidden by the existing deferred FK at activation.
SET CONSTRAINTS ALL DEFERRED;
UPDATE public.forms SET status='published',published_at='2026-01-01Z',published_version=999 WHERE id=pg_temp.test_id(301);
SELECT pg_temp.reject('SELECT pg_temp.copy_session(327,301,''open'')','23514');
UPDATE public.forms SET status='draft',published_version=NULL WHERE id=pg_temp.test_id(301);
-- Legitimate publication of a new immutable snapshot preserves submitted version 1.
INSERT INTO public.form_versions(form_id,version,schema_json,privacy_notice_text)
 SELECT id,2,draft_schema_json,'Synthetic new immutable privacy notice for tests only.' FROM public.forms WHERE id=pg_temp.test_id(8);
UPDATE public.forms SET published_version=2 WHERE id=pg_temp.test_id(8);
DO $$ BEGIN
 IF (SELECT form_version FROM public.form_submissions WHERE id=pg_temp.test_id(9))<>1
  OR NOT EXISTS(SELECT 1 FROM public.form_versions WHERE form_id=pg_temp.test_id(8) AND version=1) THEN RAISE EXCEPTION 'Historical submission changed'; END IF;
END $$;
-- No attendance_records table exists in 5.2B: a transactional test-only FK
-- probe represents a completed record. Its schema/table are rolled back below.
CREATE SCHEMA attendance_test;
CREATE TABLE attendance_test.completed_attendance_probe(session_id uuid REFERENCES public.event_sessions(id),form_id uuid,form_version integer,
 FOREIGN KEY(form_id,form_version) REFERENCES public.form_versions(form_id,version));
INSERT INTO attendance_test.completed_attendance_probe VALUES(pg_temp.test_id(315),pg_temp.test_id(8),1);
UPDATE public.event_sessions SET checkin_status='closed',attendance_override_until=NULL WHERE checkin_form_id=pg_temp.test_id(8);
UPDATE public.event_sessions SET checkin_status='archived' WHERE id=pg_temp.test_id(315);
UPDATE public.forms SET status='archived' WHERE id=pg_temp.test_id(8);
DO $$ BEGIN
 IF (SELECT count(*) FROM attendance_test.completed_attendance_probe)<>1 OR (SELECT count(*) FROM public.form_submissions)<>1
  OR (SELECT checkin_form_id FROM public.event_sessions WHERE id=pg_temp.test_id(315))<>pg_temp.test_id(8) THEN RAISE EXCEPTION 'Historical attendance/submission lost'; END IF;
END $$;
SELECT pg_temp.reject($q$UPDATE public.event_sessions SET checkin_status='open' WHERE id=pg_temp.test_id(315)$q$,'23514');
-- Closed/archived history does not prevent normal subsequent form maintenance.
UPDATE public.forms SET form_purpose='general_institutional' WHERE id=pg_temp.test_id(8);
ROLLBACK;

-- Targeted Phase 5.2B correction. Earlier migrations are immutable.
-- No data repair/deletion, new tables, public grants or attendance API activation.
-- CLI 3.5.0 does not add an enclosing transaction for this migration.
BEGIN;
SET LOCAL lock_timeout = '5s';
SELECT pg_catalog.pg_advisory_xact_lock(512006);
LOCK TABLE public.forms,public.event_sessions,public.form_versions IN SHARE ROW EXCLUSIVE MODE;

-- Serialize the narrow form/session configuration boundary before executor tuple
-- locks. All future privileged writers must acquire this gate before explicit row
-- locks too; deadlock/serialization failures require whole-transaction retry.
CREATE FUNCTION public.attendance_form_write_gate() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(512006);
 RETURN NULL;
END $$;
CREATE TRIGGER attendance_form_write_gate BEFORE INSERT OR UPDATE OR DELETE ON public.forms
 FOR EACH STATEMENT EXECUTE FUNCTION public.attendance_form_write_gate();
CREATE TRIGGER attendance_session_write_gate BEFORE INSERT OR UPDATE OR DELETE ON public.event_sessions
 FOR EACH STATEMENT EXECUTE FUNCTION public.attendance_form_write_gate();
CREATE TRIGGER attendance_version_write_gate BEFORE INSERT OR UPDATE OR DELETE ON public.form_versions
 FOR EACH STATEMENT EXECUTE FUNCTION public.attendance_form_write_gate();

CREATE FUNCTION public.attendance_session_needs_form(s public.event_sessions) RETURNS boolean
LANGUAGE sql VOLATILE SET search_path = '' AS $$
 SELECT s.checkin_status IN ('scheduled','open') OR
  (s.checkin_status='closed' AND s.attendance_override_until>statement_timestamp())
$$;
CREATE FUNCTION public.attendance_form_is_eligible(f public.forms) RETURNS boolean
LANGUAGE sql VOLATILE SET search_path = '' AS $$
 SELECT coalesce(f.form_purpose='session_attendance' AND f.status='published'
   AND f.published_at IS NOT NULL AND f.published_at<=statement_timestamp()
   AND f.published_version IS NOT NULL
   AND EXISTS(SELECT 1 FROM public.form_versions v
     WHERE v.form_id=f.id AND v.version=f.published_version
       AND v.published_at<=statement_timestamp()),false)
$$;

CREATE FUNCTION public.enforce_session_attendance_form() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE selected_form public.forms;
BEGIN
 -- Draft setup and genuinely inactive historical sessions retain the original FK
 -- contract; no new publication restriction is imposed on their configuration.
 IF NOT coalesce(public.attendance_session_needs_form(NEW),false) THEN RETURN NEW; END IF;
 -- A transaction with an older RR/serializable snapshot must not miss a session
 -- committed while it waited on the lifecycle gate. Retry the configuration write
 -- at READ COMMITTED, where the VOLATILE checks obtain fresh post-lock snapshots.
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN
  RAISE EXCEPTION 'Attendance lifecycle writes require READ COMMITTED retry' USING ERRCODE='40001'; END IF;
 SELECT * INTO selected_form FROM public.forms WHERE id=NEW.checkin_form_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Attendance form missing' USING ERRCODE='23503'; END IF;
 IF NOT public.attendance_form_is_eligible(selected_form) THEN
  RAISE EXCEPTION 'Active session requires a published attendance form and valid published version' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_session_attendance_form BEFORE INSERT OR UPDATE ON public.event_sessions
 FOR EACH ROW EXECUTE FUNCTION public.enforce_session_attendance_form();

CREATE FUNCTION public.protect_active_attendance_form() RETURNS trigger
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
BEGIN
 IF (NEW.form_purpose,NEW.status,NEW.published_at,NEW.published_version)
   IS NOT DISTINCT FROM (OLD.form_purpose,OLD.status,OLD.published_at,OLD.published_version) THEN RETURN NEW; END IF;
 IF current_setting('transaction_isolation') NOT IN ('read committed','read uncommitted') THEN
  RAISE EXCEPTION 'Attendance lifecycle writes require READ COMMITTED retry' USING ERRCODE='40001'; END IF;
 IF EXISTS(SELECT 1 FROM public.event_sessions s WHERE s.checkin_form_id=OLD.id
    AND public.attendance_session_needs_form(s))
   AND NOT public.attendance_form_is_eligible(NEW) THEN
  RAISE EXCEPTION 'Form change would invalidate an active attendance session' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_active_attendance_form BEFORE UPDATE ON public.forms
 FOR EACH ROW EXECUTE FUNCTION public.protect_active_attendance_form();

-- Reject already-invalid ACTIVE data instead of silently closing/repointing it.
-- Existing draft, closed (without live override), and archived history is untouched.
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.event_sessions s JOIN public.forms f ON f.id=s.checkin_form_id
   WHERE public.attendance_session_needs_form(s) AND NOT public.attendance_form_is_eligible(f)) THEN
  RAISE EXCEPTION 'Existing active session has an ineligible attendance form; reconcile explicitly before migration' USING ERRCODE='23514'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.attendance_form_write_gate(),
 public.attendance_session_needs_form(public.event_sessions),public.attendance_form_is_eligible(public.forms),
 public.enforce_session_attendance_form(),public.protect_active_attendance_form()
 FROM PUBLIC,anon,authenticated,service_role,projection_owner;
COMMIT;

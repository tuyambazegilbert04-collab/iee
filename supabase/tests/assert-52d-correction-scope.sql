BEGIN;
CREATE FUNCTION pg_temp.correction_snapshot() RETURNS text LANGUAGE sql AS $$
 SELECT md5((SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY id),'[]')::text FROM public.attendance_records a)||
 (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]')::text FROM public.attendance_corrections c)||
 (SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY id),'[]')::text FROM public.audit_activity_logs l))
$$;
CREATE FUNCTION pg_temp.correct_as(who integer,aal text,target uuid,extra jsonb DEFAULT '{}') RETURNS text LANGUAGE plpgsql AS $$
DECLARE result text:='00000';
BEGIN
 PERFORM set_config('request.jwt.claims',(extra||jsonb_build_object('sub','10000000-0000-4000-8000-'||lpad(who::text,12,'0'),'aal',aal))::text,true);
 PERFORM set_config('role','authenticated',true);
 BEGIN PERFORM public.op_correct_attendance(target,'voided','Synthetic authorized correction reason');
 EXCEPTION WHEN OTHERS THEN GET STACKED DIAGNOSTICS result=RETURNED_SQLSTATE;END;
 PERFORM set_config('role','none',true);RETURN result;
END $$;
CREATE FUNCTION pg_temp.expect_correction_denied(who integer,aal text,target uuid,code text DEFAULT '42501',extra jsonb DEFAULT '{}') RETURNS void LANGUAGE plpgsql AS $$
DECLARE before_state text:=pg_temp.correction_snapshot(); actual text;
BEGIN
 actual:=pg_temp.correct_as(who,aal,target,extra);
 IF actual<>code OR pg_temp.correction_snapshot()<>before_state THEN RAISE EXCEPTION 'Correction denial/mutation assertion failed for synthetic role %',who; END IF;
END $$;
DO $$ DECLARE target uuid:=(SELECT id FROM public.attendance_records WHERE session_id=(SELECT id FROM operational_fixture.ids WHERE k='session')); s uuid:=(SELECT id FROM operational_fixture.ids WHERE k='session'); e uuid:=(SELECT id FROM operational_fixture.ids WHERE k='event'); n integer; result text;
BEGIN
 -- Missing assignment and fabricated JWT scope cannot grant correction authority.
 PERFORM pg_temp.expect_correction_denied(103,'aal2',target);
 PERFORM pg_temp.expect_correction_denied(103,'aal2',target,'42501',jsonb_build_object('resource_ids',jsonb_build_array(s),'role','ADMIN'));
 -- An assignment to another real session is not authority for this record.
 INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by) VALUES('10000000-0000-4000-8000-000000000103','event_session','00000000-0000-4000-8000-000000000016','10000000-0000-4000-8000-000000000101');
 PERFORM pg_temp.expect_correction_denied(103,'aal2',target);
 DELETE FROM public.staff_resource_assignments WHERE user_id='10000000-0000-4000-8000-000000000103';
 INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by) VALUES('10000000-0000-4000-8000-000000000103','event_session',s,'10000000-0000-4000-8000-000000000101');
 PERFORM pg_temp.expect_correction_denied(103,'aal1',target);
 SELECT count(*) INTO n FROM public.audit_activity_logs;
 result:=pg_temp.correct_as(103,'aal2',target);
 IF result<>'00000' OR(SELECT count(*) FROM public.audit_activity_logs)<>n+1 THEN RAISE EXCEPTION 'Assigned Approver correction failed: %',result; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.attendance_corrections WHERE attendance_id=target AND actor_id='10000000-0000-4000-8000-000000000103' AND before_json='{"attendance_status":"present"}' AND after_json='{"attendance_status":"voided"}')
 OR NOT EXISTS(SELECT 1 FROM public.audit_activity_logs WHERE action='attendance_corrected' AND target_id=target::text AND actor_user_id='10000000-0000-4000-8000-000000000103' AND actor_role='APPROVER') THEN RAISE EXCEPTION 'Correction actor/audit corrupted'; END IF;
 DELETE FROM public.staff_resource_assignments WHERE user_id='10000000-0000-4000-8000-000000000103';
 PERFORM pg_temp.expect_correction_denied(103,'aal2',target);
 -- Event assignment is inherited from the authoritative record's session.
 INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by) VALUES('10000000-0000-4000-8000-000000000103','event',e,'10000000-0000-4000-8000-000000000101');
 IF pg_temp.correct_as(103,'aal2',target)<>'00000' THEN RAISE EXCEPTION 'Assigned event scope rejected'; END IF;
 PERFORM pg_temp.expect_correction_denied(103,'aal2',e,'23503');
 PERFORM pg_temp.expect_correction_denied(103,'aal2',gen_random_uuid(),'23503');
 -- Scope never substitutes for the approved granular permission or MFA.
 INSERT INTO public.staff_resource_assignments(user_id,resource_type,resource_id,assigned_by) VALUES('10000000-0000-4000-8000-000000000104','event_session',s,'10000000-0000-4000-8000-000000000101'),('10000000-0000-4000-8000-000000000105','event_session',s,'10000000-0000-4000-8000-000000000101');
 PERFORM pg_temp.expect_correction_denied(104,'aal2',target);
 PERFORM pg_temp.expect_correction_denied(105,'aal2',target);
 PERFORM pg_temp.expect_correction_denied(106,'aal2',target);
 PERFORM pg_temp.expect_correction_denied(101,'aal1',target);
 IF pg_temp.correct_as(101,'aal2',target)<>'00000' THEN RAISE EXCEPTION 'Branch-wide Admin privilege removed'; END IF;
END $$;
ROLLBACK;

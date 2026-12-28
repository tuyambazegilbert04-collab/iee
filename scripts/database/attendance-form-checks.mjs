import {readFileSync} from 'node:fs';
import {join} from 'node:path';
export async function verifyAttendanceForm({root,sql,file,spawnSQL,pass}) {
 const sid='00000000-0000-4000-8000-000000000016',fid='00000000-0000-4000-8000-000000000008';
 const body=readFileSync(join(root,'supabase/migrations/20261207000600_attendance_form_integrity.sql'),'utf8');
 // Insert fault probes before the file's own COMMIT, never after it.
 const txBody=body.replace(/^BEGIN;$/m,'').replace(/^COMMIT;\s*$/m,'');
 // Copilot's counterexample, explicitly made ACTIVE so the retained ability to
 // configure a legitimate draft is not misreported as a continuing defect.
 sql(`BEGIN; UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}';
  UPDATE public.forms SET form_purpose='general_institutional',status='draft' WHERE id='${fid}';
  DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM public.event_sessions s JOIN public.forms f ON f.id=s.checkin_form_id
   WHERE s.id='${sid}' AND s.checkin_status='open' AND f.status='draft' AND f.form_purpose='general_institutional') THEN RAISE EXCEPTION 'Counterexample not reproduced'; END IF; END $$; ROLLBACK;`);
 pass('T-REL-01 attendance: reproduced pre-0006 active session with draft/general form');
 const fail=(q,text)=>{let denied=false;try{sql(q);}catch(e){if(!e.message.includes(text))throw e;denied=true;}if(!denied)throw new Error(`Expected rejection: ${text}`);};
 // Legacy bad ACTIVE data must fail installation without silently rewriting it.
 fail(`BEGIN; UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}';
  UPDATE public.forms SET status='draft' WHERE id='${fid}'; ${txBody} COMMIT;`,'Existing active session');
 if(sql("SELECT to_regprocedure('public.enforce_session_attendance_form()') IS NULL").trim()!=='t') throw new Error('Failed migration retained enforcement objects');
 pass('T-MIG-01 attendance: rejects existing invalid active rows without data repair');
 fail(`BEGIN; ${txBody} DO $$ BEGIN RAISE EXCEPTION 'INJECTED_0006'; END $$; COMMIT;`,'INJECTED_0006');
 if(sql("SELECT to_regprocedure('public.enforce_session_attendance_form()') IS NULL").trim()!=='t') throw new Error('0006 rollback left helpers');
 sql(body);
 pass('T-MIG-01 attendance: migration 0006 rollback/retry succeeds');
 file('supabase/tests/assert-attendance-form.sql');
 pass('T-REL-01 attendance: insert/update eligibility, version/lifecycle guards, draft configuration and historical preservation');
 fail(`BEGIN ISOLATION LEVEL REPEATABLE READ; UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}'; COMMIT;`,'READ COMMITTED retry');
 pass('attendance lifecycle rejects stale-snapshot isolation with retry-required failure');
 const workers=[];
 const worker=()=>{
  const child=spawnSQL();workers.push(child);let output='',errors='';const waiting=[];
  child.stdout.on('data',b=>{output+=b.toString();for(const w of waiting)if(output.includes(w.text))w.resolve();});
  child.stderr.on('data',b=>{errors+=b.toString();});
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(errors||`worker exited ${code}`)));});done.catch(()=>{});
  return {child,done,ready:text=>new Promise((resolve,reject)=>{
   if(output.includes(text))return resolve();
   const timer=setTimeout(()=>reject(new Error('Attendance barrier timeout')),5000);
   waiting.push({text,resolve:()=>{clearTimeout(timer);resolve();}});
   done.then(()=>{clearTimeout(timer);reject(new Error('Worker ended before barrier'));},e=>{clearTimeout(timer);reject(e);});
  })};
 };
 try {
  const a=worker();a.child.stdin.write(`BEGIN; UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}'; SELECT 'ACTIVATED';\n`);await a.ready('ACTIVATED');
  fail(`SET lock_timeout='250ms'; UPDATE public.forms SET status='archived' WHERE id='${fid}'`,'lock timeout');
  a.child.stdin.end('COMMIT;\n');await a.done;
  fail(`UPDATE public.forms SET status='archived' WHERE id='${fid}'`,'invalidate an active');
  pass('attendance concurrency: activation-first blocks archival, then rejects invalidating change');
  sql(`UPDATE public.event_sessions SET checkin_status='draft' WHERE id='${sid}'`);
  const b=worker();b.child.stdin.write(`BEGIN; UPDATE public.forms SET status='draft' WHERE id='${fid}'; SELECT 'UNPUBLISHED';\n`);await b.ready('UNPUBLISHED');
  fail(`SET lock_timeout='250ms'; UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}'`,'lock timeout');
  b.child.stdin.end('COMMIT;\n');await b.done;
  fail(`UPDATE public.event_sessions SET checkin_status='open' WHERE id='${sid}'`,'published attendance form');
  sql(`UPDATE public.forms SET status='published' WHERE id='${fid}'`);
  pass('attendance concurrency: form-change-first blocks activation, then rejects ineligible form');
 } finally {for(const child of workers)if(child.exitCode===null)child.stdin.end('ROLLBACK;\n');}
 // No API-facing privilege is introduced by corrective trigger helpers.
 sql(`DO $$ DECLARE actor text; fn oid; BEGIN
  FOREACH actor IN ARRAY ARRAY['anon','authenticated','service_role','projection_owner'] LOOP
   FOR fn IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    AND p.proname IN ('attendance_form_write_gate','attendance_session_needs_form','attendance_form_is_eligible','enforce_session_attendance_form','protect_active_attendance_form') LOOP
    IF has_function_privilege(actor,fn,'EXECUTE') THEN RAISE EXCEPTION 'Attendance helper exposed'; END IF;
   END LOOP;
  END LOOP;
 END $$;`);
 pass('attendance correction helpers remain inaccessible to API/projection roles');
}

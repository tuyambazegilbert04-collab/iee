import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {verifyBaselineChecksums} from './security-checks.mjs';
import {randomBytes,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {capability,generateOtp,otpDigest,verifyOtp} from './attendance-proof.mjs';
export async function verifyOperational({root,sql,file,spawnSQL,pass}){
 verifyBaselineChecksums(root);
 const context={pepper:randomBytes(32),challengeId:randomUUID(),sessionId:randomUUID(),registrationId:randomUUID(),generation:1,code:'000007'};
 const digest=otpDigest(context);assert(verifyOtp(context,digest));for(const key of ['challengeId','sessionId','registrationId'])assert(!verifyOtp({...context,[key]:randomUUID()},digest));assert(!verifyOtp({...context,generation:2},digest));assert(!verifyOtp({...context,code:'000008'},digest));assert.equal(capability().token.length,64);for(let i=0;i<100;i++)assert.match(generateOtp(),/^\d{6}$/);pass('T-R4 trusted-runtime CSPRNG/HMAC purpose, identity, generation and leading-zero proofs');
 for(const name of readdirSync(join(root,'supabase/migrations')).filter(n=>/^2026120800(09|10|11|12)00_/.test(n)).sort()){
  const body=readFileSync(join(root,'supabase/migrations',name),'utf8');
  const fingerprint=()=>sql("SELECT md5(coalesce(string_agg(pg_get_functiondef(p.oid),'' ORDER BY p.oid),'')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'").trim();
  const before=fingerprint();let denied=false;try{sql(body.replace(/^COMMIT;\s*$/m,"DO $$ BEGIN RAISE EXCEPTION 'INJECTED_OPERATIONAL'; END $$; COMMIT;"));}catch(e){if(!e.message.includes('INJECTED_OPERATIONAL'))throw e;denied=true;}
  if(!denied||fingerprint()!==before)throw new Error('Operational rollback failure');pass(`T-MIG operational rollback ${name}`);sql(body);pass(`T-MIG operational retry ${name}`);
 }
 file('supabase/tests/operational-fixture.sql');
 for(const name of ['media','delivery','attendance','access']){file('supabase/tests/assert-operational-'+name+'.sql');pass('operational '+name+' assertions');}
 async function race(first,blocked,after,label){
  const child=spawnSQL();let output='',errors='';const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',c=>c===0?resolve():reject(new Error(errors||'worker failed')))});done.catch(()=>{});
  const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('OP barrier timeout')),10000);child.stdout.on('data',v=>{output+=v.toString();if(output.includes('OP_READY')){clearTimeout(timer);resolve()}});child.stderr.on('data',v=>errors+=v.toString());done.catch(e=>{clearTimeout(timer);reject(e)})});
  try{child.stdin.write(`BEGIN; ${first}; SELECT 'OP_READY';\n`);await ready;let waits=false;try{sql(`SET lock_timeout='250ms'; ${blocked}`)}catch(e){if(!e.message.includes('lock timeout'))throw e;waits=true}if(!waits)throw new Error('Missing serialization '+label);child.stdin.end('COMMIT;\n');await done;sql(after);pass(label)}finally{if(child.exitCode===null)child.stdin.end('ROLLBACK;\n')}
 }
 await race('SELECT pg_advisory_xact_lock(512011)','SELECT public.op_mail_gate()','SELECT public.op_mail_gate()','T-CCC concurrent quota serialization');
 const submit="SELECT public.op_submit_form((SELECT id FROM operational_fixture.ids WHERE k='walkin_form'),1,'{\"full_name\":\"Race Person\",\"email\":\"race@example.invalid\"}','50000000-0000-4000-8000-000000000099')";
 await race('SELECT pg_advisory_xact_lock(512006)',submit,submit,'T-FORM concurrent submission serialization');

 const admission="SELECT public.op_admit_attendance((SELECT id FROM operational_fixture.ids WHERE k='session'),repeat('a',64),'{\"full_name\":\"Registered Person\",\"email\":\"registered@example.invalid\"}','50000000-0000-4000-8000-000000000088',repeat('e',64),repeat('f',64),repeat('b',64))";
 await race(admission,admission,`DO $$ BEGIN IF (${admission.replace('SELECT ','')})->>'status'<>'EXISTING' OR(SELECT count(*) FROM public.attendance_records WHERE session_id=(SELECT id FROM operational_fixture.ids WHERE k='session'))<>1 THEN RAISE EXCEPTION 'concurrent duplicate attendance';END IF;END $$;`,'T-R4 concurrent admission has one winner and identical retry');
 sql("UPDATE public.media_assets SET lifecycle_state='trashed',trashed_at=now() WHERE id=(SELECT id FROM operational_fixture.ids WHERE k='asset')");
 const attach="INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role) VALUES((SELECT id FROM operational_fixture.ids WHERE k='asset'),'event',(SELECT id FROM operational_fixture.ids WHERE k='event'),'inline_body')";
 await race("SELECT public.op_media_delete((SELECT id FROM operational_fixture.ids WHERE k='asset'),'manual_trash_purge')",attach,`DO $$ BEGIN BEGIN ${attach}; RAISE EXCEPTION 'attach unexpectedly succeeded'; EXCEPTION WHEN check_violation THEN NULL;END;END $$;`,'T-R2-V concurrent media fence rejects attachment after commit');
 verifyBaselineChecksums(root);pass('0001–0008 frozen manifests preserved');
}

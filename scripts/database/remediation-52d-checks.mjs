import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
export function verify52dFrozen(root){
 for(const manifest of ['supabase/migrations.sha256','supabase/security-migrations.sha256','supabase/operational-migrations.sha256'])for(const line of readFileSync(join(root,manifest),'utf8').trim().split('\n')){
  const [hash,path]=line.split(/\s+/);if(createHash('sha256').update(readFileSync(join(root,path))).digest('hex')!==hash)throw new Error('Frozen reviewed migration changed: '+path);
 }
}
export async function verify52dRemediation({root,sql,file,spawnSQL,pass}){
 verify52dFrozen(root);
 file('supabase/tests/reproduce-52d-defects.sql');pass('D1/D2 reproduced on pre-0013 schema: unassigned correction and conflicting encrypted replay');
 const name='supabase/migrations/20261208001300_correction_scope_and_pass_replay.sql';const body=readFileSync(join(root,name),'utf8');
 const fingerprint=()=>sql("SELECT md5(pg_get_functiondef('public.op_correct_attendance(uuid,text,text)'::regprocedure)||pg_get_functiondef('public.op_reserve_delivery_envelope(text,text,uuid,jsonb,public.email_priority,text,timestamptz,text)'::regprocedure))").trim();
 const before=fingerprint();let failed=false;
 try{sql(body.replace(/^COMMIT;\s*$/m,"DO $$ BEGIN RAISE EXCEPTION 'INJECTED_0013'; END $$; COMMIT;"));}catch(e){if(!e.message.includes('INJECTED_0013'))throw e;failed=true;}
 if(!failed||before!==fingerprint()||sql("SELECT count(*) FROM pg_attribute WHERE attrelid='public.email_outbox_queue'::regclass AND attname='credential_payload_fingerprint' AND NOT attisdropped").trim()!=='0')throw new Error('0013 rollback did not restore schema/functions');pass('0013 injected rollback restores functions and queue schema');
 sql(body);pass('0013 retry installs corrective migration');
 file('supabase/tests/assert-52d-correction-scope.sql');pass('D1 scoped correction, MFA, roles, forged/revoked scope and immutable rejection audit checks');
 file('supabase/tests/assert-52d-pass-replay.sql');pass('D2 identical/conflicting ciphertext/key replays before/after scrubbing and separate delivery generation');
 for(const [index,cipher,key] of [[1,'synthetic-concurrent-B','key-1'],[2,'synthetic-concurrent-A','key-2']]){
  const envelope=String(index).repeat(64),recipient=String(index+2).repeat(64);
  const reserve=(payload,version)=>`SELECT public.op_reserve_delivery_envelope('${envelope}','registration_pass',(SELECT id FROM operational_fixture.ids WHERE k='template_version'),jsonb_build_array(jsonb_build_object('key','${recipient}','email','concurrent@example.invalid','ciphertext','${payload}','key_version','${version}')),'P1_TRANSACTIONAL','registration_pass','2099-01-01Z')`;
  const first=reserve('synthetic-concurrent-A','key-1'),conflict=reserve(cipher,key);
  const budget=Number(sql("SELECT coalesce(sum(p1_claimed),0) FROM public.email_daily_quota_ledger WHERE quota_date_utc=current_date").trim());
  const child=spawnSQL();let out='',err='';const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',c=>c===0?resolve():reject(new Error(err||'replay worker failed')))});done.catch(()=>{});
  const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('replay barrier timeout')),10000);child.stdout.on('data',v=>{out+=v.toString();if(out.includes('REPLAY_READY')){clearTimeout(timer);resolve()}});child.stderr.on('data',v=>err+=v.toString());done.catch(e=>{clearTimeout(timer);reject(e)})});
  try{
   child.stdin.write(`BEGIN; ${first}; SELECT 'REPLAY_READY';\n`);await ready;
   let blocked=false;try{sql(`SET lock_timeout='250ms'; ${conflict}`)}catch(e){if(!e.message.includes('lock timeout'))throw e;blocked=true;}if(!blocked)throw new Error('Conflicting concurrent envelope did not serialize');
   child.stdin.end('COMMIT;\n');await done;
   let rejected=false;try{sql(conflict)}catch(e){if(!e.message.includes('IDEMPOTENCY_PAYLOAD_MISMATCH'))throw e;rejected=true;}if(!rejected)throw new Error('Conflicting replay committed');
   if(sql(`SELECT count(*)=1 AND bool_and(credential_payload_ciphertext='synthetic-concurrent-A' AND credential_key_version='key-1' AND reservation_state='reserved') FROM public.email_outbox_queue WHERE envelope_key='${envelope}'`).trim()!=='t'||Number(sql('SELECT p1_claimed FROM public.email_daily_quota_ledger WHERE quota_date_utc=current_date').trim())!==budget+1)throw new Error('Concurrent replay duplicated budget or changed credential state');
   pass('D2 concurrent '+(index===1?'ciphertext':'key-version')+' conflict serialized without duplicate reservation');
  }finally{if(child.exitCode===null)child.stdin.end('ROLLBACK;\n')}
 }
 verify52dFrozen(root);pass('0001–0012 and all three frozen checksum manifests preserved');
}

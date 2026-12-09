import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
export function verifyBaselineChecksums(root) {
 for(const manifest of ['supabase/migrations.sha256','supabase/security-migrations.sha256']) for(const line of readFileSync(join(root,manifest),'utf8').trim().split('\n')) {
  const [expected,path]=line.split(/\s+/);if(createHash('sha256').update(readFileSync(join(root,path))).digest('hex')!==expected) throw new Error(`Frozen migration changed: ${path}`);
 }
}
export async function verifySecurity({root,sql,file,spawnSQL,sqlAsAuthenticator,pass}) {
 verifyBaselineChecksums(root);
 for(const name of readdirSync(join(root,'supabase/migrations')).filter(n=>/^20261207000[78]00_/.test(n)).sort()) {
  const body=readFileSync(join(root,'supabase/migrations',name),'utf8');
  const inner=body.replace(/^BEGIN;$/m,'').replace(/^COMMIT;\s*$/m,'');
  const before=sql(`SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'`).trim();
  let failed=false;
  try{sql(`BEGIN; ${inner} DO $$ BEGIN RAISE EXCEPTION 'INJECTED_SECURITY'; END $$; COMMIT;`);}catch(e){if(!e.message.includes('INJECTED_SECURITY'))throw e;failed=true;}
  if(!failed||sql(`SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'`).trim()!==before) throw new Error('Security migration rollback mismatch');
  pass(`security rollback: ${name}`);sql(body);pass(`security retry: ${name}`);
 }
 file('supabase/tests/security-fixture.sql');
 file('supabase/tests/assert-security.sql');pass('T-RBAC / T-R1 synthetic claims: roles, MFA, scope, actor integrity, privilege denial and positive/negative projections');
 file('supabase/tests/assert-invitations.sql');pass('T-RBAC-04..05: invitation binding/idempotency and last-admin removal/cascade guards');
 for(const role of ['anon','authenticated','service_role']) {
  if(sqlAsAuthenticator(`SET ROLE ${role}; SELECT current_user`).trim()!==role)throw new Error('Role denial probe did not enter intended API role');
  let denied=false;try{sqlAsAuthenticator(`SET ROLE ${role}; SET ROLE projection_owner;`);}catch(e){if(!e.message.includes('permission denied'))throw e;denied=true;}
  if(!denied)throw new Error('Projection role assumed');
 }
 sql('CREATE ROLE synthetic_projection_hop NOLOGIN NOINHERIT; GRANT projection_owner TO synthetic_projection_hop;');
 for(const role of ['anon','authenticated','service_role']) {
  let denied=false;try{sqlAsAuthenticator(`SET ROLE ${role}; GRANT synthetic_projection_hop TO ${role};`);}catch(e){if(!e.message.includes('permission denied')&&!/is a reserved role, only superusers can modify it/.test(e.message))throw e;denied=true;}
  if(!denied)throw new Error('Indirect role escalation');
  if(sql(`SELECT pg_has_role('${role}','synthetic_projection_hop','MEMBER') OR pg_has_role('${role}','projection_owner','MEMBER')`).trim()!=='f')throw new Error('Indirect membership acquired despite denial');
 }
 sql('DROP ROLE synthetic_projection_hop;');pass('direct and indirect privileged role assumption/escalation denied');
 // Genuine concurrent administrator removals, using the same fixed local transport.
 const a='10000000-0000-4000-8000-000000000101',b='10000000-0000-4000-8000-000000000102';
 const child=spawnSQL();let output='',errors='';
 const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(errors||'admin worker failed')));});done.catch(()=>{});
 const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Admin barrier timeout')),5000);child.stdout.on('data',v=>{output+=v.toString();if(output.includes('DEMOTED')){clearTimeout(timer);resolve();}});child.stderr.on('data',v=>{errors+=v.toString();});done.catch(e=>{clearTimeout(timer);reject(e);});});
 try{
  child.stdin.write(`BEGIN; UPDATE public.user_role_assignments SET role='VIEWER' WHERE user_id='${a}'; SELECT 'DEMOTED';\n`);await ready;
  let blocked=false;try{sql(`SET lock_timeout='250ms'; UPDATE public.user_profiles SET is_active=false WHERE id='${b}'`);}catch(e){if(!e.message.includes('lock timeout'))throw e;blocked=true;}
  if(!blocked)throw new Error('Admin mutation bypassed gate');child.stdin.end('COMMIT;\n');await done;
  let denied=false;try{sql(`UPDATE public.user_profiles SET is_active=false WHERE id='${b}'`);}catch(e){if(!e.message.includes('LAST_ACTIVE_ADMIN_PROTECTED'))throw e;denied=true;}
  if(!denied)throw new Error('Final admin lost');
  sql(`UPDATE public.user_role_assignments SET role='ADMIN' WHERE user_id='${a}'`);
 } finally{if(child.exitCode===null)child.stdin.end('ROLLBACK;\n');}
 pass('T-RBAC concurrency: demotion-first serializes deactivation and preserves last administrator');
 verifyBaselineChecksums(root);pass('0001–0006 SHA-256 inventory unchanged');
}

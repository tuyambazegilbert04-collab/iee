import {verifyCompletenessFrozen} from './completeness-checks.mjs';
// Genuine local GoTrue + PostgREST JWT/TOTP tests. No injected SQL JWT claims.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {verifyBaselineChecksums} from './security-checks.mjs';
if(process.argv.length!==2)throw new Error('No connection arguments');
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
verifyBaselineChecksums(root);verifyCompletenessFrozen(root);
const temp=mkdtempSync('/tmp/ieee-security-auth-'),project=`ieee-auth-${randomBytes(4).toString('hex')}`,container=`supabase_db_${project}`;
const env={PATH:`${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,LANG:'C',LC_ALL:'C',TZ:'UTC',TMPDIR:temp,DOCKER_HOST:'unix:///var/run/docker.sock'};
let started=false,checks=0;
const exec=(cmd,args,input)=>{const r=spawnSync(cmd,args,{env,cwd:temp,input,encoding:'utf8',timeout:240000,maxBuffer:8*1024*1024});if(r.error||r.status!==0)throw new Error(`${cmd}: ${r.error?.message||r.stderr||'command failed'}`);return r.stdout;};
const cli=(...args)=>exec('npx',['--yes','supabase@3.5.0','--workdir',temp,'--yes',...args]);
const docker=(args,input)=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...args],input);
const sql=q=>docker(['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],q);
const lit=v=>`'${v.replaceAll("'","''")}'`;
const assert=(v,label)=>{if(!v)throw new Error(label);};
const ok=(r,label)=>{if(r.error)throw new Error(`${label}: ${r.error.code||r.error.status||'failed'}`);return r.data;};
const denied=(r,label)=>assert(Boolean(r.error),label);
const pass=label=>{checks++;console.log(`PASS actual Auth/API: ${label}`);};
function totp(secret){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of secret.replace(/=+$/,''))bits+=alphabet.indexOf(c.toUpperCase()).toString(2).padStart(5,'0');const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();return ((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).toString().padStart(6,'0');}
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
try {
 mkdirSync(join(temp,'supabase/migrations'),{recursive:true});
 let config=readFileSync(join(root,'supabase/config.toml'),'utf8').replace(/^project_id = .*/m,`project_id = "${project}"`).replace('55322','57322').replace('55320','57320').replace('55321','57321')
  .replace('[api]\nenabled = false','[api]\nenabled = true').replace('[auth]\nenabled = false',`[auth]\nenabled = true\nsite_url = "http://127.0.0.1:57321"\nenable_signup = false\nenable_anonymous_sign_ins = false`);
 config+=`\n[auth.email]\nenable_confirmations = true\n\n[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = true\n`;
 writeFileSync(join(temp,'supabase/config.toml'),config);
 const names=readdirSync(join(root,'supabase/migrations')).filter(n=>n.endsWith('.sql')).sort();
 for(const n of names)copyFileSync(join(root,'supabase/migrations',n),join(temp,'supabase/migrations',n));
 assert(/^3\.5\.0\s*$/m.test(cli('--version')),'Wrong CLI');cli('config','validate');
 assert(!docker(['ps','-a','--filter',`name=^/${container}$`,'--format','{{.Names}}']).trim(),'Project collision');
 started=true;
 console.log(`Starting isolated Auth/API project ${project} (no mail services)...`);
 cli('start','--exclude','realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor');
 const services=docker(['ps','--format','{{.Names}}']).trim().split('\n').filter(n=>n.endsWith(project));
 assert(services.length===4&&['db','auth','kong','rest'].every(n=>services.includes(`supabase_${n}_${project}`)),'Unexpected Auth/API service set');
 pass('only database, local Auth, gateway and REST services enabled; mail disabled');
 const status=JSON.parse(cli('status','--output','json'));
 const url=status.API_URL||status.api_url||'http://127.0.0.1:57321',anon=status.ANON_KEY||status.anon_key,serviceKey=status.SERVICE_ROLE_KEY||status.service_role_key;
 assert(new URL(url).origin==='http://127.0.0.1:57321'&&anon&&serviceKey,'Missing local-only keys');
 const service=createClient(url,serviceKey,options),publicClient=createClient(url,anon,options);
 // Immutable checksum protection plus actual CLI history, never a hosted URL.
 assert(sql('SELECT count(*) FROM supabase_migrations.schema_migrations').trim()===String(names.length),'Auth project migration history');
 sql(readFileSync(join(root,'supabase/tests/institutional-fixture.sql'),'utf8'));
 sql("UPDATE public.events SET publication_status='published',published_at='2026-01-01Z' WHERE id='00000000-0000-4000-8000-000000000015'");
 const people={};
 for(const [label,role] of [['admin','ADMIN'],['second','ADMIN'],['approver','APPROVER'],['editor','EDITOR'],['coordinator','COORDINATOR'],['viewer','VIEWER'],['outsider',null]]) {
  const email=`${project}-${label}@example.invalid`,password=randomBytes(24).toString('base64url')+'1a!';
  const created=ok(await service.auth.admin.createUser({email,password,email_confirm:true}),'local confirmed user creation');
  const id=created.user.id;
  if(label==='admin')sql(`SELECT public.bootstrap_initial_admin(${lit(id)},'Synthetic local Auth admin')`);
  else if(role)sql(`INSERT INTO public.user_profiles(id,email,full_name) VALUES(${lit(id)},${lit(email)},'Synthetic local Auth ${label}'); INSERT INTO public.user_role_assignments(user_id,role) VALUES(${lit(id)},${lit(role)});`);
  const client=createClient(url,anon,options),signed=ok(await client.auth.signInWithPassword({email,password}),'password grant');
  ok(await client.auth.getUser(signed.session.access_token),'server JWT verification');
  people[label]={id,email,client,token:signed.session.access_token};
  const current=ok(await client.rpc('current_active_role'),'actual role read');assert(current===role,'Actual JWT role mismatch');
  assert(ok(await client.rpc('has_admin_permission',{p_perm:'content.publish'}),'aal1 capability')===false,'Actual aal1 publish allowed');
 }
 pass('all five roles plus unprovisioned user use real Auth-issued/verified aal1 JWTs');
 const own=randomUUID(),other=randomUUID();
 for(const [id,creator] of [[own,people.editor.id],[other,people.second.id]])sql(`INSERT INTO public.events(id,slug,title,summary,category,starts_at,ends_at,venue_name,created_by) VALUES(${lit(id)},${lit('jwt-'+id)},'Synthetic JWT draft','Synthetic real-JWT access fixture description','synthetic','2027-01-01 10:00Z','2027-01-01 12:00Z','Synthetic',${lit(creator)});`);
 ok(await people.editor.client.from('events').update({title:'Synthetic JWT editor changed own draft'}).eq('id',own),'editor draft write');
 assert(ok(await people.editor.client.from('events_public_v').select('id').eq('id',own),'staff public projection').length===0,'Public view included staff draft');
 assert(ok(await people.editor.client.from('events').select('id').eq('id',other),'cross-resource read').length===0,'Cross-resource exposed');
 denied(await people.editor.client.from('events').update({publication_status:'published',published_at:'2026-01-01T00:00:00Z'}).eq('id',own),'Editor published');
 denied(await people.editor.client.from('user_role_assignments').update({role:'ADMIN'}).eq('user_id',people.editor.id),'Direct promotion allowed');
 ok(await people.editor.client.auth.updateUser({data:{role:'ADMIN',aal:'aal2'}}),'client metadata update');
 ok(await people.editor.client.auth.refreshSession(),'JWT refresh');
 assert(ok(await people.editor.client.rpc('current_active_role'),'metadata role check')==='EDITOR','Metadata elevated role');
 assert(ok(await people.editor.client.rpc('has_admin_permission',{p_perm:'content.publish'}),'metadata aal check')===false,'Metadata elevated aal');
 pass('real editor JWT scope, publication denial and writable metadata cannot elevate roles/MFA');
 denied(await people.admin.client.rpc('get_provider_quota_snapshots'),'Actual aal1 quota access');
 for(const label of ['admin','approver']) {
  const p=people[label];
  const enrolled=ok(await p.client.auth.mfa.enroll({factorType:'totp',friendlyName:'Synthetic local factor'}),'TOTP enroll');
  const challenged=ok(await p.client.auth.mfa.challengeAndVerify({factorId:enrolled.id,code:totp(enrolled.totp.secret)}),'actual TOTP verify');
  const jwt=challenged.access_token;assert(jwt,'MFA token absent');ok(await p.client.auth.getUser(jwt),'MFA JWT server verification');
  assert(JSON.parse(Buffer.from(jwt.split('.')[1],'base64url').toString()).aal==='aal2','Server token not aal2');
  assert(ok(await p.client.rpc('has_admin_permission',{p_perm:'content.publish'}),'aal2 publisher')===true,'Actual MFA not authorized');
 }
 ok(await people.approver.client.from('events').update({publication_status:'published',published_at:'2026-01-01T00:00:00Z'}).eq('id',own),'genuine aal2 publication');
 assert(ok(await publicClient.from('events_public_v').select('id').eq('id',own),'positive published visibility').length===1,'MFA publication absent');
 pass('real TOTP enrollment/challenge yields aal2; approver can publish after MFA');
 const p=people.editor.token.split('.');p[1]=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(p[1],'base64url').toString()),sub:people.admin.id,aal:'aal2'})).toString('base64url');
 const tampered=p.join('.');const bad=await fetch(url+'/rest/v1/rpc/has_admin_permission',{method:'POST',headers:{apikey:anon,Authorization:`Bearer ${tampered}`,'Content-Type':'application/json'},body:'{"p_perm":"team.manage"}'});
 assert(bad.status===401,'Tampered signature accepted');
 denied(await people.editor.client.auth.getUser(tampered),'Auth accepted tampered JWT');
 const missing=await fetch(url+'/rest/v1/rpc/set_staff_role',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({p_user:people.editor.id,p_role:'ADMIN',p_reason:'Synthetic forbidden operation'})});
 assert(missing.status>=400,'Missing identity accepted');
 pass('PostgREST rejects tampered JWT signature/sub/aal and missing authenticated identity');
 // Every authenticated RPC is challenged with an extra claim-context parameter.
 // PostgREST must not dispatch a function accepting arbitrary named SQL context.
 const rpcProbes={security_user_id:{},current_active_role:{},is_mfa_aal2:{},has_admin_permission:{p_perm:'team.manage'},
  can_access_scoped_resource:{p_resource_type:'event',p_resource_id:other,p_creator_id:people.editor.id},
  set_staff_role:{p_user:people.editor.id,p_role:'ADMIN',p_reason:'Synthetic forbidden'},
  set_staff_active:{p_user:people.editor.id,p_active:true},assign_staff_resource:{p_user:people.editor.id,p_type:'event',p_resource:other},
  create_admin_invitation:{p_email:'synthetic-injection@example.invalid',p_role:'ADMIN',p_name:'Synthetic'},
  can_access_event:{p_event:other},save_site_setting:{p_id:randomUUID(),p_key:'branch_identity',p_category:'identity',p_value:{display_name:'Synthetic'},p_public:true,p_status:'draft',p_published_at:null},
  get_staff_submission:{p_id:'00000000-0000-4000-8000-000000000009'},update_staff_session:{p_id:'00000000-0000-4000-8000-000000000016',p_patch:{title:'Synthetic'}},
  get_public_settings:{p_keys:['branch_identity']},get_public_media:{p_ids:['00000000-0000-4000-8000-000000000002']}};
 for(const [name,params] of Object.entries(rpcProbes))denied(await people.editor.client.rpc(name,{...params,'request.jwt.claims':{sub:people.admin.id,aal:'aal2'}}),`RPC ${name} accepted injected context`);
 for(const name of ['set_config','exec_sql','query','is_trusted_database_actor','append_security_audit','bootstrap_initial_admin'])
  denied(await people.editor.client.rpc(name,{setting_name:'request.jwt.claims',new_value:'{}',is_local:true}),'Unsafe callable SQL context entry');
 const inaccessible=await fetch(url+'/rest/v1/rpc/set_config',{method:'POST',headers:{apikey:anon,Authorization:`Bearer ${people.editor.token}`,'Content-Profile':'pg_catalog','Content-Type':'application/json'},body:'{"setting_name":"request.jwt.claims","new_value":"{}","is_local":true}'});
 assert(inaccessible.status>=400,'Catalog schema RPC exposed');
 assert(ok(await people.editor.client.rpc('current_active_role'),'post-injection identity')==='EDITOR','RPC context injection persisted');
 assert(ok(await people.editor.client.rpc('has_admin_permission',{p_perm:'content.publish'}),'post-injection MFA')===false,'RPC context injection elevated');
 pass('all authenticated RPC signatures reject claim-context injection; SQL/catalog setters cannot be reached or chained');

 denied(await publicClient.from('media_assets').select('*'),'Raw media exposed');
 denied(await publicClient.from('site_settings').select('*'),'Raw settings exposed');
 denied(await people.viewer.client.rpc('get_staff_submission',{p_id:'00000000-0000-4000-8000-000000000009'}),'Viewer PII exposed');
 denied(await people.outsider.client.rpc('get_staff_submission',{p_id:'00000000-0000-4000-8000-000000000009'}),'Unprovisioned PII exposed');
 assert(ok(await publicClient.rpc('get_public_media',{p_ids:['00000000-0000-4000-8000-000000000002']}),'public media RPC').length===1,'Public media RPC failed');
 pass('actual anonymous/unprovisioned JWT boundaries and bounded public media projection');
 denied(await service.rpc('bootstrap_initial_admin',{p_user:people.outsider.id,p_full_name:'Synthetic forbidden bootstrap'}),'Service API bootstrap exposed');
 const invite=ok(await people.admin.client.rpc('create_admin_invitation',{p_email:people.outsider.email,p_role:'VIEWER',p_name:'Synthetic actual Auth invitee'}),'MFA invitation creation');
 ok(await service.rpc('claim_admin_invitation',{p_token:invite.token}),'trusted invitation claim');
 denied(await service.rpc('finalize_admin_invitation',{p_invite_id:invite.id,p_auth_user_id:people.editor.id,p_full_name:'Wrong synthetic identity'}),'Wrong Auth identity accepted');
 for(let i=0;i<2;i++)ok(await service.rpc('finalize_admin_invitation',{p_invite_id:invite.id,p_auth_user_id:people.outsider.id,p_full_name:'Synthetic verified invitee'}),'verified email-bound finalize');
 assert(ok(await people.outsider.client.rpc('current_active_role'),'new role current DB')==='VIEWER','Invite role not bound');
 ok(await people.admin.client.rpc('set_staff_active',{p_user:people.outsider.id,p_active:false}),'deactivate staff');
 assert(ok(await people.outsider.client.rpc('current_active_role'),'stale JWT revocation')===null,'Deactivated JWT retained privileges');
 pass('real verified Auth email binding, idempotent service finalization and stale-JWT deactivation');
 // The Auth delete endpoint invokes the actual auth.users FK cascade.
 sql(`UPDATE public.user_profiles SET is_active=false WHERE id=${lit(people.second.id)}`);
 denied(await service.auth.admin.deleteUser(people.admin.id),'Auth cascade removed final administrator');
 ok(await service.auth.admin.getUserById(people.admin.id),'protected Auth account still present');
 // GoTrue owns its managed DB role; do not grant SET ROLE to the test caller.
 // Inspect only the presence of the exact guard marker in its logs, never print
 // or persist raw Auth logs, tokens, TOTP seeds or credentials.
 const authLog=spawnSync('/usr/bin/docker',['-H','unix:///var/run/docker.sock','logs',`supabase_auth_${project}`],{env,encoding:'utf8',timeout:10000,maxBuffer:4*1024*1024});
 assert(authLog.status===0&&(authLog.stdout+authLog.stderr).includes('LAST_ACTIVE_ADMIN_PROTECTED'),'Auth deletion did not report exact last-admin guard');
 sql(`UPDATE public.user_profiles SET is_active=true WHERE id=${lit(people.second.id)}`);
 const nonlastDeletion=await service.auth.admin.deleteUser(people.second.id);
 if(nonlastDeletion.error){
  const diagnostic=spawnSync('/usr/bin/docker',['-H','unix:///var/run/docker.sock','logs',`supabase_auth_${project}`],{env,encoding:'utf8',timeout:10000,maxBuffer:4*1024*1024});
  const last=(diagnostic.stdout+diagnostic.stderr).split('\n').filter(v=>v.includes('"level":"error"')||v.includes('level=error')).at(-1)||'';
  const category=['Active staff identity required','Audit is append only','LAST_ACTIVE_ADMIN_PROTECTED','permission denied','violates foreign key constraint'].find(v=>last.includes(v))||'unclassified Auth error';
  throw new Error('Nonlast Auth deletion: '+category); // Never print raw Auth logs.
 }

 assert(sql(`SELECT created_by IS NULL FROM public.events WHERE id=${lit(other)}`).trim()==='t','Auth cascade failed to clear removed author safely');
 assert(sql("SELECT count(*) FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.is_active AND r.role='ADMIN'").trim()==='1','Nonlast deletion lost surviving administrator');
 pass('actual Auth cascade protects the last administrator and permits nonlast deletion');

 const operationalArgs={p_session:randomUUID(),p_qr_hash:'a'.repeat(64),p_answers:{full_name:'Synthetic Person',email:'synthetic@example.invalid'},p_idempotency:randomUUID(),p_email_scope_hash:'e'.repeat(64),p_ip_hash:'f'.repeat(64)};
 for(const person of [publicClient,people.admin.client,people.approver.client,people.editor.client,people.coordinator.client,people.viewer.client])denied(await person.rpc('op_admit_attendance',operationalArgs),'Browser reached server admission');
 const unavailable=await service.rpc('op_submit_form',{p_form:randomUUID(),p_version:1,p_answers:{full_name:'Synthetic Person',email:'synthetic@example.invalid'},p_idempotency:randomUUID()});
 assert(unavailable.error?.code==='23514'&&unavailable.error.message.includes('FORM_UNAVAILABLE'),'Trusted service failed operational boundary');
 assert(sql('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version').trim().split('\n').join(',')===names.map(n=>n.split('_')[0]).join(','),'Full migration history mismatch');
 pass('operational RPCs deny real browser JWTs, allow bounded service contract and replay all migrations');
 // New contracts use real service/staff JWTs and actual PostgREST execution privileges.
 for(const client of [publicClient,people.admin.client,people.approver.client,people.editor.client,people.coordinator.client,people.viewer.client]){
  denied(await client.from('provider_quota_snapshots').select('*'),'Raw snapshot exposed');
  denied(await client.from('external_api_cache').select('*'),'Raw cache exposed');
  denied(await client.rpc('op_get_external_cache',{p_key:'unknown'}),'Browser cache access');
 }
 const observedAt=new Date().toISOString();
 assert(ok(await service.rpc('op_store_provider_snapshot',{p_provider:'brevo',p_metrics:{},p_allowance:{},p_status:'unconfigured',p_error:'UNCONFIGURED',p_observed_at:observedAt}),'service snapshot write')===true,'Service snapshot rejected');
 const summary=ok(await people.admin.client.rpc('get_provider_quota_snapshots'),'Admin MFA snapshot read');assert(summary.length===1&&summary[0].sync_status==='unconfigured','Admin snapshot projection absent');
 for(const client of [publicClient,people.approver.client,people.editor.client,people.coordinator.client,people.viewer.client,people.outsider.client]) denied(await client.rpc('get_provider_quota_snapshots'),'Unauthorized quota summary access');
 const cacheKey='flickr:oembed:'+'d'.repeat(64),cachePayload={type:'photo',source_url:'https://www.flickr.com/photos/ieeerwanda/123/',author_url:'https://www.flickr.com/photos/ieeerwanda/'};
 ok(await service.rpc('op_store_external_cache',{p_key:cacheKey,p_provider:'flickr',p_payload:cachePayload,p_expires_at:new Date(Date.now()+60000).toISOString()}),'service cache write');
 assert(ok(await service.rpc('op_get_external_cache',{p_key:cacheKey}),'service cache read').type==='photo','Cache projection absent');
 denied(await service.rpc('op_store_external_cache',{p_key:cacheKey,p_provider:'flickr',p_payload:{...cachePayload,token:'synthetic-forbidden'},p_expires_at:new Date(Date.now()+60000).toISOString()}),'Unsafe cache accepted');
 assert(sql("SELECT count(*) FROM pg_tables WHERE schemaname='public'").trim()==='45','Actual Auth table inventory incomplete');
 pass('provider contracts: real service writes, Admin aal2 reads, browser/raw denials, safe cache and exact 45-table inventory');
 verifyBaselineChecksums(root);verifyCompletenessFrozen(root);console.log(`Genuine local Auth/API: ${checks} groups passed. No SMTP/Brevo/email actions performed.`);
} finally {if(started)cli('stop','--no-backup');rmSync(temp,{recursive:true,force:true});}

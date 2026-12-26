// Batch 01 staff operations on a disposable local stack: genuine GoTrue sessions and TOTP, PostgREST, and the real Edge Function.
// Email goes to a stub function inside the same stack. Nothing here can reach a hosted project or send mail.
// Set PLAYWRIGHT_MODULE to also run the built administration in a browser against this stack.
import {spawnSync,spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,cpSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomUUID,createHmac,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {verifyBaselineChecksums} from './security-checks.mjs';
import {verifyCompletenessFrozen} from './completeness-checks.mjs';
if(process.argv.length!==2)throw new Error('No connection arguments');
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const frozen=()=>{verifyBaselineChecksums(root);verifyCompletenessFrozen(root);const [hash,path]=readFileSync(join(root,'supabase/staff-operations-0016.sha256'),'utf8').trim().split(/\s+/);assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),hash,'0016 checksum mismatch');};
frozen();
const temp=mkdtempSync('/tmp/ieee-staff-ops-'),project=`ieee-staff-${randomBytes(4).toString('hex')}`,container=`supabase_db_${project}`,origin='http://127.0.0.1:5187';
const env={PATH:`${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,LANG:'C',LC_ALL:'C',TZ:'UTC',TMPDIR:temp,DOCKER_HOST:'unix:///var/run/docker.sock'};
let started=false,checks=0;
const exec=(cmd,args,input,timeout=420000)=>{const r=spawnSync(cmd,args,{env,cwd:temp,input,encoding:'utf8',timeout,maxBuffer:8*1024*1024});if(r.error||r.status!==0)throw new Error(`${cmd}: ${r.error?.message||r.stderr||'command failed'}`);return r.stdout;};
const cli=(...args)=>exec('npx',['--yes','supabase@3.5.0','--workdir',temp,'--yes',...args]);
const sql=q=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],q).trim();
const lit=v=>`'${String(v).replaceAll("'","''")}'`;
const ok=(r,label)=>{if(r.error)throw new Error(`${label}: ${r.error.code||r.error.status||'failed'} ${r.error.message||''}`);return r.data;};
const denied=(r,label,code='42501')=>{assert(r.error,label);assert.equal(r.error.code,code,`${label}: ${r.error.code} ${r.error.message}`);};
const pass=label=>{checks++;console.log(`PASS staff operations: ${label}`);};
function totp(secret){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of secret.replace(/=+$/,''))bits+=a.indexOf(c.toUpperCase()).toString(2).padStart(5,'0');const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));const n=Buffer.alloc(8);n.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(n).digest();return ((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).toString().padStart(6,'0');}
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const password=()=>randomBytes(18).toString('base64url')+'1a!';
try {
 mkdirSync(join(temp,'supabase/migrations'),{recursive:true});
 let config=readFileSync(join(root,'supabase/config.toml'),'utf8').replace(/^project_id = .*/m,`project_id = "${project}"`).replace('55322','57422').replace('55320','57420').replace('55321','57421')
  .replace('[api]\nenabled = false','[api]\nenabled = true').replace('[edge_runtime]\nenabled = false','[edge_runtime]\nenabled = true\npolicy = "per_worker"').replace('[auth]\nenabled = false',`[auth]\nenabled = true\nsite_url = "${origin}"\nenable_signup = false\nenable_anonymous_sign_ins = false`);
 config+=`\n[auth.email]\nenable_confirmations = true\n\n[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = true\n\n[auth.rate_limit]\nsign_in_sign_ups = 300\n\n[functions.admin-auth-invitations]\nverify_jwt = true\n\n[functions.mail-stub]\nverify_jwt = false\n`;
 writeFileSync(join(temp,'supabase/config.toml'),config);
 const names=readdirSync(join(root,'supabase/migrations')).filter(n=>n.endsWith('.sql')).sort();
 for(const n of names)copyFileSync(join(root,'supabase/migrations',n),join(temp,'supabase/migrations',n));
 cpSync(join(root,'supabase/functions'),join(temp,'supabase/functions'),{recursive:true});
 mkdirSync(join(temp,'supabase/functions/mail-stub'));
 writeFileSync(join(temp,'supabase/functions/mail-stub/index.ts'),`Deno.serve(async request=>{const body=await request.json(),to=body.to[0].email;
 if(to.includes('refused'))return new Response('{}',{status:400});if(to.includes('outage'))return new Response('{}',{status:500});
 if(request.headers.get('api-key')!=='local-stub-key')return new Response('{}',{status:401});
 const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/test_mail',{method:'POST',headers:{apikey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,Authorization:'Bearer '+Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),'Content-Type':'application/json'},body:JSON.stringify({body})});
 return new Response(JSON.stringify({messageId:'<stub@local>'}),{status:r.ok?201:500})})`);
 writeFileSync(join(temp,'supabase/functions/.env'),`ADMIN_APP_URL=${origin}\nBREVO_API_KEY=local-stub-key\nBREVO_SEND_EMAIL=sender@example.invalid\nBREVO_SENDER_NAME=Synthetic local branch\nBREVO_API_URL=http://kong:8000/functions/v1/mail-stub\n`);
 cli('config','validate');started=true;
 console.log(`Starting disposable project ${project} (Auth, API, Edge runtime; no mail service)...`);
 cli('start','--exclude','realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,logflare,vector,supavisor');
 const status=JSON.parse(cli('status','--output','json')),url='http://127.0.0.1:57421',anon=status.ANON_KEY||status.anon_key,serviceKey=status.SERVICE_ROLE_KEY||status.service_role_key;
 assert.equal(new URL(status.API_URL||status.api_url).origin,url);assert(anon&&serviceKey);
 assert.equal(sql('SELECT count(*) FROM supabase_migrations.schema_migrations'),String(names.length));
 sql(readFileSync(join(root,'supabase/tests/institutional-fixture.sql'),'utf8'));
 // The shared fixture stores one sample setting; this suite starts from an unconfigured branch.
 sql('DELETE FROM public.site_settings');
 sql("CREATE TABLE public.test_mail(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,body jsonb NOT NULL);GRANT INSERT,SELECT ON public.test_mail TO service_role;NOTIFY pgrst,'reload schema'");
 const service=createClient(url,serviceKey,options),visitor=createClient(url,anon,options),people={};
 for(const [label,role] of [['admin','ADMIN'],['second','ADMIN'],['approver','APPROVER'],['editor','EDITOR'],['coordinator','COORDINATOR'],['viewer','VIEWER']]){
  const email=`${label}@example.invalid`,secret=password(),id=ok(await service.auth.admin.createUser({email,password:secret,email_confirm:true}),'user').user.id;
  if(label==='admin')sql(`SELECT public.bootstrap_initial_admin(${lit(id)},'Synthetic admin')`);
  else sql(`INSERT INTO public.user_profiles(id,email,full_name) VALUES(${lit(id)},${lit(email)},'Synthetic ${label}');INSERT INTO public.user_role_assignments(user_id,role) VALUES(${lit(id)},${lit(role)})`);
  const client=createClient(url,anon,options);ok(await client.auth.signInWithPassword({email,password:secret}),'sign in');people[label]={id,email,password:secret,client};
 }
 const {admin,second,approver,editor,coordinator,viewer}=people;
 const staffCalls={list_admin_invitations:{},revoke_admin_invitation:{p_id:randomUUID()},remove_staff_resource:{p_assignment:randomUUID()},list_staff_mfa_status:{},list_participants:{},export_opted_in_participants:{},get_admin_settings:{},save_identity_settings:{p_display_name:'Synthetic',p_short_name:'Synthetic',p_email:'a@example.invalid',p_revision:0},save_media_policy:{p_previous_versions:1,p_abandoned_hours:168,p_orphan_cleanup:true,p_revision:0},get_erasure_journal_status:{}};
 const before=sql('SELECT count(*) FROM public.audit_activity_logs');
 for(const [name,args] of Object.entries(staffCalls)){for(const p of Object.values(people))denied(await p.client.rpc(name,args),`${name} at aal1`);denied(await visitor.rpc(name,args),`${name} without a session`);denied(await service.rpc(name,args),`${name} as service role`);}
 for(const [name,args] of [['op_invitation_identity',{p_invite_id:randomUUID()}],['op_staff_invitation_template',{}],['install_staff_invitation_template',{p_approver:admin.id}],['op_csv_cell',{p_value:'x'}],['op_settings_revision',{p_keys:['x']}],['op_open_settings_write',{p_keys:['x'],p_revision:0}]])for(const c of [visitor,admin.client])denied(await c.rpc(name,args),`${name} reached by a browser role`);
 denied(await service.rpc('install_staff_invitation_template',{p_approver:admin.id}),'Template install through the API');
 for(const p of [admin,second,approver,editor,coordinator,viewer]){const f=ok(await p.client.auth.mfa.enroll({factorType:'totp',friendlyName:'Synthetic'}),'enroll');ok(await p.client.auth.mfa.challengeAndVerify({factorId:f.id,code:totp(f.totp.secret)}),'verify');p.secret=f.totp.secret;}
 const adminOnly=Object.keys(staffCalls).filter(n=>!['list_participants','export_opted_in_participants'].includes(n));
 for(const p of [approver,editor,coordinator,viewer])for(const name of adminOnly)denied(await p.client.rpc(name,staffCalls[name]),`${name} for a lower role with MFA`);
 for(const p of [editor,coordinator,viewer])for(const name of ['list_participants','export_opted_in_participants'])denied(await p.client.rpc(name,{}),`${name} for a lower role with MFA`);
 assert.equal(sql('SELECT count(*) FROM public.audit_activity_logs'),before,'A refused call was audited as done');assert.equal(sql('SELECT count(*) FROM public.site_settings'),'0');
 pass('ten staff functions refuse aal1, visitors, the service role and lower roles even with MFA; six internal functions are unreachable');

 // Invitations through the real Edge Function.
 const invoke=async(client,body)=>{const r=await client.functions.invoke('admin-auth-invitations',{body});return r.error?{status:r.error.context?.status,...await r.error.context?.json?.().catch(()=>({}))}:{status:200,...r.data};};
 const create=(client,email,role='COORDINATOR')=>invoke(client,{action:'create',email,name:'Synthetic <b>Invitee</b>',role});
 let first;for(let i=0;i<20;i++){first=await create(visitor,'x@example.invalid');if(first.status===403)break;await new Promise(r=>setTimeout(r,1000));}
 assert.deepEqual(first,{status:403,code:'NOT_PERMITTED'});
 assert.equal((await create(approver.client,'x@example.invalid')).code,'NOT_PERMITTED');
 assert.equal((await create(admin.client,'x@example.invalid')).code,'TEMPLATE_NOT_INSTALLED');
 assert.equal(sql('SELECT count(*) FROM public.admin_invitations'),'0');
 sql(`SELECT public.install_staff_invitation_template(${lit(admin.id)})`);
 assert.throws(()=>sql(`SELECT public.install_staff_invitation_template(${lit(admin.id)})`),/already installed/);
 pass('invitation service refuses visitors and non-Admins and creates nothing until the owner installs the approved template');
 const sent=await create(admin.client,'Invitee@Example.invalid');assert.equal(sent.status,200);assert.deepEqual(Object.keys(sent).sort(),['id','status'],'The token must not reach the browser');
 const mail=JSON.parse(sql('SELECT body FROM public.test_mail ORDER BY id DESC LIMIT 1')),token=mail.textContent.match(/#token=([a-f0-9]{64})/)[1];
 assert.equal(mail.to[0].email,'invitee@example.invalid');assert(mail.htmlContent.includes('Synthetic &#60;b&#62;Invitee')&&!mail.htmlContent.includes('<b>Invitee'));assert(mail.textContent.includes(`${origin}/admin/accept-invitation#token=`));assert(!/\{\{/.test(mail.htmlContent+mail.textContent+mail.subject));
 assert.equal(sql("SELECT p0_claimed||'/'||p1_claimed||'/'||unknown_in_flight FROM public.email_daily_quota_ledger"),'1/0/0');
 assert.equal(sql("SELECT reservation_state||coalesce(recipient_email,'-')||coalesce(rendered_text,'-') FROM public.email_outbox_queue"),'accepted--');
 for(const table of ['email_outbox_queue','audit_activity_logs','admin_invitations'])assert.equal(sql(`SELECT count(*) FROM public.${table} t WHERE t::text LIKE '%${token}%'`),'0',`Token stored in ${table}`);
 assert.equal((await create(admin.client,'invitee@example.invalid')).code,'ALREADY_INVITED');
 assert.equal((await create(admin.client,'editor@example.invalid')).code,'ALREADY_STAFF');
 assert.equal((await create(admin.client,'refused@example.invalid')).code,'NOT_SENT');
 assert.equal((await create(admin.client,'outage@example.invalid')).code,'DELIVERY_UNKNOWN');
 assert.equal((await create(admin.client,'not-an-address')).code,'INVALID_DETAILS');
 const state=e=>sql(`SELECT CASE WHEN accepted_at IS NOT NULL THEN 'accepted' WHEN revoked_at IS NOT NULL THEN 'revoked' ELSE 'open' END FROM public.admin_invitations WHERE email=${lit(e)} ORDER BY created_at DESC LIMIT 1`);
 assert.deepEqual(['invitee','editor','refused','outage'].map(n=>state(`${n}@example.invalid`)),['open','revoked','revoked','open']);
 assert.equal(sql("SELECT p0_claimed||'/'||unknown_in_flight FROM public.email_daily_quota_ledger"),'3/1');
 pass('delivery uses the reserved quota ledger; the token exists only in the email; undelivered invitations are withdrawn and unknown outcomes stay counted');
 const listed=ok(await admin.client.rpc('list_admin_invitations'),'list');assert.equal(listed.length,4);assert(!JSON.stringify(listed).includes('token'));
 const outage=listed.find(i=>i.email.startsWith('outage')),open=listed.find(i=>i.email.startsWith('invitee'));
 for(let i=0;i<2;i++)ok(await admin.client.rpc('revoke_admin_invitation',{p_id:outage.id}),'revoke');
 assert.equal(sql(`SELECT count(*) FROM public.audit_activity_logs WHERE action='staff.invitation_revoked' AND target_id=${lit(outage.id)}`),'1');
 denied(await admin.client.rpc('revoke_admin_invitation',{p_id:randomUUID()}),'Unknown invitation','23503');
 const chosen=password(),accept=(t,p=chosen)=>invoke(visitor,{action:'accept',token:t,name:'Synthetic Invitee',password:p});
 assert.equal((await accept('0'.repeat(64))).code,'INVITATION_INVALID');assert.equal((await accept(token,'short')).code,'WEAK_PASSWORD');
 // An interrupted earlier attempt leaves an account without a role; acceptance must complete it.
 ok(await service.auth.admin.createUser({email:'invitee@example.invalid',password:password(),email_confirm:false}),'orphan');
 assert.deepEqual(await accept(token),{status:200,email:'invitee@example.invalid'});
 assert.equal((await accept(token)).code,'INVITATION_INVALID','Replay');
 denied(await admin.client.rpc('revoke_admin_invitation',{p_id:open.id}),'Accepted invitation revoked','23514');
 const invitee=createClient(url,anon,options);ok(await invitee.auth.signInWithPassword({email:'invitee@example.invalid',password:chosen}),'invitee sign in');
 assert.equal(ok(await invitee.rpc('current_active_role'),'role'),'COORDINATOR');
 const tokenFor=async e=>{assert.equal((await create(admin.client,e)).status,200);return sql('SELECT body FROM public.test_mail ORDER BY id DESC LIMIT 1').match(/#token=([a-f0-9]{64})/)[1];};
 const late=await tokenFor('late@example.invalid');sql("UPDATE public.admin_invitations SET expires_at=now()-interval '1 minute' WHERE email='late@example.invalid'");assert.equal((await accept(late)).code,'INVITATION_INVALID');
 const withdrawn=await tokenFor('withdrawn@example.invalid');ok(await admin.client.rpc('revoke_admin_invitation',{p_id:ok(await admin.client.rpc('list_admin_invitations'),'list').find(i=>i.email.startsWith('withdrawn')).id}),'revoke');assert.equal((await accept(withdrawn)).code,'INVITATION_INVALID');
 assert.equal(sql("SELECT count(*) FROM auth.users WHERE email IN ('late@example.invalid','withdrawn@example.invalid')"),'0');
 const reissued=await tokenFor('late@example.invalid');assert.notEqual(reissued,late);
 // An address that becomes staff after being invited: acceptance must not touch the existing password.
 const clash=await tokenFor('clash@example.invalid'),clashPassword=password(),clashId=ok(await service.auth.admin.createUser({email:'clash@example.invalid',password:clashPassword,email_confirm:true}),'clash').user.id;
 sql(`INSERT INTO public.user_profiles(id,email,full_name) VALUES(${lit(clashId)},'clash@example.invalid','Synthetic clash');INSERT INTO public.user_role_assignments(user_id,role) VALUES(${lit(clashId)},'VIEWER')`);
 assert.equal((await accept(clash)).code,'ALREADY_STAFF');ok(await createClient(url,anon,options).auth.signInWithPassword({email:'clash@example.invalid',password:clashPassword}),'existing password kept');
 pass('acceptance creates or completes one confirmed account; replayed, expired, revoked and unknown links fail; an existing officer keeps their password');

 // Officers.
 const event=sql("SELECT id FROM public.events ORDER BY id LIMIT 1"),grant=ok(await admin.client.rpc('assign_staff_resource',{p_user:coordinator.id,p_type:'event',p_resource:event}),'assign');
 denied(await coordinator.client.rpc('remove_staff_resource',{p_assignment:grant}),'Officer removed own scope');
 assert.equal(ok(await coordinator.client.rpc('can_access_event',{p_event:event}),'scope'),true);
 ok(await admin.client.rpc('remove_staff_resource',{p_assignment:grant}),'remove');assert.equal(ok(await coordinator.client.rpc('can_access_event',{p_event:event}),'scope'),false);
 denied(await admin.client.rpc('remove_staff_resource',{p_assignment:grant}),'Removed twice','23503');
 assert.equal(sql("SELECT count(*) FROM public.audit_activity_logs WHERE action='staff.scope_removed' AND actor_user_id IS NOT NULL"),'1');
 const mfa=Object.fromEntries(ok(await admin.client.rpc('list_staff_mfa_status'),'mfa').map(r=>[r.user_id,r]));assert.equal(mfa[editor.id].enrolled,true);assert.equal(mfa[clashId].enrolled,false);assert.deepEqual(Object.keys(mfa[editor.id]).sort(),['enrolled','user_id']);
 const pending=createClient(url,anon,options);ok(await pending.auth.signInWithPassword({email:'clash@example.invalid',password:clashPassword}),'pending');ok(await pending.auth.mfa.enroll({factorType:'totp',friendlyName:'Unfinished'}),'unfinished');
 assert.equal(ok(await admin.client.rpc('list_staff_mfa_status'),'mfa').find(r=>r.user_id===clashId).enrolled,false,'Unverified factor counted');
 pass('scope removal takes effect immediately, is audited and cannot be self-served; MFA status counts verified factors only');

 // Participants.
 const contact=(name,email,consent,extra='')=>sql(`INSERT INTO public.communication_contacts(email,full_name,campus_or_college,marketing_consent_status,preference_token_hash,consent_recorded_at) VALUES(${lit(email)},${lit(name)},${extra?lit(extra):'NULL'},${lit(consent)},encode(extensions.digest(${lit(email)},'sha256'),'hex'),${consent==='opted_in'?'now()':'NULL'}) RETURNING id`);
 contact('=HYPERLINK("https://example.invalid")','formula@example.invalid','opted_in',' @SUM(1)');contact('Synthetic "Quoted", Person','quoted@example.invalid','opted_in','-1+2');
 contact('Synthetic None','none@example.invalid','none');contact('Synthetic Left','left@example.invalid','unsubscribed');contact('Synthetic Bounced','bounced@example.invalid','opted_in');sql("INSERT INTO public.email_suppressions(email,reason) VALUES('bounced@example.invalid','hard_bounce')");
 const erased=contact('Synthetic Erasure','erasure@example.invalid','opted_in');
 sql(`SELECT public.recovery_prepare_erasure(${lit(randomUUID())},jsonb_build_object('contact_ids',jsonb_build_array(${lit(erased)})),statement_timestamp(),'subject_erasure_request')`);
 const contacts=[];for(let after=null;;){const page=ok(await approver.client.rpc('list_participants',{p_after:after,p_limit:2}),'participants');contacts.push(...page);if(page.length<2)break;after=page.at(-1).id;}
 assert.equal(contacts.length,5);assert.equal(new Set(contacts.map(c=>c.id)).size,5);assert(contacts.every(c=>/^.•••@example\.invalid$/.test(c.masked_email))&&!JSON.stringify(contacts).includes('erasure')&&contacts.some(c=>c.suppression==='hard_bounce'));
 const file=ok(await approver.client.rpc('export_opted_in_participants'),'export');assert.equal(file.count,2);
 assert(file.csv.split('\r\n')[1].startsWith(`"'=HYPERLINK(""https://example.invalid"")","formula@example.invalid","' @SUM(1)",`));assert(file.csv.includes(`"Synthetic ""Quoted"", Person","quoted@example.invalid","'-1+2","events; news; opportunities"`));
 for(const hidden of ['none@','left@','bounced@','erasure@'])assert(!file.csv.includes(hidden),hidden);
 assert.equal(sql(`SELECT string_agg(action||':'||coalesce(target_id,'-'),',' ORDER BY id) FROM public.audit_activity_logs WHERE actor_user_id=${lit(approver.id)}`),'pii.participants_viewed:-,exports.participants_csv:opted_in rows=2');
 denied(await approver.client.from('communication_contacts').select('email'),'Raw contacts');
 denied(await approver.client.rpc('list_participants',{p_limit:501}),'Page bound','23514');
 pass('participants are masked, paged and withheld during erasure; the export holds consented, unsuppressed contacts with formulas neutralized; both are audited');

 // Settings.
 const settings=async c=>ok(await c.rpc('get_admin_settings'),'settings'),empty=await settings(admin.client);
 assert.deepEqual(empty,{identity:{display_name:null,short_name:null,email:null,revision:0},policy:{previous_versions:1,abandoned_hours:168,orphan_cleanup:true,revision:0}});
 const identity=(c,name,revision,email='Contact@Example.invalid')=>c.rpc('save_identity_settings',{p_display_name:name,p_short_name:'Synthetic short',p_email:email,p_revision:revision});
 ok(await identity(admin.client,'Synthetic full name',0),'identity');let now=await settings(second.client);assert.equal(now.identity.email,'contact@example.invalid');assert.equal(now.identity.revision,2);
 denied(await identity(second.client,'Synthetic stale',0),'Stale save','40001');
 sql(`UPDATE public.site_settings SET value_json=value_json||'{"description":"Synthetic kept"}' WHERE key='branch_identity'`);now=await settings(admin.client);
 const race=await Promise.all([identity(admin.client,'Synthetic A',now.identity.revision),identity(second.client,'Synthetic B',now.identity.revision)]);assert.equal(race.filter(r=>r.error).length,1,'Two saves from one revision');assert.equal(race.find(r=>r.error).error.code,'40001');
 assert.equal(sql("SELECT value_json->>'description' FROM public.site_settings WHERE key='branch_identity'"),'Synthetic kept');
 now=await settings(admin.client);const kept=sql('SELECT md5(string_agg(s::text,\'\' ORDER BY key)) FROM public.site_settings s');denied(await identity(admin.client,'Synthetic full name',now.identity.revision,'broken'),'Invalid address','23514');assert.equal(sql('SELECT md5(string_agg(s::text,\'\' ORDER BY key)) FROM public.site_settings s'),kept,'Partial save');
 assert.equal(ok(await visitor.rpc('get_public_settings',{p_keys:['branch_identity','verified_contact_info','media_abandoned_hours']}),'public').length,2);
 const policy=(hours,revision)=>admin.client.rpc('save_media_policy',{p_previous_versions:2,p_abandoned_hours:hours,p_orphan_cleanup:false,p_revision:revision});
 ok(await policy(240,0),'policy');assert.deepEqual((await settings(admin.client)).policy,{previous_versions:2,abandoned_hours:240,orphan_cleanup:false,revision:3});
 denied(await policy(23,3),'Policy bound','23514');denied(await policy(240,0),'Stale policy','40001');assert.equal(sql("SELECT public.op_setting_int('media_abandoned_hours',168,24,8760)"),'240');
 assert.equal(sql("SELECT count(*) FROM public.site_settings WHERE updated_by IS NULL"),'0');
 const journal=ok(await admin.client.rpc('get_erasure_journal_status'),'journal');assert.deepEqual([journal.isolated,journal.prepared,journal.journaled,journal.applied,journal.last_applied_at],[false,1,0,0,null]);assert.equal(Object.keys(journal).length,6);
 pass('settings save atomically, reject out-of-date and concurrent saves, keep unedited fields and drive the media rules; journal status holds counts and times only');

 sql('UPDATE recovery_runtime.control SET is_isolated=true');for(const name of ['list_admin_invitations','list_participants','export_opted_in_participants'])denied(await admin.client.rpc(name,{}),`${name} during recovery isolation`);sql('UPDATE recovery_runtime.control SET is_isolated=false');
 pass('personal data stays closed during recovery isolation');
 const logs=['edge_runtime','auth','rest'].map(n=>{const r=spawnSync('/usr/bin/docker',['-H','unix:///var/run/docker.sock','logs',`supabase_${n}_${project}`],{env,encoding:'utf8',maxBuffer:16*1024*1024});return n==='edge_runtime'?r.stdout+r.stderr:'';}).join('');
 for(const secret of [token,reissued,chosen,'local-stub-key','invitee@example.invalid'])assert(!logs.includes(secret),'The Edge Function logged a secret or address');
 pass('Edge Function logs hold no token, password, key or address');
 if(process.env.PLAYWRIGHT_MODULE){
  sql('TRUNCATE public.test_mail');
  const child=spawn(process.execPath,[join(root,'scripts/batch-01-live-browser.mjs')],{cwd:root,stdio:'inherit',env:{...process.env,LIVE_URL:url,LIVE_ANON:anon,LIVE_SERVICE:serviceKey,LIVE_EMAIL:second.email,LIVE_PASSWORD:second.password,LIVE_SECRET:second.secret}});
  assert.equal(await new Promise(done=>child.on('close',done)),0,'Browser journey failed');checks++;
 }
 frozen();console.log(`Local staff operations: ${checks} groups passed. Email used the in-stack stub only.`);
} finally {if(started&&!process.env.KEEP_STACK)try{cli('stop','--no-backup')}finally{rmSync(temp,{recursive:true,force:true})}else if(started)console.log(`Kept ${project} at ${temp}`);else rmSync(temp,{recursive:true,force:true});}

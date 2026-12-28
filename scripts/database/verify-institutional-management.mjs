// Batch 02 institutional management (migrations 0017 and 0018) on a disposable local stack: genuine GoTrue sessions, TOTP and PostgREST.
// Nothing here can reach a hosted project. Set PLAYWRIGHT_MODULE to also run the built administration in a browser.
// ACCEPTANCE=1 adds the record-by-record acceptance proof.
// HOLD_FOR_REVIEW=1 keeps a built copy running for a reviewer and prints test sign-in details for this local stack only.
import {spawnSync,spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,randomUUID,createHmac,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
if(process.argv.length!==2)throw new Error('No connection arguments');
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const frozen=()=>{for(const name of ['institutional-management-0017','content-history-0018']){const [hash,path]=readFileSync(join(root,`supabase/${name}.sha256`),'utf8').trim().split(/\s+/);assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),hash,`${name} checksum mismatch`);}};
frozen();
const temp=mkdtempSync('/tmp/ieee-institutional-'),project=`ieee-inst-${randomBytes(4).toString('hex')}`,container=`supabase_db_${project}`,origin='http://127.0.0.1:5188';
const env={PATH:`${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,LANG:'C',LC_ALL:'C',TZ:'UTC',TMPDIR:temp,DOCKER_HOST:'unix:///var/run/docker.sock'};
let started=false,checks=0;
const exec=(cmd,args,input,timeout=420000)=>{const r=spawnSync(cmd,args,{env,cwd:temp,input,encoding:'utf8',timeout,maxBuffer:8*1024*1024});if(r.error||r.status!==0)throw new Error(`${cmd}: ${r.error?.message||r.stderr||'command failed'}`);return r.stdout;};
const cli=(...args)=>exec('npx',['--yes','supabase@3.5.0','--workdir',temp,'--yes',...args]);
const sql=q=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],q).trim();
const lit=v=>`'${String(v).replaceAll("'","''")}'`;
const ok=(r,label)=>{if(r.error)throw new Error(`${label}: ${r.error.code||r.error.status||'failed'} ${r.error.message||''}`);return r.data;};
const denied=(r,label,code='42501',text='')=>{assert(r.error,label);assert.equal(r.error.code,code,`${label}: ${r.error.code} ${r.error.message}`);assert(r.error.message.includes(text),`${label}: ${r.error.message}`);};
const pass=label=>{checks++;console.log(`PASS institutional: ${label}`);};
function totp(secret){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of secret.replace(/=+$/,''))bits+=a.indexOf(c.toUpperCase()).toString(2).padStart(5,'0');const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));const n=Buffer.alloc(8);n.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(n).digest();return ((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).toString().padStart(6,'0');}
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}},password=()=>randomBytes(18).toString('base64url')+'1a!';
try {
 mkdirSync(join(temp,'supabase/migrations'),{recursive:true});
 writeFileSync(join(temp,'supabase/config.toml'),readFileSync(join(root,'supabase/config.toml'),'utf8').replace(/^project_id = .*/m,`project_id = "${project}"`).replace('55322','57522').replace('55320','57520').replace('55321','57521')
  .replace('[api]\nenabled = false','[api]\nenabled = true').replace('[auth]\nenabled = false',`[auth]\nenabled = true\nsite_url = "${origin}"\nenable_signup = false\nenable_anonymous_sign_ins = false`)+'\n[auth.email]\nenable_confirmations = true\n\n[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = true\n\n[auth.rate_limit]\nsign_in_sign_ups = 300\n');
 const names=readdirSync(join(root,'supabase/migrations')).filter(n=>n.endsWith('.sql')).sort();
 for(const n of names)copyFileSync(join(root,'supabase/migrations',n),join(temp,'supabase/migrations',n));
 started=true;console.log(`Starting disposable project ${project} (Auth and API only)...`);
 cli('start','--exclude','realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor');
 const status=JSON.parse(cli('status','--output','json')),url='http://127.0.0.1:57521',anon=status.ANON_KEY||status.anon_key,serviceKey=status.SERVICE_ROLE_KEY||status.service_role_key;
 assert.equal(new URL(status.API_URL||status.api_url).origin,url);assert(anon&&serviceKey);
 assert.equal(sql('SELECT count(*) FROM supabase_migrations.schema_migrations'),String(names.length));
 const service=createClient(url,serviceKey,options),visitor=createClient(url,anon,options),people={};
 const roles=[['admin','ADMIN'],['approver','APPROVER'],['approver2','APPROVER'],['editor','EDITOR'],['other','EDITOR'],['coordinator','COORDINATOR'],['viewer','VIEWER']];
 await Promise.all(roles.map(async([label])=>{const email=`${label}@example.invalid`,secret=password();people[label]={email,password:secret,id:ok(await service.auth.admin.createUser({email,password:secret,email_confirm:true}),'user').user.id};}));
 for(const [label,role] of roles)sql(label==='admin'?`SELECT public.bootstrap_initial_admin(${lit(people.admin.id)},'Synthetic admin')`:`INSERT INTO public.user_profiles(id,email,full_name) VALUES(${lit(people[label].id)},${lit(people[label].email)},'Synthetic ${label}');INSERT INTO public.user_role_assignments(user_id,role) VALUES(${lit(people[label].id)},${lit(role)})`);
 await Promise.all(Object.values(people).map(async p=>{p.client=createClient(url,anon,options);ok(await p.client.auth.signInWithPassword({email:p.email,password:p.password}),'sign in');}));
 const {admin,approver,editor,other,coordinator,viewer}=people,save=(p,kind,id,revision,values,state='draft')=>p.client.rpc('save_content_record',{p_kind:kind,p_id:id,p_expected:revision,p_values:values,p_status:state});
 const states=async(p,...kinds)=>ok(await p.client.rpc('list_content_editor_state',{p_kinds:kinds}),'state'),state=async(p,kind,id)=>(await states(p,kind)).find(r=>r.id===id);
 const step=async(p,kind,id,values,to)=>ok(await save(p,kind,id,(await state(p,kind,id)).revision,values,to),`${kind} to ${to}`);
 const news=(slug,more={})=>({slug,title:'Synthetic article',excerpt:'Synthetic summary of fifteen or more characters.',category:'News report',has_detail_page:false,body_md:null,...more});

 // Reach.
 const calls={list_content_history:{p_kind:'news',p_id:randomUUID()},return_content_to_draft:{p_kind:'news',p_id:randomUUID(),p_expected:new Date().toISOString(),p_reason:'Synthetic reason'},op_note_content_return:{p_table:'news_articles',p_id:randomUUID(),p_from:'published',p_reason:'Synthetic reason'},list_content_editor_state:{p_kinds:['news']},save_content_record:{p_kind:'news',p_id:randomUUID(),p_expected:null,p_values:news('x'),p_status:'draft'},list_staff_forms:{},save_form_draft:{p_id:randomUUID(),p_revision:null,p_title:'x',p_slug:'x',p_purpose:'x',p_description:'',p_schema:{},p_visibility:'x',p_duplicate_policy:'x',p_max_submissions:null,p_opens_at:null,p_closes_at:null,p_retention_days:30},publish_form_version:{p_id:randomUUID(),p_revision:1,p_privacy_notice:'x'},set_form_status:{p_id:randomUUID(),p_revision:1,p_action:'close'}};
 for(const [name,args] of Object.entries(calls)){denied(await visitor.rpc(name,args),`${name} without a session`);denied(await service.rpc(name,args),`${name} as service role`);}
 denied(await admin.client.rpc('op_open_form_write',{p_id:randomUUID(),p_revision:1,p_publisher:false}),'Internal form lock');
 pass('visitors and the service role reach none of the new functions; the internal form lock is unreachable');

 // Drafting without MFA; assignment boundaries.
 const n1=randomUUID();ok(await save(editor,'news',n1,null,news('one')),'editor creates');
 for(const p of [coordinator,viewer])denied(await save(p,'news',randomUUID(),null,news('no')),'Role without content permission');
 denied(await save(other,'news',n1,(await state(admin,'news',n1)).revision,news('one')),'Another editor’s draft');assert.equal(await state(other,'news',n1),undefined);
 const first=(await state(editor,'news',n1)).revision;assert.equal((await state(viewer,'news',n1)).can_edit,false);
 ok(await save(editor,'news',n1,first,news('one',{title:'Synthetic second title'})),'editor saves');denied(await save(editor,'news',n1,first,news('one')),'Out-of-date save','40001','CONTENT_CHANGED');
 const now=(await state(editor,'news',n1)).revision,race=await Promise.all([save(editor,'news',n1,now,news('one')),save(admin,'news',n1,now,news('one'))]);assert.equal(race.filter(r=>r.error?.code==='40001').length,1,'Two saves from one copy');
 denied(await save(editor,'news',randomUUID(),null,news('one')),'Duplicate address','23505','_slug_key');
 denied(await save(editor,'news',randomUUID(),null,{...news('two'),created_by:admin.id}),'Protected column');denied(await save(editor,'news',randomUUID(),null,{...news('two'),published_at:'2020-01-01'}),'Managed column','23514','CONTENT_VALUES_INVALID');
 denied(await save(editor,'news',randomUUID(),null,news('two',{has_detail_page:true,body_md:'short'})),'120-character rule','23514');denied(await save(editor,'user_profiles',randomUUID(),null,{}),'Unknown kind','23514','CONTENT_KIND_UNKNOWN');
 pass('officers draft without MFA only within role and assignment; stale, concurrent, duplicate and protected-column saves are refused');

 // Review and publication need content.publish with aal2.
 await step(editor,'news',n1,news('one'),'in_review');await step(editor,'news',n1,news('one'),'draft');await step(editor,'news',n1,news('one'),'in_review');
 for(const p of [admin,approver,editor])for(const to of ['approved','published','archived'])denied(await save(p,'news',n1,(await state(p,'news',n1)).revision,news('one'),to),`${to} without MFA`);
 await Promise.all(Object.values(people).map(async p=>{const f=ok(await p.client.auth.mfa.enroll({factorType:'totp',friendlyName:'Synthetic'}),'enroll');ok(await p.client.auth.mfa.challengeAndVerify({factorId:f.id,code:totp(f.totp.secret)}),'verify');p.secret=f.totp.secret;}));
 denied(await save(editor,'news',n1,(await state(editor,'news',n1)).revision,news('one'),'published'),'Editor publishing with MFA');
 const seen=async view=>ok(await visitor.from(view).select('*'),view);
 assert.equal((await seen('news_articles_public_v')).length,0);await step(approver,'news',n1,news('one'),'published');
 const shown=await seen('news_articles_public_v');assert.equal(shown.length,1);assert(Date.parse(shown[0].published_at)<=Date.now()+2000);
 denied(await save(editor,'news',n1,(await state(editor,'news',n1)).revision,news('one',{title:'Synthetic late edit'}),'published'),'Editor changing a live article');
 await step(admin,'news',n1,news('one',{title:'Synthetic corrected title'}),'published');const edited=await seen('news_articles_public_v');assert.equal(edited[0].title,'Synthetic corrected title');assert.equal(edited[0].published_at,shown[0].published_at,'Publication date kept');
 await step(admin,'news',n1,news('one'),'archived');assert.equal((await seen('news_articles_public_v')).length,0);await step(admin,'news',n1,news('one'),'draft');
 assert.equal(sql(`SELECT count(*) FROM public.content_revisions WHERE entity_id=${lit(n1)}`),'3');assert(Number(sql(`SELECT count(*) FROM public.audit_activity_logs WHERE target_id=${lit(n1)}`))>=8);
 pass('publication, live edits and archiving need an Admin or Approver with MFA; visitors see exactly the published record; revisions and audit entries are written');

 // Type-specific gates.
 const p1=randomUUID(),project1={slug:'p',title:'Synthetic project',summary:'Synthetic project summary text.',technical_domain:'Embedded systems',project_stage:'prototype',has_detail_page:false,team_consent_confirmed:false};
 ok(await save(editor,'project',p1,null,project1),'project');denied(await save(admin,'project',p1,(await state(admin,'project',p1)).revision,project1,'published'),'Project without consent','23514');assert.equal((await state(editor,'project',p1)).consent,'missing');
 await step(admin,'project',p1,{...project1,team_consent_confirmed:true},'published');assert.equal((await state(viewer,'project',p1)).consent,'confirmed');
 const c1=randomUUID(),chapter={slug:'c',name:'Synthetic chapter',affiliation_tier:'confirmed_sb_chapter',tier_badge_label:'Chapter',summary:'Synthetic chapter summary text.',cta_label:'Explore Community',display_order:0,charter_verified:false,charter_reference:null};
 ok(await save(editor,'community',c1,null,chapter),'chapter');denied(await save(admin,'community',c1,(await state(admin,'community',c1)).revision,{...chapter,charter_verified:true},'published'),'Chapter without a reference','23514');await step(admin,'community',c1,{...chapter,charter_verified:true,charter_reference:'Synthetic reference'},'published');
 const r1=randomUUID(),study={slug:'r',title:'Synthetic study',summary:'Synthetic research summary.',entry_type:'verified_student_publication',external_url:'https://example.org/x',has_detail_page:false};
 denied(await save(editor,'research',r1,null,study),'Unverified citation','23514');ok(await save(editor,'research',r1,null,{...study,external_url:'https://doi.org/10.1/x'}),'research');
 ok(await save(editor,'opportunity',randomUUID(),null,{slug:'o',name:'Synthetic call',category:'Competition',summary:'Synthetic summary.',external_url:'https://example.org/',display_order:0}),'opportunity');
 const res={slug:'g',title:'Synthetic guide',category:'Writing',anchor_id:'guide',summary:'Synthetic summary.',external_url:null,display_order:0};ok(await save(editor,'resource',randomUUID(),null,res),'resource without a link');denied(await save(editor,'resource',randomUUID(),null,{...res,slug:'g2'}),'Duplicate anchor','23505','resources_anchor_id_key');
 const t1=randomUUID(),o1=randomUUID(),term={slug:'t',label:'Synthetic term',is_current:true,is_historical_baseline:false},role={term_id:t1,role_title:'Synthetic chair',role_group:'executive',responsibility_summary:'Synthetic responsibilities.',display_order:0};
 for(const p of [approver,editor,coordinator,viewer])denied(await save(p,'term',randomUUID(),null,term),'Leadership without the Admin role');
 ok(await save(admin,'term',t1,null,term),'term');denied(await save(admin,'term',randomUUID(),null,{...term,slug:'t2'}),'Two current terms','23505','leadership_single_current_idx');ok(await save(admin,'officer',o1,null,role),'officer');await step(admin,'officer',o1,role,'published');
 assert.equal((await seen('officer_profiles_public_v')).length,0,'Officer of an unpublished term');await step(admin,'term',t1,term,'published');assert.equal((await seen('officer_profiles_public_v')).length,1);assert.equal((await states(approver,'term','officer')).filter(r=>r.can_edit).length,0);
 pass('consent, charter, citation, anchor and current-term rules hold; only an Admin with MFA changes leadership; a profile stays hidden with its term');

 // Every record type through every state, as the least privileged officers allowed to do it.
 const text30='Synthetic summary of thirty or more characters.',cycle={
  news:['news_articles',news('life')],project:['projects',{...project1,slug:'life',team_consent_confirmed:true}],research:['research_entries',{...study,slug:'life',external_url:'https://doi.org/10.1/life'}],
  opportunity:['opportunities',{slug:'life',name:'Synthetic call',category:'Competition',summary:text30,external_url:'https://example.org/',display_order:1}],resource:['resources',{...res,slug:'life',anchor_id:'life'}],
  community:['technical_communities',{...chapter,slug:'life',charter_verified:true,charter_reference:'Synthetic reference'}],term:['leadership_terms',{...term,slug:'life',is_current:false}],officer:['officer_profiles',{...role,role_title:'Synthetic secretary'}],
  event:['events',{slug:'life',title:'Synthetic session',summary:text30,category:'Workshop',temporal_kind:'scheduled',starts_at:'2027-04-01T09:00:00+02:00',ends_at:'2027-04-01T11:00:00+02:00',venue_name:'Synthetic hall',format:'in_person',registration_mode:'none',is_featured_home:false,has_detail_page:false}],
 };
 await Promise.all(Object.entries(cycle).map(async([kind,[table,values]])=>{
  const id=randomUUID(),leads=['term','officer'].includes(kind),drafter=leads?admin:kind==='event'?coordinator:editor,publisher=leads?admin:approver,visible=async()=>ok(await visitor.from(`${table}_public_v`).select('*').eq('id',id),kind).length;
  ok(await save(drafter,kind,id,null,values),`${kind} draft`);
  for(const [who,to,count] of [[drafter,'in_review',0],[publisher,'approved',0],[publisher,'published',1],[publisher,'published',1],[publisher,'draft',0],[publisher,'published',1],[publisher,'archived',0],[publisher,'draft',0]]){
   if(['approved','published','archived'].includes(to)&&!leads)denied(await save(drafter,kind,id,(await state(drafter,kind,id)).revision,values,to),`${kind}: drafter moving to ${to}`);
   await step(who,kind,id,values,to);assert.equal(await visible(),count,`${kind} visibility when ${to}`);
  }
  const kept=Number(sql(`SELECT count(*) FROM public.content_revisions WHERE entity_id=${lit(id)}`)),audited=Number(sql(`SELECT count(*) FROM public.audit_activity_logs WHERE target_id=${lit(id)}`));
  assert.equal(kept>0,['news','project','research','community','event'].includes(kind),`${kind} revisions`);assert(audited>=8,`${kind} audit entries: ${audited}`);
 }));
 pass('all nine record types: draft, review, approval, publication, live edit, return to draft and archive, with visitor visibility and audit at each step');

 // Stored versions and reasons for returning a record (migration 0018).
 const h1=randomUUID(),reason='Synthetic reason: add the date.',past=async(p,id=h1,kind='news')=>ok(await p.client.rpc('list_content_history',{p_kind:kind,p_id:id}),'history'),back=async(p,text=reason,id=h1,kind='news',revision)=>p.client.rpc('return_content_to_draft',{p_kind:kind,p_id:id,p_expected:revision??(await state(admin,kind,id)).revision,p_reason:text}),count=()=>sql(`SELECT count(*) FROM public.audit_activity_logs WHERE action='content.returned_to_draft' AND target_id=${lit(h1)}`);
 const body=n=>news('history',{title:`Synthetic history ${n}`});ok(await save(editor,'news',h1,null,body(1)),'history draft');assert.deepEqual(await past(editor),[]);
 denied(await other.client.rpc('list_content_history',{p_kind:'news',p_id:h1}),'Another editor’s draft history');denied(await editor.client.rpc('list_content_history',{p_kind:'project',p_id:h1}),'Record of another kind');denied(await editor.client.rpc('list_content_history',{p_kind:'user_profiles',p_id:editor.id}),'Unknown kind history');
 denied(await back(admin),'Returning a draft','23514','CONTENT_RETURN_INVALID');await step(editor,'news',h1,body(1),'in_review');
 for(const text of ['','    a    ','x'.repeat(501)])denied(await back(approver,text),'Reason length','23514','CONTENT_REASON_INVALID');denied(await back(approver,reason,h1,'news','2020-01-01T00:00:00Z'),'Out-of-date return','40001','CONTENT_CHANGED');
 for(const p of [other,coordinator,viewer])denied(await back(p),'Return without authority');assert.equal(count(),'0');assert.equal((await state(admin,'news',h1)).publication_status??(await admin.client.from('news_articles').select('publication_status').eq('id',h1).single()).data.publication_status,'in_review');
 ok(await back(approver,`  ${reason}  `),'return');assert.equal(count(),'1');
 await step(editor,'news',h1,body(2),'in_review');await step(approver,'news',h1,body(2),'published');await step(approver,'news',h1,body(3),'published');denied(await back(editor),'Editor returning a live article');
 const weak=createClient(url,anon,options);ok(await weak.auth.signInWithPassword({email:approver.email,password:approver.password}),'sign in without MFA');denied(await weak.rpc('return_content_to_draft',{p_kind:'news',p_id:h1,p_expected:(await state(admin,'news',h1)).revision,p_reason:reason}),'Returning a live article without MFA');
 ok(await back(approver,'Synthetic second reason.'),'return of a live article');assert.equal((await seen('news_articles_public_v')).filter(r=>r.id===h1).length,0);
 const entries=await past(editor),versions=entries.filter(r=>r.entry==='version'),returns=entries.filter(r=>r.entry==='returned');assert.deepEqual(versions.map(r=>[r.version,r.status,r.snapshot.title]),[[2,'published','Synthetic history 3'],[1,'published','Synthetic history 2']]);
 assert.deepEqual(returns.map(r=>[r.status,r.actor_role,r.reason]),[['published','APPROVER','Synthetic second reason.'],['in_review','APPROVER',reason]]);assert(entries.every(r=>!JSON.stringify(r).includes(approver.id)&&!JSON.stringify(r).includes('Synthetic approver')),'No officer identity');
 const allowed=new Set(sql(`SELECT attname FROM pg_attribute WHERE attrelid='public.news_articles'::regclass AND attnum>0 AND NOT attisdropped AND has_column_privilege('authenticated',attrelid,attnum,'SELECT')`).split('\n'));assert(versions.every(r=>Object.keys(r.snapshot).length&&Object.keys(r.snapshot).every(k=>allowed.has(k))),'Snapshot columns');
 for(const p of [viewer,approver])assert.equal((await past(p)).length,entries.length);
 const note=(p,id,table='news_articles')=>p.client.rpc('op_note_content_return',{p_table:table,p_id:id,p_from:'published',p_reason:'Forged'});for(const p of [admin,editor])denied(await note(p,h1),'Forged reason','42501','CONTENT_RETURN_INVALID');denied(await note(admin,admin.id,'user_profiles'),'Forged target');assert.equal(count(),'2');
 denied(await admin.client.from('content_revisions').select('*'),'Raw revisions');
 for(const [kind,[table]] of Object.entries(cycle)){const id=sql(`SELECT id FROM public.${table} WHERE publication_status='draft' ORDER BY updated_at DESC LIMIT 1`),leads=['term','officer'].includes(kind),who=leads?admin:approver;await step(who,kind,id,{},'in_review');ok(await back(who,reason,id,kind),`${kind} return`);const list=await past(who,id,kind);assert.equal(list[0].reason,reason);assert.equal(list.some(r=>r.entry==='version'),['news','project','research','community','event'].includes(kind),`${kind} versions`);}
 pass('stored versions and return reasons are readable only with the record; a reason of 5 to 500 characters is required and cannot be forged; all nine kinds');

 // Forms.
 const field=(id,type,order,more={})=>({id,type,label:`Synthetic ${id}`,required:true,visible:true,order,...more}),schema=(extra=[],version=1)=>({version,sections:[{id:'about',label:'About',order:0}],fields:[field('full_name','SHORT_TEXT',0),field('email','EMAIL',1,{sectionId:'about',helpText:'Synthetic hint'}),...extra]});
 const draft=(p,id,revision,more={})=>p.client.rpc('save_form_draft',{p_id:id,p_revision:revision,p_title:'Synthetic form',p_slug:'form',p_purpose:'event_registration',p_description:'',p_schema:schema(),p_visibility:'public_slug',p_duplicate_policy:'one_per_email',p_max_submissions:null,p_opens_at:null,p_closes_at:null,p_retention_days:365,...more});
 const f1=randomUUID(),notice='Synthetic privacy notice of twenty or more characters.',publish=(p,id,revision,text=notice)=>p.client.rpc('publish_form_version',{p_id:id,p_revision:revision,p_privacy_notice:text}),act=(p,id,revision,action)=>p.client.rpc('set_form_status',{p_id:id,p_revision:revision,p_action:action}),form=async(p,id)=>ok(await p.client.rpc('list_staff_forms'),'forms').find(f=>f.id===id);
 denied(await draft(viewer,randomUUID(),null),'Viewer form');assert.equal(ok(await draft(coordinator,f1,null),'form'),1);denied(await draft(editor,f1,1),'Another officer’s form');assert.equal(await form(editor,f1),undefined);assert.equal((await form(viewer,f1)).can_edit,false);
 denied(await draft(coordinator,f1,1,{p_schema:{version:1,fields:[field('email','EMAIL',0),field('q1','DATE',1)]}}),'Form without a name question','23514','FORM_SCHEMA_INVALID');
 denied(await draft(coordinator,f1,1,{p_schema:schema([field('q1','DATE',2,{condition:{fieldId:'email',operator:'equals',value:'x'}})])}),'Condition on a text question','23514','FORM_SCHEMA_INVALID');
 denied(await draft(coordinator,f1,1,{p_opens_at:'2027-02-01T00:00Z',p_closes_at:'2027-01-01T00:00Z'}),'Reversed window','23514','FORM_WINDOW_INVALID');denied(await draft(coordinator,f1,1,{p_retention_days:29}),'Retention floor','23514');denied(await draft(coordinator,randomUUID(),null),'Duplicate form address','23505','forms_slug_key');
 assert.equal(ok(await draft(coordinator,f1,1,{p_schema:schema([field('choice','RADIO',2,{options:['A','B']}),field('more','LONG_TEXT',3,{condition:{fieldId:'choice',operator:'equals',value:'A'}})])}),'save'),2);denied(await draft(coordinator,f1,1),'Out-of-date form','40001','FORM_CHANGED');
 denied(await publish(coordinator,f1,2),'Coordinator publishing');denied(await publish(approver,f1,2,'too short'),'Short notice','23514','FORM_NOTICE_INVALID');assert.equal(ok(await publish(approver,f1,2),'publish'),1);
 denied(await publish(approver,f1,3),'Nothing to publish','23514','FORM_UNCHANGED');denied(await draft(coordinator,f1,3,{p_title:'Synthetic live title'}),'Live settings','42501','FORM_LIVE_SETTINGS_RESTRICTED');denied(await draft(admin,f1,3,{p_slug:'moved'}),'Published address','23514','FORM_ADDRESS_LOCKED');
 assert.equal(ok(await draft(coordinator,f1,3,{p_schema:schema([field('q1','DATE',2)])}),'draft change'),4);let row=await form(coordinator,f1);assert.equal(row.published_schema_json.fields.length,4);assert.equal(row.draft_schema_json.fields.length,3);assert.equal(ok(await publish(admin,f1,4),'second version'),2);
 assert.equal(sql(`SELECT string_agg(version||':'||jsonb_array_length(schema_json->'fields'),',' ORDER BY version) FROM public.form_versions WHERE form_id=${lit(f1)}`),'1:4,2:3');
 denied(await admin.client.from('form_versions').select('*'),'Raw versions');
 pass('forms save and publish as fixed versions; question changes stay private; live settings, addresses, schema and notice rules hold');

 // Events, including the link between an event and a form.
 const e1=randomUUID(),ev=(more={})=>({slug:'e',title:'Synthetic event',summary:'Synthetic event summary text.',category:'Workshop',temporal_kind:'scheduled',starts_at:'2027-03-01T09:00:00+02:00',ends_at:'2027-03-01T11:00:00+02:00',venue_name:'Synthetic hall',format:'online',online_url:'https://meet.example.org/x',registration_mode:'none',registration_form_id:null,external_registration_url:null,capacity:null,is_featured_home:false,has_detail_page:false,body_md:null,...more});
 denied(await save(viewer,'event',randomUUID(),null,ev()),'Viewer event');denied(await save(coordinator,'event',e1,null,ev({ends_at:'2027-03-01T08:00:00+02:00'})),'End before start','23514');denied(await save(coordinator,'event',e1,null,ev({online_url:'http://meet.example.org'})),'Insecure link','23514','EVENT_LINK_INVALID');denied(await save(coordinator,'event',e1,null,ev({venue_name:null})),'Missing venue','23502');
 denied(await save(coordinator,'event',e1,null,ev({temporal_kind:'documented_undated_archive',starts_at:null,ends_at:null,registration_mode:'external_link',external_registration_url:'https://example.org'})),'Undated registration','23514');
 ok(await save(coordinator,'event',e1,null,ev()),'event');denied(await save(editor,'event',e1,(await state(admin,'event',e1)).revision,ev()),'Another officer’s event');denied(await save(coordinator,'event',e1,(await state(coordinator,'event',e1)).revision,ev(),'published'),'Coordinator publishing an event');
 const f2=randomUUID();ok(await draft(admin,f2,null,{p_slug:'unpublished'}),'second form');const withForm=ev({registration_mode:'internal_form',registration_form_id:f2});
 denied(await save(admin,'event',e1,(await state(admin,'event',e1)).revision,withForm,'published'),'Unpublished form on a public event','23514','EVENT_FORM_INVALID');withForm.registration_form_id=f1;await step(admin,'event',e1,withForm,'published');
 assert.equal((await seen('events_public_v'))[0].online_url,'https://meet.example.org/x');denied(await act(admin,f1,5,'archive'),'Archiving a form in use','23514','FORM_IN_USE');
 ok(await act(approver,f1,5,'close'),'close');denied(await act(approver,f1,6,'close'),'Closing twice','23514','FORM_ACTION_INVALID');denied(await act(coordinator,f1,6,'reopen'),'Coordinator reopening');ok(await act(approver,f1,6,'reopen'),'reopen');
 await step(admin,'event',e1,withForm,'draft');assert.equal((await seen('events_public_v')).length,0);ok(await act(admin,f1,7,'archive'),'archive');denied(await draft(admin,f1,8),'Editing an archived form','23514','FORM_ARCHIVED');ok(await act(admin,f1,8,'restore'),'restore');assert.equal((await form(admin,f1)).status,'closed');
 assert.equal(sql(`SELECT string_agg(action,',' ORDER BY id) FROM public.audit_activity_logs WHERE target_id=${lit(f1)} AND action LIKE 'form.%'`),'form.draft_created,form.draft_saved,form.version_published,form.draft_saved,form.version_published,form.closed,form.reopened,form.archived,form.restored');
 pass('event dates, venue, links and scope hold; a public event accepts only a published registration form; forms in use cannot be archived; every step is audited');

 sql('UPDATE recovery_runtime.control SET is_isolated=true');for(const [name,args] of Object.entries(calls))denied(await admin.client.rpc(name,args),`${name} during recovery`);sql('UPDATE recovery_runtime.control SET is_isolated=false');
 sql(`UPDATE public.user_profiles SET is_active=false WHERE id=${lit(viewer.id)}`);denied(await viewer.client.rpc('list_staff_forms'),'Inactive officer');sql(`UPDATE public.user_profiles SET is_active=true WHERE id=${lit(viewer.id)}`);
 pass('management closes during recovery isolation and for inactive officers');
 const account=p=>({email:p.email,password:p.password,secret:p.secret});
 if(process.env.PLAYWRIGHT_MODULE){
  const child=spawn(process.execPath,[join(root,'scripts/batch-02-live-browser.mjs')],{cwd:root,stdio:'inherit',env:{...process.env,LIVE_URL:url,LIVE_ANON:anon,LIVE_PEOPLE:JSON.stringify({admin:account(admin),editor:account(editor),coordinator:account(coordinator)})}});
  assert.equal(await new Promise(done=>child.on('close',done)),0,'Browser journey failed');checks++;
 }
 if(process.env.PLAYWRIGHT_MODULE&&process.env.ACCEPTANCE){
  const child=spawn(process.execPath,[join(root,'scripts/batch-02-acceptance-browser.mjs')],{cwd:root,stdio:'inherit',env:{...process.env,LIVE_URL:url,LIVE_ANON:anon,LIVE_DB:container,LIVE_PEOPLE:JSON.stringify(Object.fromEntries(Object.entries(people).map(([k,p])=>[k,account(p)])))}});
  assert.equal(await new Promise(done=>child.on('close',done)),0,'Acceptance failed');checks++;
 }
 if(process.env.HOLD_FOR_REVIEW){
  Object.assign(process.env,{VITE_ADMIN_ENABLED:'true',VITE_PUBLIC_CONTENT_ENABLED:'true',VITE_SUPABASE_URL:url,VITE_SUPABASE_ANON_KEY:anon});delete process.env.NODE_ENV;
  const {build,preview}=await import('vite'),outDir=join(temp,'site');await build({root,logLevel:'error',build:{outDir,emptyOutDir:true}});const server=await preview({root,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:5188,strictPort:true}});
  const show=()=>console.table(Object.values(people).map(p=>({email:p.email,password:p.password,code:totp(p.secret)})));
  console.log(`\nLocal review copy: ${origin}/admin (synthetic accounts, this computer only).\nPress Enter for current MFA codes. Press Ctrl+C to stop and erase it.`);show();
  await new Promise(done=>{process.stdin.on('data',show);process.once('SIGINT',done);process.once('SIGTERM',done);});process.stdin.destroy();await server.close();
 }
 frozen();console.log(`Institutional management: ${checks} groups passed on the disposable stack.`);
} finally {if(started)try{cli('stop','--no-backup')}finally{rmSync(temp,{recursive:true,force:true})}else rmSync(temp,{recursive:true,force:true});}

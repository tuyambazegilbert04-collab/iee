import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const frozenManifests={
  "supabase/migrations.sha256": "9a99f58281a215b653d7bb13905f40583e4ca2d272497865634e9af608eceb2f",
  "supabase/security-migrations.sha256": "36cf6555a1d1fd027b0c852bf91decc26fda19df3e6aa61f02dd9af5c87b71d7",
  "supabase/operational-migrations.sha256": "c2779b8003b3c8b2fd796ab349a7c365277fe9d293578c5d0d6fbf016b74b191",
  "supabase/remediation-0013.sha256": "3122596836da8f20f5f12f79bd8dcf02768e96609e474c25d365f22d1f261e1f",
  "supabase/recovery-0014.sha256": "7d8b6d0c6cf9a7fa61d70932d5eaf0e2ace6548245f3821bda86c25eb6e65c96"
};
const expectedTables=["user_profiles", "user_role_assignments", "staff_resource_assignments", "admin_invitations", "leadership_terms", "officer_profiles", "site_settings", "technical_communities", "news_articles", "projects", "research_entries", "opportunities", "resources", "content_revisions", "media_assets", "media_asset_versions", "media_references", "gallery_albums", "gallery_items", "events", "event_sessions", "session_qr_tokens", "event_registrations", "attendance_email_challenges", "attendance_records", "attendance_corrections", "forms", "form_versions", "form_submissions", "communication_contacts", "email_suppressions", "email_templates", "email_template_versions", "communication_campaigns", "automation_workflows", "automation_executions", "internal_notifications", "email_daily_quota_ledger", "email_outbox_queue", "media_deletion_queue", "api_rate_limits", "provider_quota_snapshots", "external_api_cache", "pii_erasure_ledger", "audit_activity_logs"];
const digest=v=>createHash('sha256').update(v).digest('hex');
export function verifyCompletenessFrozen(root){
 for(const [name,hash] of Object.entries(frozenManifests)){
  const body=readFileSync(join(root,name),'utf8');assert.equal(digest(body),hash,'Frozen manifest changed: '+name);
  for(const line of body.trim().split('\n')){const [h,p]=line.split(/\s+/);assert.equal(digest(readFileSync(join(root,p))),h,'Reviewed migration changed: '+p);}
 }
 const [h,p]=readFileSync(join(root,'supabase/completeness-0015.sha256'),'utf8').trim().split(/\s+/);assert.equal(digest(readFileSync(join(root,p))),h,'0015 checksum mismatch');
}
export async function verifyCompleteness({root,sql,file,spawnSQL,pass}){
 verifyCompletenessFrozen(root);pass('F1 all fourteen reviewed migrations and five manifest bytes preserved; separate 0015 checksum');
 const body=readFileSync(join(root,'supabase/migrations/20261209001500_provider_observations_and_cache.sql'),'utf8');
 const before=sql("SELECT md5(coalesce(string_agg(pg_get_functiondef(p.oid),'' ORDER BY p.oid),'')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'").trim();
 let failed=false;try{sql(body.replace(/^COMMIT;\s*$/m,"DO $$ BEGIN RAISE EXCEPTION 'INJECTED_COMPLETENESS_0015';END $$;COMMIT;"))}catch(e){if(!e.message.includes('INJECTED_COMPLETENESS_0015'))throw e;failed=true}
 assert(failed);assert.equal(sql("SELECT to_regclass('public.provider_quota_snapshots') IS NULL AND to_regclass('public.external_api_cache') IS NULL AND NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='recovery_reset_provider_state')").trim(),'t');
 assert.equal(sql("SELECT md5(coalesce(string_agg(pg_get_functiondef(p.oid),'' ORDER BY p.oid),'')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'").trim(),before);
 pass('F1 0015 injected rollback removes tables, functions, indexes and recovery trigger');
 sql(body);pass('F1 0015 retry installs both approved tables without provider data');
 const actual=sql("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename").trim().split('\n');assert.deepEqual(actual,[...expectedTables].sort());
 const archive=sql("SELECT tablename FROM pg_tables WHERE schemaname='legacy_archive' ORDER BY tablename").trim().split('\n');
 assert.deepEqual(archive.filter(n=>!n.endsWith('_v0_table')),['contact_messages_raw','events_raw','id_mappings','updates_raw']);
 assert(archive.filter(n=>n.endsWith('_v0_table')).every(n=>['contact_messages_v0_table','events_v0_table','updates_v0_table'].includes(n)));
 assert.equal(sql("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity AND c.relforcerowsecurity").trim(),'45');
 assert.equal(sql("SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname IN ('provider_quota_snapshots_pkey','external_api_cache_pkey','external_api_cache_expiry_idx')").trim(),'3');
 const columns=sql("SELECT table_name||':'||string_agg(column_name||'='||data_type,',' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('provider_quota_snapshots','external_api_cache') GROUP BY table_name ORDER BY table_name").trim();
 assert.equal(columns,'external_api_cache:cache_key=text,provider=text,payload_json=jsonb,expires_at=timestamp with time zone,updated_at=timestamp with time zone\nprovider_quota_snapshots:provider=text,metrics_json=jsonb,allowance_json=jsonb,sync_status=text,last_error=text,last_synced_at=timestamp with time zone');
 pass('F1 exact 45 active table names, canonical archives, forced RLS, approved columns and indexes');
 file('supabase/tests/assert-provider-security.sql');pass('F1 closed raw grants, helper execution, all role/MFA and trusted-server boundaries');
 file('supabase/tests/assert-provider-lifecycle.sql');pass('F1 constraints, safe metadata, expiration/pruning, quota authority and restored-state quarantine');
 async function race(first,blocked,after,label){
  const child=spawnSQL();let output='',errors='';
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(errors||'F1 worker failed')))});done.catch(()=>{});
  const ready=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('F1 barrier timeout')),10000);child.stdout.on('data',v=>{output+=v.toString();if(output.includes('F1_READY')){clearTimeout(timer);resolve()}});child.stderr.on('data',v=>errors+=v.toString());done.catch(e=>{clearTimeout(timer);reject(e)})});
  try{child.stdin.write(`BEGIN;${first};SELECT 'F1_READY';\n`);await ready;let waits=false;try{sql(`SET lock_timeout='250ms';${blocked}`)}catch(e){if(!e.message.includes('lock timeout'))throw e;waits=true}assert(waits,'Missing write serialization');child.stdin.end('COMMIT;\n');await done;after();pass(label)}finally{if(child.exitCode===null)child.stdin.end('ROLLBACK;\n')}
 }
 const store=(time,number)=>`SELECT public.op_store_provider_snapshot('brevo','{"emails_sent":${number}}','{}','ok',NULL,'${time}'::timestamptz)`;
 await race(store('2020-01-03Z',3),store('2020-01-02Z',2),()=>{
  assert.equal(sql(store('2020-01-02Z',2)).trim(),'f');assert.equal(sql(store('2020-01-03Z',3)).trim(),'t');assert.equal(sql(store('2020-01-03Z',4)).trim(),'f');
  assert.equal(sql("SELECT count(*)=1 AND min(metrics_json->>'emails_sent')='3' FROM public.provider_quota_snapshots WHERE provider='brevo'").trim(),'t');
 },'F1 concurrent snapshots serialize; older/equal-conflicting observations cannot overwrite latest');
 const cache="SELECT public.op_store_external_cache('flickr:oembed:'||repeat('c',64),'flickr','{\"type\":\"photo\",\"source_url\":\"https://www.flickr.com/photos/ieeerwanda/123/\",\"author_url\":\"https://www.flickr.com/photos/ieeerwanda/\"}',clock_timestamp()+interval '1 hour')";
 await race(cache,cache,()=>{sql(cache);assert.equal(sql("SELECT count(*) FROM public.external_api_cache WHERE cache_key='flickr:oembed:'||repeat('c',64)").trim(),'1')},'F1 concurrent cache refresh preserves one key and complete atomic payload');
 await race(store('2020-01-04Z',4),'SELECT public.recovery_set_isolation(true)',()=>{
  sql('SELECT public.recovery_set_isolation(true)');
  assert.equal(sql("SELECT count(*)=0 FROM public.external_api_cache").trim(),'t');
  assert.equal(sql("SELECT bool_and(sync_status='unconfigured' AND last_error='RECOVERY_RECONCILIATION_REQUIRED') FROM public.provider_quota_snapshots").trim(),'t');
  sql('SELECT public.recovery_set_isolation(false)');
 },'F1 observation-first blocks restore isolation; committed provider state is then invalidated');
 await race('SELECT public.recovery_set_isolation(true)',store('2020-01-05Z',5),()=>{
  let denied=false;try{sql(store('2020-01-05Z',5))}catch(e){if(!e.message.includes('RECOVERY_QUARANTINED'))throw e;denied=true}assert(denied);
  sql('SELECT public.recovery_set_isolation(false)');
 },'F1 isolation-first blocks then rejects provider writes without stale-state resurrection');
 sql('DELETE FROM public.external_api_cache;DELETE FROM public.provider_quota_snapshots');
 verifyCompletenessFrozen(root);pass('F1 all previous migration/checksum evidence preserved after new tests');
}

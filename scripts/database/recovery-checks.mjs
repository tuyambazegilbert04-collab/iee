import {readFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {verify52dFrozen} from './remediation-52d-checks.mjs';
import {verifyRecoveryContracts} from '../recovery/contract-checks.mjs';
import {createBackup,readBackup,restoreBackup} from '../recovery/backup.mjs';
import {canonical,sha,normalizeIntent,signed} from '../recovery/journal.mjs';
const lit=s=>`'${String(s).replaceAll("'","''")}'`;
export async function verifyRecovery({root,sql,file,pass,transport}){
 verify52dFrozen(root);const frozen=readFileSync(join(root,'supabase/remediation-0013.sha256'),'utf8').trim().split(/\s+/);assert.equal(sha(readFileSync(join(root,frozen[1]))),frozen[0]);
 const work=mkdtempSync('/tmp/ieee-r5-verified-');
 try{
  const ctx=await verifyRecoveryContracts({root,work:join(work,'contracts'),pass});
  if(!transport)throw new Error('DISPOSABLE_RECOVERY_TRANSPORT_REQUIRED');
  const before=ctx.make(join(work,'pre-migration-journal'));
  const snapshot=createBackup({directory:join(work,'pre-migration-0014'),dump:transport.dump,age:ctx.age,recipient:ctx.recipient,signingKey:ctx.backupSigning,journalHead:before.journal.fetch(before.custody).head,purpose:'pre_migration',inventory:{schemaDigest:sha(sql('SELECT count(*) FROM pg_class')),secretNames:['RECOVERY_AGE_PRIVATE_KEY'],authFixtureOnly:true}});
  assert(readFileSync(snapshot.archive).length>0);pass('R5 encrypted pre-migration 0014 snapshot completes before any new DDL');
  const body=readFileSync(join(root,'supabase/migrations/20261208001400_recovery_foundation.sql'),'utf8');let failed=false;
 try{sql(body.replace(/^COMMIT;\s*$/m,"DO $$ BEGIN RAISE EXCEPTION 'INJECTED_RECOVERY_0014';END $$;COMMIT;"))}catch(error){if(!error.message.includes('INJECTED_RECOVERY_0014'))throw error;failed=true}
 assert(failed);assert.equal(sql("SELECT to_regclass('public.pii_erasure_ledger') IS NULL AND NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='privacy_executor')").trim(),'t');pass('R5 migration 0014 injected failure rolls back roles, policies and tables');
 sql(body);pass('R5 migration 0014 retry installs recovery foundation');
 file('supabase/tests/recovery-fixture.sql');file('supabase/tests/assert-recovery-foundation.sql');pass('R5 legacy backfill/reconciliation, no unjournaled deletion and private-role isolation');
 // Commit a verified synthetic backfill before taking the pre-erasure backup.
 sql("SELECT public.migration_backfill_contact(1,(SELECT id FROM recovery_fixture.ids WHERE k='contact_form'),1)");
  if(transport)await verifyRestore({root,sql,pass,transport,ctx,work});
 }finally{rmSync(work,{recursive:true,force:true})}
 verify52dFrozen(root);assert.equal(sha(readFileSync(join(root,frozen[1]))),frozen[0]);pass('R5 reviewed migrations 0001–0013 and four manifests preserved');
}
async function verifyRestore({root,sql,pass,transport,ctx,work}){
 const {journal,custody}=ctx.make(join(work,'authoritative-journal'));
 const artifacts=join(work,'encrypted-backups'),releases=join(work,'custodian-release');
 const allRows=`SELECT coalesce(string_agg(format('SELECT to_jsonb(t)::text FROM %I.%I t',n.nspname,c.relname),' UNION ALL '),'SELECT NULL::text WHERE false') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','legacy_archive') AND c.relkind='r'`;
 const canaryPresent=q=>q('SELECT count(*) FROM ('+q(allRows).trim()+") rows(value) WHERE position('R5_SYNTHETIC_ERASE_CANARY' in value)>0").trim()!=='0';
 const schemaSQL=`SELECT md5(coalesce((SELECT string_agg(pg_get_functiondef(p.oid),'' ORDER BY p.oid::regprocedure::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'),'')||coalesce((SELECT string_agg(c.relname||c.relrowsecurity||c.relforcerowsecurity||coalesce((SELECT string_agg(a.grantee::text||':'||a.privilege_type||':'||a.is_grantable::text,',' ORDER BY a.grantee,a.privilege_type,a.is_grantable) FROM aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a),''),'' ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','legacy_archive') AND c.relkind='r'),''))`;
 const schemaDigest=sql(schemaSQL).trim();const sourceRows=sql("SELECT count(*) FROM legacy_archive.id_mappings").trim();
 const applySQL=(id,receipt,replay=false)=>`SELECT public.recovery_apply_erasure(${lit(id)}::uuid,${lit(JSON.stringify(receipt))}::jsonb,${replay})`;
 const importSQL=intent=>`SELECT public.recovery_import_intent(${lit(intent.id)},${lit(intent.manifest_text)}::jsonb,${lit(intent.manifest_sha256)},${lit(intent.scope_sha256)},${lit(intent.policy_version)},${lit(intent.effective_before)},${lit(intent.reason)})`;
 const capture=(q,scope,reason='subject_erasure_request')=>{
  const cutoff=q('SELECT clock_timestamp()').trim();return normalizeIntent(JSON.parse(q(`SELECT public.recovery_prepare_erasure(${lit(randomUUID())},${lit(JSON.stringify(scope))}::jsonb,${lit(cutoff)},${lit(reason)})`).trim()));
 };
 const appendVerified=intent=>{journal.append(intent,journal.fetch(custody).etag,custody);return journal.verifiedReceipt(intent.id,custody)};
 const db={...transport,
  importIntent(target,intent){transport.sql(target,importSQL(intent))},
  apply(target,id,receipt,replay){transport.sql(target,applySQL(id,receipt,replay))},
  retention(target){const q=text=>transport.sql(target,text);const cutoff=q('SELECT clock_timestamp()').trim();const scope=JSON.parse(q(`SELECT public.recovery_retention_scope(${lit(cutoff)})`).trim());if(Object.keys(scope).length){const intent=capture(q,scope,'retention_expiry');const receipt=appendVerified(intent);q(applySQL(intent.id,receipt))}},
  invalidate(target){transport.sql(target,'SELECT public.recovery_invalidate_restored_capabilities()')},
  assertSafe(target){const q=text=>transport.sql(target,text);assert(transport.isIsolated(target));assert(!canaryPresent(q));assert.equal(q('SELECT count(*) FROM ('+q(allRows).trim()+") rows(value) WHERE position('R5_SYNTHETIC_RETENTION_BODY' in value)>0").trim(),'0');assert.equal(q(schemaSQL).trim(),schemaDigest);assert.equal(q("SELECT NOT has_schema_privilege('projection_owner','public','CREATE') AND(SELECT bool_and(proowner='projection_owner'::regrole) FROM pg_proc WHERE oid IN ('public.get_public_media(uuid[])'::regprocedure,'public.get_public_settings(text[])'::regprocedure))").trim(),'t');assert.equal(q('SELECT count(*) FROM legacy_archive.id_mappings').trim(),sourceRows);assert.equal(q("SELECT count(*) FROM public.pii_erasure_ledger WHERE state<>'applied'").trim(),'0');assert.equal(q("SELECT count(*) FROM public.session_qr_tokens WHERE revoked_at IS NULL").trim(),'0');assert.equal(q("SELECT count(*) FROM public.email_outbox_queue WHERE reservation_state IN ('reserved','sending') OR locked_until IS NOT NULL").trim(),'0');q('SELECT public.migration_reconcile_legacy()');
   assert.equal(q('BEGIN;SET LOCAL ROLE anon;SELECT count(*) FROM public.events_public_v;ROLLBACK').trim(),'0');
   assert(Number(q("BEGIN;SELECT public.recovery_set_isolation(false);SET LOCAL ROLE anon;SELECT count(*) FROM public.events_public_v;ROLLBACK").trim())>0);
  },
  assertIntentsApplied(target,entries){for(const entry of entries){const b=entry.frame.body;assert.equal(transport.sql(target,`SELECT count(*) FROM public.pii_erasure_ledger WHERE id=${lit(b.operationId)} AND manifest_sha256=${lit(b.manifestSha256)} AND state='applied'`).trim(),'1')}}
 };
 try{
  const backup=createBackup({directory:artifacts,dump:transport.dump,age:ctx.age,recipient:ctx.recipient,signingKey:ctx.backupSigning,journalHead:journal.fetch(custody).head,purpose:'on_demand',inventory:{schemaDigest,secretNames:['BREVO_API_KEY','IMAGEKIT_PRIVATE_KEY','ATTENDANCE_HMAC_KEY'],mediaFilesRecovered:false,authFixtureOnly:true}});
  assert(!readFileSync(backup.archive).includes(Buffer.from('R5_SYNTHETIC_ERASE_CANARY')));const decoded=readBackup({...backup,age:ctx.age,identityPath:ctx.identityPath,keys:ctx.backupKeys});assert(decoded.plain.subarray(0,5).toString()==='PGDMP');pass('R5 actual pg_dump archive encrypted/signed as pre-erasure on-demand snapshot');
  const submission=sql("SELECT id FROM recovery_fixture.ids WHERE k='submission'").trim();const intent=capture(sql,{submission_ids:[submission],legacy_contact_ids:['1']});
  assert(canaryPresent(sql));assert.throws(()=>journal.verifiedReceipt(intent.id,custody),/RECEIPT_MISSING/);
  let denied=false;try{sql(`BEGIN;SET LOCAL ROLE authenticated;SELECT set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000101","aal":"aal2"}',true);SELECT public.get_staff_submission(${lit(submission)});COMMIT`)}catch(error){if(!error.message.includes('PII_ERASURE_PENDING'))throw error;denied=true}assert(denied);
  assert.equal(sql("SELECT public.op_begin_delivery((SELECT id FROM public.email_outbox_queue WHERE envelope_key=repeat('7',64)))->>'status'").trim(),'ERASURE_PENDING');
  pass('R5 prepared intent quarantines staff reads and mail dispatch before journal append');
  const receipt=appendVerified(intent);let interrupted=false;
  try{sql(`BEGIN;${applySQL(intent.id,receipt)};DO $$ BEGIN RAISE EXCEPTION 'INJECTED_ERASURE_APPLY';END $$;COMMIT;`)}catch(error){if(!error.message.includes('INJECTED_ERASURE_APPLY'))throw error;interrupted=true}
  assert(interrupted);assert(canaryPresent(sql));assert.equal(sql(`SELECT state FROM public.pii_erasure_ledger WHERE id=${lit(intent.id)}`).trim(),'prepared');
  sql(applySQL(intent.id,receipt));assert(!canaryPresent(sql));const applied=sql(`SELECT to_jsonb(l) FROM public.pii_erasure_ledger l WHERE id=${lit(intent.id)}`).trim();sql(applySQL(intent.id,receipt));assert.equal(sql(`SELECT to_jsonb(l) FROM public.pii_erasure_ledger l WHERE id=${lit(intent.id)}`).trim(),applied);
  assert.equal(sql("SELECT payload->>'erased' FROM legacy_archive.contact_messages_raw WHERE legacy_id=1").trim(),'true');assert.equal(sql("SELECT name FROM legacy_archive.contact_messages_v0_table WHERE id=1").trim(),'[REDACTED]');pass('R5 durable journal precedes atomic erasure; failed apply rolls back and retry scrubs modern/legacy copies idempotently');
  const args={backup,age:ctx.age,identityPath:ctx.identityPath,backupKeys:ctx.backupKeys,journal,custody,db,releaseKey:ctx.custodySigning,releaseDirectory:releases};
  let paused;try{restoreBackup({...args,fault:'after-restore'})}catch(error){if(error.message!=='INJECTED_RESTORE_INTERRUPTION')throw error;paused=error.target}
  assert(paused&&transport.isIsolated(paused));assert(canaryPresent(text=>transport.sql(paused,text)));assert.equal(transport.sql(paused,'BEGIN;SET LOCAL ROLE anon;SELECT count(*) FROM public.events_public_v;ROLLBACK').trim(),'0');pass('R5 interruption after restore keeps old PII isolated with API reads denied');
  const started=performance.now();const restored=restoreBackup(args);assert.equal(restored.stage,'ready_for_custodian');assert(transport.isIsolated(restored.target));assert(!canaryPresent(text=>transport.sql(restored.target,text)));pass('R5 t0 backup replay of current journal and current retention prevents erased-data resurrection');
  const head=journal.fetch(custody).head;const repeat=restoreBackup(args);assert.equal(journal.fetch(custody).head.entryHash,head.entryHash);assert(!canaryPresent(text=>transport.sql(repeat.target,text)));pass('R5 repeated restore replays authoritative intents without another retention operation');
  const oldManifest=join(artifacts,'older-on-demand.manifest.json');writeFileSync(oldManifest,canonical(signed({...backup.body,createdAt:new Date(Date.now()-40*86400000).toISOString()},ctx.backupSigning)),{mode:0o600});
  const older=restoreBackup({...args,backup:{...backup,manifest:oldManifest}});assert(!canaryPresent(text=>transport.sql(older.target,text)));assert.equal(journal.fetch(custody).head.entryHash,head.entryHash);pass('R5 synthetic 40-day on-demand export still replays current tombstones beyond the 14-day artifact window');
  const broken=transport.createIsolated();let restoreFailed=false;try{transport.restore(broken,decoded.plain.subarray(0,Math.floor(decoded.plain.length*.65)))}catch(error){if(!error.message.startsWith('RECOVERY_RESTORE_FAILED'))throw error;restoreFailed=true}assert(restoreFailed);assert(transport.isIsolated(broken));assert.equal(transport.sql(broken,"SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','legacy_archive') AND c.relkind='r'").trim(),'0');pass('R5 truncated actual pg_restore fails with single-transaction schema/data rollback');
  const originalArchive=readFileSync(backup.archive),tampered=Buffer.from(originalArchive);tampered[tampered.length-1]^=1;writeFileSync(backup.archive,tampered);assert.throws(()=>restoreBackup(args),/ARTIFACT_TAMPERED/);writeFileSync(backup.archive,originalArchive);
  const originalHead=readFileSync(journal.headPath);const oldHead=ctx.make(join(work,'old-journal')).journal;writeFileSync(journal.headPath,readFileSync(oldHead.headPath));assert.throws(()=>restoreBackup(args),/STALE_JOURNAL/);writeFileSync(journal.headPath,originalHead);assert.throws(()=>restoreBackup({...args,backupKeys:{}}),/SIGNATURE_INVALID/);pass('R5 restore rejects tampered artifact, missing verification key and stale independent journal');
  for(const target of transport.targets())assert(transport.isIsolated(target));console.log(`R5 local rehearsal: ${backup.body.bytes} encrypted bytes; combined restore/failure-check time ${Math.round(performance.now()-started)}ms; no traffic/workers enabled.`);
 }finally{transport.cleanup()}
}

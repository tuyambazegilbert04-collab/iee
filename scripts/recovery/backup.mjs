import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {canonical,sha,signed,verified,durableWrite} from './journal.mjs';
export function createBackup({directory,dump,age,recipient,signingKey,keyVersion='backup-v1',journalHead,clock=()=>new Date(),purpose='pre_migration',inventory}){
 if(!['daily','pre_migration','on_demand'].includes(purpose)||!inventory?.schemaDigest||!Array.isArray(inventory.secretNames)||inventory.secretNames.some(k=>!/^[A-Z][A-Z0-9_]{0,63}$/.test(k)))throw new Error('BACKUP_INVENTORY_INVALID');
 mkdirSync(directory,{recursive:true,mode:0o700});const id=randomUUID(),plain=dump(),encrypted=age.encrypt(plain,recipient);
 const body={id,createdAt:clock().toISOString(),purpose,keyVersion,retentionDays:14,plainSha256:sha(plain),cipherSha256:sha(encrypted),bytes:encrypted.length,journalHead,inventory};
 const archive=join(directory,id+'.dump.age'),manifest=join(directory,id+'.manifest.json');durableWrite(archive,encrypted,{exclusive:true});durableWrite(manifest,canonical(signed(body,signingKey)),{exclusive:true});
 // A local durable write is not an offsite upload receipt.
 return {archive,manifest,body};
}
export function readBackup({archive,manifest,age,identityPath,keys}){
 const body=verified(JSON.parse(readFileSync(manifest)),keys),encrypted=readFileSync(archive);
 if(sha(encrypted)!==body.cipherSha256||encrypted.length!==body.bytes)throw new Error('BACKUP_ARTIFACT_TAMPERED');
 const plain=age.decrypt(encrypted,identityPath);if(sha(plain)!==body.plainSha256)throw new Error('BACKUP_PLAINTEXT_TAMPERED');return {body,plain};
}
// DB adapter owns only freshly generated disposable target names and controls
// revocation/isolation outside pg_restore. No URL or production credential here.
export function restoreBackup({backup,age,identityPath,backupKeys,journal,custody,db,releaseKey,releaseKeyVersion='custody-v1',releaseDirectory,fault}){
 const target=db.createIsolated();let stage='created';
 try{
  const {body,plain}=readBackup({...backup,age,identityPath,keys:backupKeys});
  const current=journal.fetch(custody);
  if(current.head.sequence<body.journalHead.sequence||current.head.sequence===body.journalHead.sequence&&current.head.entryHash!==body.journalHead.entryHash)throw new Error('BACKUP_JOURNAL_ROLLBACK');
  db.restore(target,plain);stage='restored';if(fault==='after-restore')throw new Error('INJECTED_RESTORE_INTERRUPTION');
  const snapshot=journal.fetch(custody);
  for(const entry of snapshot.entries){const intent=journal.decrypt(entry,identityPath);db.importIntent(target,intent);const receipt=journal.verifiedReceipt(intent.id,custody);db.apply(target,intent.id,receipt,true)}
  stage='replayed';if(fault==='after-replay')throw new Error('INJECTED_RESTORE_INTERRUPTION');
  // Current retention is itself a write-ahead operation. The adapter prepares
  // and journals it; it must never delete records before this durable boundary.
  db.retention(target,{journal,custody,identityPath});
  db.invalidate(target);
  db.assertSafe(target);
  return journal.withBarrier(custody,latest=>{
   db.assertIntentsApplied(target,latest.entries);
   const checkpoint=signed({target,sequence:latest.head.sequence,entryHash:latest.head.entryHash,stage:'ready_for_custodian',keyVersion:releaseKeyVersion},releaseKey);
   mkdirSync(releaseDirectory,{recursive:true,mode:0o700});durableWrite(join(releaseDirectory,target+'.release.json'),canonical(checkpoint),{exclusive:true});
   // No web endpoint/jobs are enabled. A future cutover must reverify this head.
   return {target,stage:'ready_for_custodian',checkpoint};
  });
 }catch(error){db.recordFailure(target,{stage,code:error.message.split(':')[0]});throw Object.assign(error,{target,stage})}
}

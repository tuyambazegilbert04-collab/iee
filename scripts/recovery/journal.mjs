// Local disposable transport models the separate private GitHub journal's
// immutable objects + conditional head. It performs NO Git/GitHub operations.
import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,rmSync,existsSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,sign,verify,randomUUID} from 'node:crypto';
export const ZERO='0'.repeat(64);
export function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value)}
export const sha=value=>createHash('sha256').update(value).digest('hex');
export function signed(body,key){return {body,signature:sign(null,Buffer.from(canonical(body)),key).toString('base64')}}
export function verified(frame,keys){const key=keys[frame?.body?.keyVersion];if(!key||!frame.signature||!verify(null,Buffer.from(canonical(frame.body)),key,Buffer.from(frame.signature,'base64')))throw new Error('JOURNAL_SIGNATURE_INVALID');return frame.body}
export function durableWrite(path,bytes,{exclusive=false}={}){const fd=openSync(path,exclusive?'wx':'w',0o600);try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}const parent=openSync(join(path,'..'),'r');try{fsyncSync(parent)}finally{closeSync(parent)}}
export function durableAppend(path,bytes){const fd=openSync(path,'a',0o600);try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}const parent=openSync(join(path,'..'),'r');try{fsyncSync(parent)}finally{closeSync(parent)}}
export function atomicWrite(path,bytes){const next=path+'.'+randomUUID()+'.tmp';durableWrite(next,bytes);renameSync(next,path);const fd=openSync(join(path,'..'),'r');try{fsyncSync(fd)}finally{closeSync(fd)}}
export class Custody{
 constructor({directory,signingKey,keys,keyVersion='custody-v1'}){this.directory=directory;this.signingKey=signingKey;this.keys=keys;this.keyVersion=keyVersion;mkdirSync(directory,{recursive:true,mode:0o700});this.path=join(directory,'checkpoint.json')}
 read(){if(!existsSync(this.path))throw new Error('CUSTODY_CHECKPOINT_MISSING');return verified(JSON.parse(readFileSync(this.path)),this.keys)}
 initialize(){if(existsSync(this.path))throw new Error('CUSTODY_ALREADY_INITIALIZED');durableWrite(this.path,canonical(signed({sequence:0,entryHash:ZERO,keyVersion:this.keyVersion},this.signingKey)),{exclusive:true})}
 assert(head){const prior=this.read();if(head.sequence<prior.sequence||head.sequence===prior.sequence&&head.entryHash!==prior.entryHash)throw new Error('STALE_JOURNAL_HEAD')}
 advance(head){const lock=join(this.directory,'.checkpoint-lock');try{mkdirSync(lock,{mode:0o700})}catch(e){if(e.code==='EEXIST')throw new Error('CUSTODY_CAS_BUSY');throw e}try{this.assert(head);atomicWrite(this.path,canonical(signed({sequence:head.sequence,entryHash:head.entryHash,keyVersion:this.keyVersion},this.signingKey)))}finally{rmSync(lock,{recursive:true,force:true})}}
}
export function normalizeIntent(input){
 const result={};for(const key of ['id','manifest_text','manifest_sha256','scope_sha256','policy_version','effective_before','reason'])result[key]=input[key];
 if(!/^[a-f0-9-]{36}$/.test(result.id)||result.policy_version!=='erasure-v1'||!/^[a-f0-9]{64}$/.test(result.manifest_sha256)||!/^[a-f0-9]{64}$/.test(result.scope_sha256)||!['subject_erasure_request','retention_expiry'].includes(result.reason)||!Number.isFinite(Date.parse(result.effective_before))||typeof result.manifest_text!=='string'||result.manifest_text.length>1048576)throw new Error('JOURNAL_INTENT_INVALID');
 const targets=JSON.parse(result.manifest_text);if(!Array.isArray(targets)||targets.length<1||targets.length>10000)throw new Error('JOURNAL_INTENT_INVALID');
 for(const t of targets){if(Object.keys(t).sort().join(',')!=='mask,pk,table'||!['pii-v1','mail-body-v1'].includes(t.mask)||Object.keys(t.pk||{}).join(',')!=='id'||typeof t.pk.id!=='string'||!/^([a-f0-9-]{36}|-?[0-9]{1,19})$/.test(t.pk.id)||!/^((public\.(form_submissions|event_registrations|attendance_records|attendance_corrections|attendance_email_challenges|communication_contacts|internal_notifications|email_outbox_queue))|(legacy_archive\.(contact_messages|events|updates)_(raw|v0_table)))$/.test(t.table))throw new Error('JOURNAL_INTENT_INVALID')}
 if(sha(result.manifest_text)!==result.manifest_sha256)throw new Error('JOURNAL_INTENT_INVALID');return result;
}
export class LocalJournal{
 constructor({directory,age,recipient,signingKey,keys,keyVersion='journal-v1'}){Object.assign(this,{directory,age,recipient,signingKey,keys,keyVersion});mkdirSync(join(directory,'objects'),{recursive:true,mode:0o700});this.headPath=join(directory,'head.json')}
 initialize(){if(existsSync(this.headPath))throw new Error('JOURNAL_ALREADY_INITIALIZED');durableWrite(this.headPath,canonical(signed({sequence:0,entryHash:ZERO,keyVersion:this.keyVersion},this.signingKey)),{exclusive:true})}
 fetch(custody){
  const headFrame=JSON.parse(readFileSync(this.headPath));const head=verified(headFrame,this.keys);if(!Number.isSafeInteger(head.sequence)||head.sequence<0||!/^[a-f0-9]{64}$/.test(head.entryHash))throw new Error('JOURNAL_HEAD_INVALID');custody.assert(head);
  const entries=[];const operations=new Set();let hash=head.entryHash,seq=head.sequence;
  while(seq>0){const frame=JSON.parse(readFileSync(join(this.directory,'objects',hash+'.entry')));if(sha(canonical(frame))!==hash)throw new Error('JOURNAL_CHAIN_INVALID');const body=verified(frame,this.keys);
   if(body.sequence!==seq||body.policyVersion!=='erasure-v1'||operations.has(body.operationId)||!/^[a-f0-9]{64}$/.test(body.prevHash))throw new Error('JOURNAL_POLICY_OR_CHAIN_INVALID');
   const encrypted=readFileSync(join(this.directory,'objects',body.cipherSha256+'.age'));if(sha(encrypted)!==body.cipherSha256)throw new Error('JOURNAL_CIPHERTEXT_INVALID');
   entries.push({frame,hash,encrypted});operations.add(body.operationId);hash=body.prevHash;seq--;
  }
  if(hash!==ZERO)throw new Error('JOURNAL_GAP');return {head,headFrame,entries:entries.reverse(),etag:sha(canonical(headFrame))};
 }
 append(intent,expected,custody,{fault}={}){
  intent=normalizeIntent(intent);
  const lock=join(this.directory,'.cas-lock');try{mkdirSync(lock,{mode:0o700})}catch(e){if(e.code==='EEXIST')throw new Error('JOURNAL_CAS_BUSY');throw e}
  try{
   const current=this.fetch(custody);const text=canonical(intent);const prior=current.entries.find(e=>e.frame.body.operationId===intent.id);
   if(prior){if(prior.frame.body.intentSha256!==sha(text))throw new Error('JOURNAL_OPERATION_CONFLICT');return this.receipt(prior)}
   if(current.etag!==expected)throw new Error('JOURNAL_CAS_CONFLICT');
   if(intent.policy_version!=='erasure-v1'||sha(intent.manifest_text)!==intent.manifest_sha256)throw new Error('JOURNAL_INTENT_INVALID');
   const encrypted=this.age.encrypt(Buffer.from(text),this.recipient),cipherSha256=sha(encrypted);
   const body={sequence:current.head.sequence+1,prevHash:current.head.entryHash,operationId:intent.id,manifestSha256:intent.manifest_sha256,intentSha256:sha(text),policyVersion:intent.policy_version,keyVersion:this.keyVersion,cipherSha256};
   const frame=signed(body,this.signingKey),hash=sha(canonical(frame));
   durableWrite(join(this.directory,'objects',cipherSha256+'.age'),encrypted,{exclusive:true});durableWrite(join(this.directory,'objects',hash+'.entry'),canonical(frame),{exclusive:true});
   if(fault==='before-head')throw new Error('INJECTED_BEFORE_JOURNAL_HEAD');
   atomicWrite(this.headPath,canonical(signed({sequence:body.sequence,entryHash:hash,keyVersion:this.keyVersion},this.signingKey)));
   if(fault==='after-head')throw new Error('JOURNAL_ACK_UNKNOWN');
   return this.receipt({frame,hash});
  }finally{rmSync(lock,{recursive:true,force:true})}
 }
 withBarrier(custody,callback){const lock=join(this.directory,'.cas-lock');try{mkdirSync(lock,{mode:0o700})}catch(e){if(e.code==='EEXIST')throw new Error('JOURNAL_CAS_BUSY');throw e}try{return callback(this.fetch(custody))}finally{rmSync(lock,{recursive:true,force:true})}}
 receipt(entry){const b=entry.frame.body;return {operation_id:b.operationId,manifest_sha256:b.manifestSha256,sequence:b.sequence,commit_sha:entry.hash,signature:entry.frame.signature,policy_version:b.policyVersion}}
 decrypt(entry,identityPath){const bytes=this.age.decrypt(entry.encrypted,identityPath),intent=normalizeIntent(JSON.parse(bytes));const b=entry.frame.body;if(sha(canonical(intent))!==b.intentSha256||sha(intent.manifest_text)!==b.manifestSha256||intent.id!==b.operationId||intent.policy_version!==b.policyVersion)throw new Error('JOURNAL_DECRYPTED_INTENT_INVALID');return intent}
 verifiedReceipt(operationId,custody){const current=this.fetch(custody);const entry=current.entries.find(e=>e.frame.body.operationId===operationId);if(!entry)throw new Error('JOURNAL_RECEIPT_MISSING');custody.advance(current.head);return this.receipt(entry)}
}

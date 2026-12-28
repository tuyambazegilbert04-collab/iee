// Independent operations-host probe contract. No Supabase SDK/email dependency.
import {mkdirSync,appendFileSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {canonical,signed,verified,atomicWrite,durableAppend} from './journal.mjs';
export async function monitorRecovery({directory,probes,custody,alarm,clock=()=>new Date(),signingKey,backupKeys,journalKeys,maxPendingHours,keyVersion='custody-v1'}){
 const now=clock();const incidents=[];let head=null,ageHours=null;
 const results=await Promise.allSettled([Promise.resolve().then(()=>probes.database()),Promise.resolve().then(()=>probes.backup()),Promise.resolve().then(()=>probes.journal())]);
 if(results[0].status!=='fulfilled'||results[0].value?.reachable!==true)incidents.push('DATABASE_UNREACHABLE');
 else{const meta=results[0].value;if(!Number.isSafeInteger(meta.pendingCount)||meta.pendingCount<0)incidents.push('ERASURE_METADATA_UNVERIFIED');else if(meta.pendingCount>0){const age=(now-new Date(meta.oldestPendingAt))/3600000;if(!Number.isFinite(age)||!Number.isFinite(maxPendingHours)||maxPendingHours<=0)incidents.push('ERASURE_MONITOR_POLICY_UNCONFIGURED');else if(age>maxPendingHours||age<-.083)incidents.push('ERASURE_OPERATION_OVERDUE')}}
 if(results[1].status!=='fulfilled')incidents.push('BACKUP_METADATA_UNAVAILABLE');else{
  try{const receipt=verified(results[1].value,backupKeys);
   if(!receipt.uploadAcknowledged)incidents.push('BACKUP_UPLOAD_UNVERIFIED');
   ageHours=(now-new Date(receipt.uploadedAt))/3600000;
   if(!Number.isFinite(ageHours)||ageHours<-.083||ageHours>36)incidents.push('BACKUP_OVERDUE_OR_CLOCK_INVALID');
  }catch{incidents.push('BACKUP_RECEIPT_INVALID')}
 }
 if(results[2].status!=='fulfilled')incidents.push('JOURNAL_UNAVAILABLE');else{try{head=verified(results[2].value.headFrame,journalKeys);custody.advance(head)}catch{incidents.push('JOURNAL_CHECKPOINT_INVALID')}}
 const status={at:now.toISOString(),ok:incidents.length===0,codes:incidents,lastBackupAgeHours:ageHours,sequence:head?.sequence??null,keyVersion};
 // Always persists before alert. Probe errors/raw provider responses are omitted.
 try{mkdirSync(directory,{recursive:true,mode:0o700});durableAppend(join(directory,'incidents.jsonl'),canonical(signed(status,signingKey))+'\n');
 atomicWrite(join(directory,'pulse.json'),canonical(signed(status,signingKey)));}catch{incidents.push('MONITOR_PERSISTENCE_FAILURE');status.ok=false}
 if(incidents.length){if(typeof alarm!=='function'||!['host','on_call_non_email'].includes(alarm.channel))throw new Error('NON_EMAIL_ALARM_UNCONFIGURED');try{await alarm({at:status.at,codes:incidents})}catch{throw new Error('NON_EMAIL_ALARM_FAILED')}}
 return status;
}
export function acknowledgeIncident({directory,operator,signingKey,keyVersion='custody-v1',clock=()=>new Date()}){
 if(!/^[a-zA-Z0-9_-]{1,64}$/.test(operator))throw new Error('INVALID_OPERATOR');
 durableAppend(join(directory,'acknowledgements.jsonl'),canonical(signed({operator,at:clock().toISOString(),keyVersion},signingKey))+'\n');
}
export function assertMonitorPulse(directory,keys,clock=()=>new Date()){
 const path=join(directory,'pulse.json');if(!existsSync(path))throw new Error('WATCHDOG_PULSE_MISSING');const pulse=verified(JSON.parse(readFileSync(path)),keys);
 const elapsed=clock()-new Date(pulse.at);if(!Number.isFinite(elapsed)||elapsed< -5*60000||elapsed>75*60000)throw new Error('WATCHDOG_PULSE_OVERDUE');return pulse;
}

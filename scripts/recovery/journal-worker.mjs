// Test-only local CAS writer. No network/Git operations.
import {readFileSync} from 'node:fs';
import {createPrivateKey,createPublicKey} from 'node:crypto';
import {LocalJournal,Custody} from './journal.mjs';
import {ageTools} from './age-tool.mjs';
try{
 const config=JSON.parse(readFileSync(process.argv[2]));const request=JSON.parse(readFileSync(0));
 const journal=new LocalJournal({directory:config.journal,recipient:config.recipient,age:ageTools(),signingKey:createPrivateKey(readFileSync(config.signer)),keys:{'journal-v1':createPublicKey(config.journalPublic)}});
 const custody=new Custody({directory:config.custody,signingKey:createPrivateKey(readFileSync(config.custodySigner)),keys:{'custody-v1':createPublicKey(config.custodyPublic)}});
 const receipt=journal.append(request.intent,request.expected,custody);process.stdout.write('OK:'+receipt.sequence);
}catch(error){process.stdout.write('ERR:'+(['JOURNAL_CAS_BUSY','JOURNAL_CAS_CONFLICT'].includes(error.message)?error.message:'WORKER_FAILED'));process.exitCode=0}

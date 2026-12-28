import {readFileSync,chmodSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const pins={age:'aaec874ed903da4b02a9d503778ae05ee5005b2acc0f4a4cf10e5d0f17fd4384','age-keygen':'50f849de5f05dc136de3dba623dd2b7e166e7badb9d4e3d83da88f2dbdb2d439'};
export function ageTools(directory='/tmp/ieee-recovery-tools'){
 for(const name of Object.keys(pins))if(createHash('sha256').update(readFileSync(directory+'/'+name)).digest('hex')!==pins[name])throw new Error('AGE_TOOL_PIN_MISMATCH');
 const run=(name,args,input)=>{const r=spawnSync(directory+'/'+name,args,{input,encoding:null,env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},timeout:30000,maxBuffer:64*1024*1024});if(r.error||r.status!==0)throw new Error('AGE_'+name.toUpperCase().replace('-','_')+'_FAILED');return r;};
 return {
  keygen(path){const r=run('age-keygen',['-o',path]);chmodSync(path,0o600);const recipient=r.stderr.toString().match(/age1[a-z0-9]+/);if(!recipient)throw new Error('AGE_RECIPIENT_MISSING');return recipient[0]},
  encrypt(bytes,recipient){if(!/^age1[a-z0-9]+$/.test(recipient))throw new Error('AGE_RECIPIENT_INVALID');return run('age',['-r',recipient],bytes).stdout},
  decrypt(bytes,identityPath){return run('age',['-d','-i',identityPath],bytes).stdout}
 };
}

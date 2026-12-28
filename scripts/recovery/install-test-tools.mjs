// Public, pinned test tooling only. No system installation or repository deps.
import {mkdtempSync,readFileSync,mkdirSync,writeFileSync,chmodSync,renameSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ageTools} from './age-tool.mjs';
if(process.argv.length!==2)throw new Error('No download/connection arguments accepted');
const target='/tmp/ieee-recovery-tools';
try{ageTools(target);chmodSync(target,0o700);console.log('Pinned age v1.2.1 test tooling already verified.');process.exit(0)}catch{}
const temp=mkdtempSync('/tmp/ieee-age-download-'),env={PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'};
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{env,encoding:'utf8',timeout:150000,maxBuffer:1024*1024});if(r.error||r.status!==0)throw new Error('TEST_TOOL_DOWNLOAD_FAILED')};
try{
 run('/usr/bin/curl',['--disable','--fail','--location','--silent','--show-error','--max-time','120','--proto','=https','--tlsv1.2','--output',temp+'/age.tar.gz','https://github.com/FiloSottile/age/releases/download/v1.2.1/age-v1.2.1-linux-amd64.tar.gz']);
 if(createHash('sha256').update(readFileSync(temp+'/age.tar.gz')).digest('hex')!=='7df45a6cc87d4da11cc03a539a7470c15b1041ab2b396af088fe9990f7c79d50')throw new Error('TEST_TOOL_ARCHIVE_HASH_MISMATCH');
 run('/usr/bin/tar',['-xzf',temp+'/age.tar.gz','-C',temp,'age/age','age/age-keygen']);
 mkdirSync(target,{recursive:true,mode:0o700});chmodSync(target,0o700);
 for(const name of ['age','age-keygen']){writeFileSync(target+'/'+name,readFileSync(temp+'/age/'+name),{mode:0o700});chmodSync(target+'/'+name,0o700)}
 ageTools(target);console.log('Pinned age v1.2.1 test tooling verified under /tmp.');
}finally{rmSync(temp,{recursive:true,force:true})}

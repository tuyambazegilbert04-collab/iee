import {verifyCompleteness} from './completeness-checks.mjs';
import { disposableRecoveryDB } from '../recovery/disposable-db.mjs';
import { verifyRecovery } from './recovery-checks.mjs';
import { verify52dRemediation } from './remediation-52d-checks.mjs';
import { verifyOperational } from './operational-checks.mjs';
// Exact CLI 3.5.0, new unlinked temporary project, database-only local Docker.
// No caller connection URL, .env, remote flag or shared-project reset/stop.
import {spawnSync,spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {verifyAttendanceForm} from './attendance-form-checks.mjs';
import {verifySecurity} from './security-checks.mjs';
import {verifyInstitutional} from './institutional-checks.mjs';
import {verifyOwnerConcurrency} from './owner-concurrency.mjs';
if(process.argv.length!==2) throw new Error('No connection arguments accepted');
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const temp=mkdtempSync('/tmp/ieee-52b-supabase-');
const project=`ieee-ur-52b-${randomBytes(4).toString('hex')}`;
const container=`supabase_db_${project}`;
const env={PATH:`${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,LANG:'C',LC_ALL:'C',TZ:'UTC',TMPDIR:temp,DOCKER_HOST:'unix:///var/run/docker.sock'};
let attempted=false,checks=0;
const exec=(cmd,args,input)=>{
 const r=spawnSync(cmd,args,{env,cwd:temp,input,encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024});
 if(r.error||r.status!==0) throw new Error(`${cmd} failed: ${r.error?.message||r.stderr||r.stdout}`);
 return r.stdout;
};
const cli=(...args)=>exec('npx',['--yes','supabase@3.5.0','--workdir',temp,'--yes',...args]);
const docker=(...args)=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...args]);
const sqlArgs=['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'];
const sql=q=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...sqlArgs],`SET timezone='UTC'; ${q}`);
const file=p=>sql(readFileSync(join(root,p),'utf8'));
const pass=label=>{checks++;console.log(`PASS ${label}`);};
try {
 mkdirSync(join(temp,'supabase/migrations'),{recursive:true});
 let config=readFileSync(join(root,'supabase/config.toml'),'utf8')
  .replace(/^project_id = .*/m,`project_id = "${project}"`).replace('55322','56322').replace('55320','56320').replace('55321','56321');
 writeFileSync(join(temp,'supabase/config.toml'),config);
 const names=readdirSync(join(root,'supabase/migrations')).filter(n=>/^20261207000[1-6]00_/.test(n)).sort();
 for(const name of names.slice(0,2)) copyFileSync(join(root,'supabase/migrations',name),join(temp,'supabase/migrations',name));
 if(!/^3\.5\.0\s*$/m.test(cli('--version'))) throw new Error('Supabase CLI must be exactly 3.5.0');
 console.log(`Disposable local project ${project}; CLI 3.5.0; fixed local Docker socket`);
 console.log(cli('config','validate').trim());
 if(docker('ps','-a','--filter',`name=^/${container}$`,'--format','{{.Names}}').trim()) throw new Error('Container name already exists; refusing ownership');
 attempted=true;
 console.log(cli('start','--exclude','gotrue,realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor').trim());
 const ours=docker('ps','--format','{{.Names}}').trim().split('\n').filter(n=>n.endsWith(project));
 if(ours.length!==1||ours[0]!==container) throw new Error('Runtime is not database-only');
 const version=sql('SHOW server_version').trim();
 if(!version.startsWith('17.')) throw new Error('Supabase PostgreSQL 17 required');
 pass(`database-only local Supabase PostgreSQL ${version}`);
 console.log(cli('db','reset','--no-seed').trim());
 file('supabase/tests/assert-foundation.sql');
 pass('portable foundation assertions with Supabase migration-owner membership');
 // Same rollback/retry and constraints on the real Supabase DB transport.
 await verifyInstitutional({root,sql,file,pass});
 await verifyOwnerConcurrency({sql,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...sqlArgs],{env,stdio:['pipe','pipe','pipe']}),pass});
 await verifyAttendanceForm({root,sql,file,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...sqlArgs],{env,stdio:['pipe','pipe','pipe']}),pass});
 // Fresh replay through the actual CLI (not the manual fault-injection runner).
 for(const name of names.slice(2)) copyFileSync(join(root,'supabase/migrations',name),join(temp,'supabase/migrations',name));
 console.log(cli('db','reset','--no-seed').trim());
 const actual=sql('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version').trim().split('\n');
 if(JSON.stringify(actual)!==JSON.stringify(names.map(n=>n.split('_')[0]))) throw new Error('CLI migration history mismatch');
 pass(`all ${names.length} migrations applied by Supabase CLI 3.5.0 with exact history`);
 file('supabase/tests/institutional-fixture.sql');
 file('supabase/tests/assert-institutional.sql');
 file('supabase/tests/assert-institutional-access.sql');
 file('supabase/tests/assert-attendance-form.sql');
 pass('CLI-created institutional schema passes fixtures, governance and 460 API denial attempts');
 console.log(`Supabase Phase 5.2B: ${checks} checks passed; no hosted services exercised.`);
 // The database-only image has a deliberately minimal managed auth.users. Do
 // not ALTER it or impersonate its owner. Clone our synthetic application fixture
 // (with ACLs/RLS intact) to a separate test DB with an owned Auth identity adapter.
 const unitDb='security_'+randomBytes(4).toString('hex');
 sql(`CREATE DATABASE ${unitDb}`);
 const unitArgs=[...sqlArgs.slice(0,-1),unitDb];
 const unitSql=q=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...unitArgs],`SET timezone='UTC'; ${q}`);
 const identities=sql("SELECT format('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES(%L::uuid,%L,now());',id,email) FROM auth.users");
 unitSql('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);'+identities+'DROP SCHEMA public CASCADE;');
 let dump=exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec',container,'pg_dump','-U','postgres','-d','postgres','--schema=public','--schema=extensions','--schema=legacy_archive','--no-owner']);
 // Keep every existing object grant/policy. Omit only future-object defaults
 // belonging to unrelated managed creators: postgres cannot alter those roles'
 // defaults and this test DB creates application objects solely as postgres.
 dump=dump.split('\n').filter(line=>!/^ALTER DEFAULT PRIVILEGES FOR ROLE (?!postgres\b)/.test(line)).join('\n');
 unitSql(dump);
 // Schema-filtered pg_dump excludes extension members. Reinstall the same
 // approved trusted extensions in this new test DB, never in managed Auth.
 unitSql('CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions; CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA extensions;');

 const protection=`SELECT jsonb_object_agg(c.relname,jsonb_build_array(c.relrowsecurity,c.relforcerowsecurity,
  has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
  has_table_privilege('service_role',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')))
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','legacy_archive') AND c.relkind='r'`;
 if(sql(protection).trim()!==unitSql(protection).trim())throw new Error('Synthetic clone changed source ACL/RLS protections');

 const unitFile=p=>unitSql(readFileSync(join(root,p),'utf8'));
 unitFile('supabase/tests/native-auth-shim.sql');
 const localStatus=JSON.parse(cli('status','--output','json'));
 const localDb=new URL(localStatus.DB_URL||localStatus.db_url);
 if(localDb.hostname!=='127.0.0.1'||localDb.port!=='56322')throw new Error('Non-local test database status');
 // Local CLI roles share its generated DB password. Pass it privately through
 // docker's inherited -e NAME mechanism; never put credentials in argv or logs.
 const sqlAsAuthenticator=q=>{
  const r=spawnSync('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec','-i','-e','PGPASSWORD',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-U','authenticator','-d',unitDb],
   {env:{...env,PGPASSWORD:decodeURIComponent(localDb.password)},input:q,encoding:'utf8',timeout:10000,maxBuffer:1024*1024});
  if(r.error||r.status!==0)throw new Error('Restricted local SQL probe: '+(r.error?.message||r.stderr));
  return r.stdout;
 };
 await verifySecurity({root,sql:unitSql,sqlAsAuthenticator,file:unitFile,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...unitArgs],{env,stdio:['pipe','pipe','pipe']}),pass});

 await verifyOperational({root,sql:unitSql,file:unitFile,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...unitArgs],{env,stdio:['pipe','pipe','pipe']}),pass});
 await verify52dRemediation({root,sql:unitSql,file:unitFile,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...unitArgs],{env,stdio:['pipe','pipe','pipe']}),pass});
 const rawDocker=(args,input)=>{const result=spawnSync('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...args],{env,input,encoding:null,timeout:60000,maxBuffer:16*1024*1024});if(result.error||result.status!==0){throw new Error('LOCAL_RECOVERY_DB_TOOL_FAILED')}return result.stdout};
 await verifyRecovery({root,sql:unitSql,file:unitFile,pass,transport:disposableRecoveryDB({sqlAdmin:sql,
  sqlTarget:(db,q)=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],`SET timezone='UTC'; ${q}`),
  dump:()=>rawDocker(['exec',container,'pg_dump','-U','postgres','-Fc','-d',unitDb]),
  restore:(db,bytes)=>{const target=q=>exec('/usr/bin/docker',['-H','unix:///var/run/docker.sock','exec','-i',container,'psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d',db],q);target('GRANT USAGE,CREATE ON SCHEMA public TO projection_owner');try{return rawDocker(['exec','-i',container,'pg_restore','-U','postgres','--exit-on-error','--single-transaction','-d',db],bytes)}finally{target('REVOKE CREATE ON SCHEMA public FROM projection_owner')}}
 })});
 await verifyCompleteness({root,sql:unitSql,file:unitFile,spawnSQL:()=>spawn('/usr/bin/docker',['-H','unix:///var/run/docker.sock',...unitArgs],{env,stdio:['pipe','pipe','pipe']}),pass});
 sql(`DROP DATABASE ${unitDb}`);
 console.log(`Supabase SQL security: ${checks} aggregate groups passed (synthetic claims only).`);
} finally {
 if(attempted) console.log(cli('stop','--no-backup').trim());
 rmSync(temp,{recursive:true,force:true});
}

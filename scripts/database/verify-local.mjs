import {verifyCompleteness} from './completeness-checks.mjs';
import { disposableRecoveryDB } from '../recovery/disposable-db.mjs';
import { verifyRecovery } from './recovery-checks.mjs';
import { verify52dRemediation } from './remediation-52d-checks.mjs';
import { verifyOperational } from './operational-checks.mjs';
// No connection argument, environment URL, .env loading, remote service or shared
// database. Creates/owns a private /tmp cluster with TCP listening disabled.
import { spawnSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { verifyOwnerConcurrency } from './owner-concurrency.mjs';
import { verifyAttendanceForm } from './attendance-form-checks.mjs';
import { verifySecurity } from './security-checks.mjs';
import { verifyInstitutional } from './institutional-checks.mjs';

if (process.argv.length !== 2) throw new Error('No connection arguments accepted');
const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const bin = process.env.PHASE5_PG_BIN || '/usr/lib/postgresql/16/bin';
const temp = mkdtempSync('/tmp/ieee-phase52a-');
const data = join(temp, 'data');
const socket = join(temp, 'socket');
mkdirSync(socket, { mode: 0o700 });
// Construct a fixed allowlist, never spread process.env. Absolute binary paths
// and a private /tmp base also prevent PATH/TMPDIR/PGSERVICE redirection.
const env = Object.freeze({
  PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', TZ: 'UTC', TMPDIR: temp,
  PGHOST: socket, PGPORT: '55432', PGUSER: 'postgres', PGDATABASE: 'postgres',
  PGCONNECT_TIMEOUT: '5', PGTZ: 'UTC', PSQLRC: '/dev/null'
});
let started = false;
let checks = 0;
const run = (name, args, options = {}) => {
  const result = spawnSync(join(bin, name), args, { env, encoding: 'utf8', timeout: 60000, maxBuffer: 4 * 1024 * 1024, ...options });
  if (result.error || result.status !== 0) throw new Error(`${name} failed: ${result.error?.message || result.stderr || result.stdout}`);
  return result.stdout;
};
const sql = (db, input) => run('psql', ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-d', db], { input });
const file = (db, path) => run('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', join(root, path)]);
const pass = (label) => { checks++; console.log(`PASS ${label}`); };
const expectFail = (db, input, label, expected) => {
  try { sql(db, input); } catch (error) {
    if (!error.message.includes(expected)) throw error;
    pass(label); return;
  }
  throw new Error(`Expected failure: ${label}`);
};
const migrations = readdirSync(join(root, 'supabase/migrations')).filter(n => /^20261207000[12]00_/.test(n)).sort();
if (!migrations.length || migrations.some(n => !/^\d{14}_[a-z0-9_]+\.sql$/.test(n))) throw new Error('Invalid migration convention');
const literal = s => `'${s.replaceAll("'", "''")}'`;
const migrate = db => {
  sql(db, `CREATE SCHEMA IF NOT EXISTS phase52a_harness;
    CREATE TABLE IF NOT EXISTS phase52a_harness.applied(version text PRIMARY KEY, sha256 text NOT NULL);`);
  for (const name of migrations) {
    const body = readFileSync(join(root, 'supabase/migrations', name), 'utf8');
    const hash = createHash('sha256').update(body).digest('hex');
    const applied = sql(db, `SELECT sha256 FROM phase52a_harness.applied WHERE version=${literal(name)}`).trim();
    if (applied) { if (applied !== hash) throw new Error('Applied migration checksum changed'); continue; }
    sql(db, `BEGIN; ${body}\n INSERT INTO phase52a_harness.applied VALUES (${literal(name)},${literal(hash)}); COMMIT;`);
  }
};
try {
  console.log(`Disposable Unix-socket-only cluster: ${temp}`);
  const version = run('postgres', ['--version']).trim();
  console.log(version);
  const childEnvironment = spawnSync('/usr/bin/env', [], { env, encoding: 'utf8', timeout: 5000 });
  if (childEnvironment.error || childEnvironment.status !== 0) throw new Error('Environment probe failed');
  const observed = Object.fromEntries(childEnvironment.stdout.trim().split('\n').map(line => {
    const at = line.indexOf('='); return [line.slice(0,at),line.slice(at+1)];
  }));
  if (Object.keys(observed).length !== Object.keys(env).length ||
    Object.entries(env).some(([key,value]) => observed[key] !== value)) throw new Error('Child environment allowlist violated');
  pass('spawned child receives only fixed environment allowlist and private socket settings');
  if (!/PostgreSQL\) 16\./.test(version)) throw new Error('PostgreSQL 16 is required for this foundation fixture');
  run('initdb', ['-D', data, '-U', 'postgres', '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8']);
  run('pg_ctl', ['-D', data, '-l', join(temp, 'postgres.log'), '-o', `-k ${socket} -p 55432 -c listen_addresses='' -c unix_socket_permissions=0700`, '-w', 'start']);
  started = true;
  sql('postgres', `CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;`);
  for (const db of ['empty', 'populated', 'rollback', 'collision', 'contention', 'view_collision', 'foundation_failure']) sql('postgres', `CREATE DATABASE ${db}`);
  migrate('empty');
  file('empty', 'supabase/tests/assert-foundation.sql');
  if (sql('empty', 'SELECT count(*) FROM legacy_archive.id_mappings').trim() !== '0') throw new Error('Empty DB seeded');
  pass('empty database migration, closed defaults and no institutional seed');
  migrate('empty'); pass('checksum-tracked migration rerun');
  const firstName = migrations[0];
  const firstHash = sql('empty', `SELECT sha256 FROM phase52a_harness.applied WHERE version=${literal(firstName)}`).trim();
  sql('empty', `UPDATE phase52a_harness.applied SET sha256='tampered' WHERE version=${literal(firstName)}`);
  let driftRejected = false;
  try { migrate('empty'); } catch (error) { if (!error.message.includes('checksum changed')) throw error; driftRejected = true; }
  if (!driftRejected) throw new Error('Migration drift accepted');
  sql('empty', `UPDATE phase52a_harness.applied SET sha256=${literal(firstHash)} WHERE version=${literal(firstName)}`);
  pass('applied migration checksum drift rejected');
  // Roles are cluster-wide; the real foundation role now exists. Separate test
  // databases exercise a fresh foundation by dropping only our unreferenced role
  // after dropping its database. No shared cluster is ever targeted.
  sql('postgres', 'DROP DATABASE empty; DROP ROLE projection_owner;');
  file('populated', 'supabase/tests/legacy-fixture.sql');
  file('populated', 'supabase/tests/inventory.sql');
  migrate('populated');
  file('populated', 'supabase/tests/assert-foundation.sql');
  sql('populated', `DO $$ BEGIN
    IF (SELECT event_id FROM public.synthetic_event_links WHERE id=1)<>42 THEN RAISE EXCEPTION 'FK data lost'; END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.synthetic_event_links'::regclass
      AND confrelid='legacy_archive.events_v0_table'::regclass) THEN RAISE EXCEPTION 'FK target lost'; END IF;
    IF (SELECT last_value FROM legacy_archive.events_id_seq)<>9007199254740993 THEN RAISE EXCEPTION 'Sequence changed'; END IF;
    IF NOT EXISTS(SELECT 1 FROM legacy_archive.events_raw WHERE legacy_id=9007199254740993
      AND payload->'synthetic_extra'='{"synthetic":true}'::jsonb) THEN RAISE EXCEPTION 'Bigint/extra column lost'; END IF;
    END $$; CREATE TABLE public.events(id uuid PRIMARY KEY);`);
  file('populated', 'supabase/tests/inventory.sql');
  file('populated', 'supabase/tests/assert-archive-permissions.sql');
  pass('308 archive table/write/sequence denials and direct/inherited ACL checks');
  pass('all nine legacy rows, bigint IDs, JSON/digests, extra columns, sequence and dependent FK preserved; UUID collision cleared');
  expectFail('populated', 'SET ROLE anon; SELECT * FROM legacy_archive.events_raw;', 'anon archive reads denied', 'permission denied');
  expectFail('populated', 'SET ROLE authenticated; SELECT email FROM legacy_archive.contact_messages_v0_table;', 'authenticated legacy PII denied', 'permission denied');
  expectFail('populated', 'SET ROLE service_role; SELECT * FROM legacy_archive.events_v0_table;', 'BYPASSRLS without archive grants denied', 'permission denied');
  for (const role of ['anon','authenticated','service_role']) {
    expectFail('populated', `SET SESSION AUTHORIZATION ${role}; SET ROLE projection_owner;`,
      `${role} cannot assume projection owner`, 'permission denied');
  }
  const preservation = readFileSync(join(root, 'supabase/migrations', migrations[0]), 'utf8');
  file('rollback', 'supabase/tests/legacy-fixture.sql');
  expectFail('rollback', `BEGIN; ${preservation}\n DO $$ BEGIN RAISE EXCEPTION 'INJECTED_FAILURE'; END $$; COMMIT;`, 'injected failure rolls back entire quarantine', 'INJECTED_FAILURE');
  if (sql('rollback', "SELECT count(*) FROM public.events").trim() !== '3' || sql('rollback', "SELECT to_regnamespace('legacy_archive') IS NULL").trim() !== 't') throw new Error('Rollback lost original state');
  sql('postgres', 'DROP DATABASE populated; DROP ROLE projection_owner;');
  file('foundation_failure', 'supabase/tests/legacy-fixture.sql');
  const foundation = readFileSync(join(root, 'supabase/migrations', migrations[1]), 'utf8');
  sql('foundation_failure', `BEGIN; ${preservation} COMMIT;`);
  expectFail('foundation_failure', `BEGIN; ${foundation}
    DO $$ BEGIN RAISE EXCEPTION 'INJECTED_FOUNDATION_FAILURE'; END $$; COMMIT;`,
    'migration 2 post-statements failure rolls back','INJECTED_FOUNDATION_FAILURE');
  sql('foundation_failure', `DO $$ BEGIN
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='projection_owner')
      OR EXISTS(SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
        WHERE n.nspname='public' AND t.typtype='e')
      OR EXISTS(SELECT 1 FROM pg_extension WHERE extname='citext') THEN
      RAISE EXCEPTION 'Migration 2 left partial objects'; END IF;
    IF NOT has_schema_privilege('anon','public','CREATE') THEN
      RAISE EXCEPTION 'Migration 2 privilege change survived rollback'; END IF;
    END $$;`);
  // Full payload/digest and forced-RLS assertions still apply to migration 1.
  sql('foundation_failure', `DO $$ DECLARE t text; n bigint; bad bigint; BEGIN
    FOREACH t IN ARRAY ARRAY['contact_messages','events','updates'] LOOP
      EXECUTE format('SELECT count(*) FROM legacy_archive.%I',t||'_raw') INTO n;
      EXECUTE format('SELECT count(*) FROM legacy_archive.%I s FULL JOIN legacy_archive.%I r ON s.id=r.legacy_id
        WHERE s.id IS NULL OR r.legacy_id IS NULL OR to_jsonb(s) IS DISTINCT FROM r.payload
        OR r.payload_sha256 IS DISTINCT FROM encode(extensions.digest(convert_to(r.payload::text,''UTF8''),''sha256''),''hex'')',
        t||'_v0_table',t||'_raw') INTO bad;
      IF n<>3 OR bad<>0 OR to_regclass('public.'||t) IS NOT NULL THEN RAISE EXCEPTION 'Committed quarantine changed'; END IF;
    END LOOP;
    IF (SELECT count(*) FROM legacy_archive.id_mappings)<>9 THEN RAISE EXCEPTION 'Committed mappings changed'; END IF;
    END $$;`);
  pass('migration 2 rollback preserves committed migration 1 payloads, digests and identifiers');
  sql('foundation_failure', `BEGIN; ${foundation} COMMIT;`);
  file('foundation_failure','supabase/tests/assert-foundation.sql');
  file('foundation_failure','supabase/tests/assert-archive-permissions.sql');
  pass('migration 2 retry completes foundation and archive permission matrix');
  sql('postgres', 'DROP DATABASE foundation_failure; DROP ROLE projection_owner;');
  migrate('rollback'); file('rollback', 'supabase/tests/assert-foundation.sql'); pass('retry after failed transaction succeeds without duplicate snapshots');
  // Hold a real source lock in a second connection, then prove bounded failure
  // leaves every source and privilege intact. Worker belongs to this cluster.
  file('contention', 'supabase/tests/legacy-fixture.sql');
  const blocker = spawn(join(bin, 'psql'), ['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','contention'], {
    env: { ...env, PGAPPNAME: 'phase52a-owned-blocker' }, stdio: ['pipe','pipe','pipe']
  });
  try {
    const ready = new Promise((resolveReady, rejectReady) => {
      const timer = setTimeout(() => rejectReady(new Error('Lock worker startup timeout')),5000);
      blocker.on('error', e => { clearTimeout(timer); rejectReady(e); });
      blocker.on('exit', code => { clearTimeout(timer); rejectReady(new Error(`Lock worker exited ${code}`)); });
      blocker.stdout.on('data', data => { if (data.toString().includes('LOCK_READY')) { clearTimeout(timer); resolveReady(); } });
    });
    blocker.stdin.end("BEGIN; LOCK public.events IN ACCESS EXCLUSIVE MODE; SELECT 'LOCK_READY'; SELECT pg_sleep(30); ROLLBACK;");
    await ready;
    expectFail('contention', `BEGIN; ${preservation.replace("lock_timeout = '5s'", "lock_timeout = '250ms'")} COMMIT;`,
      'concurrent legacy write lock causes bounded atomic failure','lock timeout');
    if (sql('contention', "SELECT to_regnamespace('legacy_archive') IS NULL").trim() !== 't') throw new Error('Lock failure left partial archive');
  } finally {
    sql('contention', "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name='phase52a-owned-blocker' AND datname='contention'");
    blocker.stdin.destroy();
  }
  if (sql('contention','SELECT count(*) FROM public.events').trim() !== '3') throw new Error('Lock timeout lost rows');
  file('view_collision', 'supabase/tests/legacy-fixture.sql');
  sql('view_collision', 'CREATE VIEW public.synthetic_legacy_view AS SELECT * FROM public.events;');
  expectFail('view_collision', `BEGIN; ${preservation} COMMIT;`, 'dependent view fails closed for explicit reconciliation', 'Dependent legacy view');
  if (sql('view_collision', 'SELECT count(*) FROM public.events').trim() !== '3') throw new Error('View rejection lost rows');
  sql('collision', 'CREATE TABLE public.events(id uuid PRIMARY KEY);');
  expectFail('collision', `BEGIN; ${preservation} COMMIT;`, 'unexpected UUID source fails closed', 'Unexpected legacy shape');
  if (sql('collision', "SELECT to_regnamespace('legacy_archive') IS NULL").trim() !== 't') throw new Error('Collision left partial archive');
  // Logical backup round trip on synthetic data only. No unencrypted real PII.
  run('pg_dump', ['-Fc', '-d', 'rollback', '-f', join(temp, 'synthetic.dump')]);
  sql('postgres', 'CREATE DATABASE restored');
  run('pg_restore', ['--exit-on-error', '-d', 'restored', join(temp, 'synthetic.dump')]);
  file('restored', 'supabase/tests/assert-foundation.sql'); pass('synthetic dump/restore round trip preserves archive and permissions');
  console.log(`Phase 5.2A: ${checks} checks passed. Native PostgreSQL only; hosted Supabase/Auth/provider gates NOT exercised.`);
  // New milestone in a fresh database; the original 21 checks above remain intact.
  for (const command of ['DROP DATABASE rollback','DROP DATABASE restored','DROP ROLE projection_owner','CREATE DATABASE institutional']) sql('postgres',command);
  sql('institutional','CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);');
  file('institutional','supabase/tests/legacy-fixture.sql');
  migrate('institutional');
  file('institutional','supabase/tests/assert-foundation.sql');
  sql('institutional','CREATE ROLE synthetic_role_hop NOLOGIN NOINHERIT; GRANT projection_owner TO synthetic_role_hop; GRANT synthetic_role_hop TO anon;');
  let indirectDenied=false;
  try { file('institutional','supabase/tests/assert-foundation.sql'); }
  catch(e) { if(!e.message.includes('directly/indirectly assumable')) throw e; indirectDenied=true; }
  sql('institutional','REVOKE synthetic_role_hop FROM anon; DROP ROLE synthetic_role_hop;');
  if(!indirectDenied) throw new Error('Indirect projection membership escaped assertion');
  file('institutional','supabase/tests/assert-foundation.sql');
  pass('portable foundation assertion rejects indirect role membership despite NOINHERIT');

  await verifyInstitutional({root,sql: q => sql('institutional',q),file: p => file('institutional',p),pass});
  await verifyOwnerConcurrency({sql:q=>sql('institutional',q),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  await verifyAttendanceForm({root,sql:q=>sql('institutional',q),file:p=>file('institutional',p),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  console.log(`Native Phase 5.2A+B: ${checks} aggregate checks passed; hosted services not exercised.`);
  file('institutional','supabase/tests/native-auth-shim.sql');
  await verifySecurity({root,sql:q=>sql('institutional',q),sqlAsAuthenticator:q=>run('psql',['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','authenticator','-d','institutional'],{input:q}),file:p=>file('institutional',p),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  console.log(`Native security: ${checks} aggregate groups passed (synthetic claims only).`);
  await verifyOperational({root,sql:q=>sql('institutional',q),file:p=>file('institutional',p),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  console.log(`Native operational integrity: ${checks} aggregate groups passed.`);
  await verify52dRemediation({root,sql:q=>sql('institutional',q),file:p=>file('institutional',p),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  console.log(`Native targeted remediation: ${checks} aggregate groups passed.`);
  await verifyRecovery({root,sql:q=>sql('institutional',q),file:p=>file('institutional',p),pass,transport:disposableRecoveryDB({
   sqlAdmin:q=>sql('postgres',q),sqlTarget:(db,q)=>sql(db,q),dump:()=>run('pg_dump',['-Fc','-d','institutional'],{encoding:null}),
   restore:(db,bytes)=>run('pg_restore',['--exit-on-error','--single-transaction','-d',db],{input:bytes,encoding:null})
  })});
  console.log(`Native recovery: ${checks} aggregate groups passed.`);
  // Legacy FK probe is harness data, not a 46th application table. Preserve it
  // and its FK in the existing private harness schema after all 99 regressions.
  sql('institutional','ALTER TABLE public.synthetic_event_links SET SCHEMA phase52a_harness');
  await verifyCompleteness({root,sql:q=>sql('institutional',q),file:p=>file('institutional',p),spawnSQL:()=>spawn(join(bin,'psql'),['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-d','institutional'],{env,stdio:['pipe','pipe','pipe']}),pass});
  console.log(`Native final completeness: ${checks} aggregate groups passed.`);

} finally {
  if (started || existsSync(join(data, 'postmaster.pid'))) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  rmSync(temp, { recursive: true, force: true });
}

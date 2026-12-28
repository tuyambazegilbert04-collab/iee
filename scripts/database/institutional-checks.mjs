// Shared native/Supabase SQL checks. Transports are supplied by local-only runners.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
export async function verifyInstitutional({ root, sql, file, pass }) {
  const migrations = readdirSync(join(root,'supabase/migrations')).filter(n => /^20261207000[345]00_/.test(n)).sort();
  if (migrations.length !== 3) throw new Error('Expected three Phase 5.2B migrations');
  const catalog = `SELECT md5(coalesce(string_agg(x,E'\n' ORDER BY x),'')) FROM (
    SELECT 'c:'||c.relname||':'||c.relkind::text||':'||coalesce(c.relacl::text,'') x FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
    UNION ALL SELECT 'p:'||p.proname||':'||pg_get_function_identity_arguments(p.oid)||':'||coalesce(p.proacl::text,'')||':'||p.prosrc FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
    UNION ALL SELECT 'k:'||c.conname||':'||pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public'
    UNION ALL SELECT 't:'||t.typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public') q`;
  for (const name of migrations) {
    const body = readFileSync(join(root,'supabase/migrations',name),'utf8');
    const before = sql(catalog).trim();
    const archive = `SELECT md5(coalesce(string_agg(payload::text||payload_sha256,E'\\n' ORDER BY source,legacy_id),'')) FROM (
      SELECT 'contact' source,legacy_id,payload,payload_sha256 FROM legacy_archive.contact_messages_raw
      UNION ALL SELECT 'events',legacy_id,payload,payload_sha256 FROM legacy_archive.events_raw
      UNION ALL SELECT 'updates',legacy_id,payload,payload_sha256 FROM legacy_archive.updates_raw) raw`;
    const archivedBefore = sql(archive).trim();
    let failed = false;
    try { sql(`BEGIN; ${body}\n DO $$ BEGIN RAISE EXCEPTION 'INJECTED_52B'; END $$; COMMIT;`); }
    catch (error) { if (!error.message.includes('INJECTED_52B')) throw error; failed = true; }
    if (!failed || sql(catalog).trim() !== before) throw new Error(`Rollback failed: ${name}`);
    pass(`T-MIG-01: ${name} post-statements failure is atomic`);
    sql(`BEGIN; ${body} COMMIT;`);
    if(sql(archive).trim()!==archivedBefore) throw new Error('Legacy archive changed during institutional expansion');
    pass(`T-MIG-01: ${name} retry succeeds; archive fingerprint preserved`);
  }
  file('supabase/tests/institutional-fixture.sql');
  file('supabase/tests/assert-institutional.sql');
  pass('T-REL-01 / T-GOV-01..02: institutional fixtures, constraints, immutable versions and governance');
  file('supabase/tests/assert-institutional-access.sql');
  pass('T-RLS-01..02: new tables/functions remain closed to API and inherited identities');
}

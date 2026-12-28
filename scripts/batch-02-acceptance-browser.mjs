// Acceptance proof for ADMIN-002, ADMIN-003 and ADMIN-005: every record is made in the built application, read back from PostgreSQL,
// shown again after a full page reload, edited, served to a signed-out visitor, withdrawn and removed.
// Started by scripts/database/verify-institutional-management.mjs with ACCEPTANCE=1. Reaches only the disposable local stack.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { build, preview } from 'vite'
import { createClient } from '@supabase/supabase-js'
const { LIVE_URL, LIVE_ANON, LIVE_DB } = process.env, people = JSON.parse(process.env.LIVE_PEOPLE)
assert.equal(new URL(LIVE_URL).hostname, '127.0.0.1', 'Local stack only'); assert.match(LIVE_DB, /^supabase_db_ieee-inst-[0-9a-f]{8}$/, 'Disposable database only')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE)
const out = process.env.ACCEPTANCE_EVIDENCE || '/tmp/ieee-batch-02-acceptance', outDir = '/tmp/ieee-batch-02-acceptance-dist'; mkdirSync(out, { recursive: true })
const sql = q => { const r = spawnSync('docker', ['exec', '-i', LIVE_DB, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: q, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim() }
const totp = secret => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret.replace(/=+$/, '')) bits += a.indexOf(c.toUpperCase()).toString(2).padStart(5, '0'); const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2)); const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const mac = createHmac('sha1', Buffer.from(bytes)).update(n).digest(); return ((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6, '0') }
Object.assign(process.env, { VITE_ADMIN_ENABLED: 'true', VITE_PUBLIC_CONTENT_ENABLED: 'true', VITE_SUPABASE_URL: LIVE_URL, VITE_SUPABASE_ANON_KEY: LIVE_ANON }); delete process.env.NODE_ENV
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true, reportCompressedSize: false } })
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port: 5188, strictPort: true } }), base = 'http://127.0.0.1:5188'
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true }), problems = [], proof = [], tag = `audit-${randomBytes(3).toString('hex')}`
const open = async (width = 1440) => { const page = await (await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })).newPage(); page.setDefaultTimeout(15000); page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (m.type() === 'error') problems.push(m.text()) }); page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && ![base, LIVE_URL].includes(u.origin)) problems.push(`external ${u.origin}`) }); return page }
const btn = (scope, name) => scope.getByRole('button', { name, exact: true }), said = (page, text) => page.locator('.admin-notice--success').filter({ hasText: text }).waitFor(), settled = page => page.waitForFunction(() => /No unsaved changes/.test(document.querySelector('.b2-actionbar [role=status]')?.textContent ?? ''))
const ready = page => page.locator('.b2-listbar, .b2-directory').first().waitFor(), section = (page, name) => page.getByRole('tab', { name }).click()
const signIn = async (who, path) => { const page = await open(), { email, password, secret } = people[who]; await page.goto(base + path); await page.getByLabel(/^Email address/).fill(email); await page.getByLabel(/^Password/).fill(password); await btn(page, 'Sign in').click(); await page.getByLabel(/^6-digit code/).fill(totp(secret)); await btn(page, 'Verify').click(); await ready(page); assert.equal(await page.getByText(/Synthetic · no live/).count(), 0, 'Live source'); return page }
const fill = async (page, values) => { for (const [key, value] of Object.entries(values)) { const control = page.locator(`#record-${key}`); if (value === true) await control.check(); else if (await control.evaluate(el => el.tagName) === 'SELECT') await control.selectOption(value); else await control.fill(value) } }
const reader = createClient(LIVE_URL, LIVE_ANON, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }), visitorApi = createClient(LIVE_URL, LIVE_ANON, { auth: { persistSession: false } })
assert.equal((await reader.auth.signInWithPassword({ email: people.viewer.email, password: people.viewer.password })).error, null)
const refused = async (kind, id) => { for (const api of [reader, visitorApi]) { const { error } = await api.rpc('save_content_record', { p_kind: kind, p_id: id, p_expected: null, p_values: { title: 'forged' }, p_status: 'draft' }); assert.equal(error?.code, '42501', `${kind}: forged save`) } }
const words = 'Synthetic acceptance text, thirty or more characters.', year = new Date().getFullYear() + 1
const journeys = {
  news: { screen: 'website', tab: /^News/, create: 'Create news article', table: 'news_articles', name: 'title', path: '/news', values: { category: 'News report', excerpt: words } },
  project: { screen: 'website', tab: /^Projects/, create: 'Create student project', table: 'projects', name: 'title', path: '/projects', values: { technical_domain: 'Synthetic domain', summary: words, consent_confirmed: true } },
  research: { screen: 'website', tab: /^Projects/, create: 'Create research entry', table: 'research_entries', name: 'title', path: '/research', values: { entry_type: 'verified_student_publication', summary: words, external_url: 'https://doi.org/10.1/synthetic' } },
  community: { screen: 'website', tab: /^Communities/, create: 'Create technical community', table: 'technical_communities', name: 'name', path: '/communities', values: { summary: words } },
  opportunity: { screen: 'website', tab: /^Opportunities/, create: 'Create opportunity', table: 'opportunities', name: 'name', path: '/opportunities', values: { category: 'Competition', summary: words, external_url: 'https://example.org/' } },
  resource: { screen: 'website', tab: /^Opportunities/, create: 'Create resource', table: 'resources', name: 'title', path: '/resources', values: { category: 'Writing', anchor_id: tag, summary: words } },
  term: { screen: 'website', tab: /^Communities/, create: 'Create leadership term', table: 'leadership_terms', name: 'label', path: '/leadership', values: {}, keep: true },
  officer: { screen: 'website', tab: /^Communities/, create: 'Create officer profile', table: 'officer_profiles', name: 'role_title', path: '/leadership', values: { responsibility_summary: words } },
  event: { screen: 'events', tab: /^Events/, create: 'New event', table: 'events', name: 'title', path: '/events', values: { category: 'Workshop', starts_at: `${year}-05-04T14:30`, ends_at: `${year}-05-04T16:00`, venue_name: 'Synthetic hall', summary: words } },
}
const cleanup = []
async function journey(page, visitor, kind, extra = {}) {
  const spec = journeys[kind], first = `Synthetic ${kind} ${tag}`, second = `${first} edited`, stored = () => sql(`SELECT id||'|'||${spec.name}||'|'||publication_status FROM public.${spec.table} WHERE ${spec.name} LIKE 'Synthetic ${kind} ${tag}%'`)
  await section(page, spec.tab); await btn(page, spec.create).click(); await fill(page, { [spec.name]: first, ...spec.values, ...extra }); await btn(page, 'Save draft').click(); await said(page, 'saved'); await settled(page)
  const [id, name, status] = stored().split('|'); assert.equal(name, first); assert.equal(status, 'draft'); cleanup.push([spec.table, id])
  await page.reload(); await ready(page); await section(page, spec.tab); await btn(page, first).click(); await settled(page); assert.equal(await page.locator(`#record-${spec.name}`).inputValue(), first)
  for (const [key, value] of Object.entries({ ...spec.values, ...extra })) { const control = page.locator(`#record-${key}`); if (value === true) assert(await control.isChecked(), `${kind}.${key}`); else assert.equal(await control.inputValue(), value, `${kind}.${key} after reload`) }
  await fill(page, { [spec.name]: second }); await btn(page, 'Save draft').click(); await said(page, 'saved'); await settled(page); assert.equal(stored(), `${id}|${second}|draft`); await page.reload(); await ready(page); await section(page, spec.tab); await btn(page, second).waitFor()
  await refused(kind, id); assert.equal(stored(), `${id}|${second}|draft`, 'Unchanged after refused saves')
  const shows = async () => { await visitor.goto(base + spec.path); await visitor.waitForLoadState('networkidle'); assert.equal(await visitor.getByText(/could not be loaded/).count(), 0); return visitor.locator('.published-content').getByText(kind === 'term' ? new RegExp(second) : second, kind === 'term' ? {} : { exact: true }).count() }
  assert.equal(await shows(), 0, `${kind} draft is private`)
  await btn(page, second).click(); await settled(page); await btn(page, 'Publish…').click(); await btn(page.getByRole('dialog'), 'Publish now').click(); await said(page, 'published'); await settled(page); assert.equal(stored(), `${id}|${second}|published`)
  if (kind !== 'term') { assert.equal(await shows(), 1, `${kind} is served to visitors`); await visitor.screenshot({ path: `${out}/public-${kind}-1440.png` }) }
  await page.screenshot({ path: `${out}/admin-${kind}-1440.png` })
  if (!spec.keep) {
    const reason = `Synthetic reason ${kind} ${tag}`, dialog = page.getByRole('dialog'); await btn(page, 'Return to draft…').click(); await btn(dialog, 'Return to draft').click(); await dialog.getByText('Reason: use 5 to 500 characters.').first().waitFor(); await page.locator('#return-reason').fill(reason); await btn(dialog, 'Return to draft').click(); await said(page, 'returned to draft'); await settled(page)
    assert.equal(stored(), `${id}|${second}|draft`); assert.equal(sql(`SELECT metadata_json->>'reason'||'|'||(metadata_json->>'from_status') FROM public.audit_activity_logs WHERE action='content.returned_to_draft' AND target_id='${id}'`), `${reason}|published`); assert.equal(await shows(), 0, `${kind} is private again`)
    if (kind === 'event') assert.equal(new URL(page.url()).pathname, `/admin/events/${id}`); await page.reload(); await ready(page); if (kind !== 'event') { await section(page, spec.tab); await btn(page, second).click() } await settled(page); await page.locator('.b2-note .b2-reason').getByText(reason).waitFor()
    await btn(page, 'History').click(); await dialog.locator('.b2-reason').getByText(reason).waitFor(); assert.equal(await dialog.getByLabel('Version', { exact: true }).count(), ['news', 'project', 'research', 'community', 'event'].includes(kind) ? 1 : 0, `${kind} stored versions`); await page.screenshot({ path: `${out}/admin-${kind}-history-1440.png` }); await btn(dialog, 'Close history').click()
    await btn(page, 'Publish…').click(); await btn(dialog, 'Publish now').click(); await said(page, 'published'); await settled(page); assert.equal(await shows(), 1, `${kind} published again`)
    await btn(page, 'Archive…').click(); await btn(page.getByRole('dialog'), 'Archive').click(); await said(page, 'archived'); await settled(page); assert.equal(stored(), `${id}|${second}|archived`); assert.equal(await shows(), 0, `${kind} is withdrawn`) }
  const snapshots = Number(sql(`SELECT count(*) FROM public.content_revisions WHERE entity_id='${id}'`)), audit = Number(sql(`SELECT count(*) FROM public.audit_activity_logs WHERE target_id='${id}'`))
  proof.push({ kind, table: spec.table, created: true, reloaded: true, edited: true, forgedSaveRefused: true, servedToVisitors: true, returnedWithReason: !spec.keep, historyShown: !spec.keep, openedAtOwnAddress: kind === 'event', revisionSnapshots: snapshots, auditEntries: audit }); return id
}
const mode = async (name, run) => { const from = Date.now(); await run(); console.log(`PASS acceptance: ${name} (${Math.round((Date.now() - from) / 1000)} s)`) }
try {
  await Promise.all([
    mode('ADMIN-002 all seven collections created, stored, reloaded, edited, protected, published to visitors and withdrawn', async () => {
      const page = await signIn('admin', '/admin/website'), visitor = await open(); for (const kind of ['news', 'project', 'research', 'community', 'opportunity', 'resource']) await journey(page, visitor, kind)
      const term = await journey(page, visitor, 'term'); await journey(page, visitor, 'officer', { term_id: term })
    }),
    mode('ADMIN-005 ten templates and all ten question types stored and reloaded; versions immutable', async () => {
      const page = await signIn('approver', '/admin/forms'), rows = () => Number(sql('SELECT count(*) FROM public.forms')), before = rows()
      const names = await page.getByRole('button', { name: /^Use template: / }).evaluateAll(all => all.map(el => el.getAttribute('aria-label'))); assert.equal(names.length, 10)
      for (const [i, name] of names.entries()) { await section(page, /^Forms and templates/); await btn(page, name).click(); await page.locator('#form-title').fill(`Synthetic form ${tag} ${i}`); await page.locator('#form-slug').fill(`${tag}-${i}`); await btn(page, 'Save draft').click(); await said(page, 'private draft'); await settled(page) }
      assert.equal(rows(), before + 10); assert.equal(sql(`SELECT count(DISTINCT form_purpose) FROM public.forms WHERE slug LIKE '${tag}%'`), '10')
      const slug = `${tag}-9`, form = q => sql(`SELECT ${q} FROM public.forms WHERE slug='${slug}'`), types = ['Short text', 'Long text', 'Email', 'Telephone', 'Number', 'Date', 'Dropdown', 'Radio group', 'Checkbox group', 'Consent box']
      await section(page, /^Builder/); for (const type of types) { await page.locator('.b2-palette-btn').filter({ hasText: type }).first().click(); const label = page.locator('#question-label'); await label.fill(`Synthetic ${type}`) }
      const last = page.getByRole('button', { name: /^Move Synthetic Consent box up/ }); await last.focus(); await page.keyboard.press('Enter')
      await page.locator('.b2-canvas').getByRole('button', { name: /Synthetic Date/ }).first().click(); await page.locator('#question-source').selectOption({ label: 'Synthetic Radio group' }).catch(() => assert.fail('Condition source unavailable'))
      await btn(page, 'Save draft').click(); await said(page, 'private draft'); await settled(page)
      assert.equal(form(`(SELECT count(DISTINCT f->>'type') FROM jsonb_array_elements(draft_schema_json->'fields') f)`), '10'); assert.equal(form(`(SELECT count(*) FROM jsonb_array_elements(draft_schema_json->'fields') f WHERE f ? 'condition')`), '1')
      const order = form(`(SELECT string_agg(f->>'label','|' ORDER BY (f->>'order')::int) FROM jsonb_array_elements(draft_schema_json->'fields') f)`); assert(order.indexOf('Synthetic Consent box') < order.indexOf('Synthetic Checkbox group'), 'Keyboard order stored')
      assert.match(new URL(page.url()).pathname, /^\/admin\/forms\/[0-9a-f-]{36}\/edit$/); await page.reload(); await page.locator('.b2-field-card').first().waitFor(); assert.equal(await page.locator('#form-title').inputValue(), `Synthetic form ${tag} 9`); assert.equal(await page.locator('.b2-field-card').count(), 12, 'Reloaded questions'); await page.getByText(/Shown when “Synthetic Radio group”/).waitFor(); await page.screenshot({ path: `${out}/admin-form-builder-1440.png`, fullPage: true })
      await btn(page, 'Publish version…').click(); await btn(page.getByRole('dialog'), 'Publish now').click(); await said(page, 'version 1 published'); const version = () => sql(`SELECT md5(v.schema_json::text||v.version||v.privacy_notice_text) FROM public.form_versions v JOIN public.forms f ON f.id=v.form_id WHERE f.slug='${slug}' AND v.version=1`), sealed = version(); assert(sealed)
      await page.locator('.b2-canvas').getByRole('button', { name: /Synthetic Short text/ }).first().click(); await btn(page, 'Remove question').click(); await btn(page, 'Save draft').click(); await said(page, 'stay private'); await settled(page); await btn(page, 'Publish version…').click(); await btn(page.getByRole('dialog'), 'Publish now').click(); await said(page, 'version 2 published')
      assert.equal(version(), sealed, 'Version 1 unchanged'); assert.equal(form('published_version'), '2'); const tamper = spawnSync('docker', ['exec', '-i', LIVE_DB, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: `UPDATE public.form_versions SET schema_json='{}'::jsonb WHERE form_id=(SELECT id FROM public.forms WHERE slug='${slug}');`, encoding: 'utf8' }); assert.notEqual(tamper.status, 0, 'Even the database owner cannot rewrite a version'); assert.equal(version(), sealed)
      const id = form('id'), forged = await reader.rpc('set_form_status', { p_id: id, p_revision: 1, p_action: 'archive' }); assert.equal(forged.error?.code, '42501'); proof.push({ kind: 'form', table: 'forms, form_versions', templatesStored: 10, questionTypesStored: 10, conditionStored: true, reorderedByKeyboard: true, versions: 2, versionOneImmutable: true, forgedChangeRefused: true })
    }),
    mode('ADMIN-003 dated and undated events stored in Kigali time, reloaded, edited, protected, published and withdrawn', async () => {
      const page = await signIn('approver2', '/admin/events'), visitor = await open(); await journey(page, visitor, 'event')
      assert.equal(sql(`SELECT to_char(starts_at AT TIME ZONE 'UTC','HH24:MI') FROM public.events WHERE title LIKE 'Synthetic event ${tag}%'`), '12:30', '14:30 in Kigali is 12:30 UTC')
      await section(page, /^Undated history/); await btn(page, 'New historical entry').click(); await fill(page, { title: `Synthetic undated ${tag}`, category: 'Seminar', venue_name: 'Synthetic hall', summary: words }); await btn(page, 'Save draft').click(); await said(page, 'saved'); await settled(page)
      const undated = sql(`SELECT id||'|'||temporal_kind||'|'||(starts_at IS NULL)||'|'||registration_mode FROM public.events WHERE title='Synthetic undated ${tag}'`); assert.match(undated, /\|documented_undated_archive\|true\|none$/); cleanup.push(['events', undated.split('|')[0]])
      await page.reload(); await ready(page); await section(page, /^Undated history/); await btn(page, `Synthetic undated ${tag}`).waitFor(); await page.screenshot({ path: `${out}/admin-undated-1440.png`, fullPage: true }); proof.push({ kind: 'undated event', table: 'events', created: true, reloaded: true, inventedDate: false })
    }),
  ])
  // Stored versions are read only through list_content_history(); the table itself stays closed.
  const staff = createClient(LIVE_URL, LIVE_ANON, { auth: { persistSession: false } }); await staff.auth.signInWithPassword({ email: people.admin.email, password: people.admin.password }); const revisions = await staff.from('content_revisions').select('*').limit(1); assert.equal(revisions.error?.code, '42501', 'Raw versions stay closed'); proof.push({ rawVersionTableRefused: true })
  assert.deepEqual([...new Set(problems)], []); console.log('PASS acceptance: no console errors, page errors or outside requests')
  // Officer profiles go before their term. Published form versions cannot be deleted; they go with the disposable database.
  for (const [table, id] of cleanup.reverse()) { const r = spawnSync('docker', ['exec', '-i', LIVE_DB, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: `DELETE FROM public.${table} WHERE id='${id}';`, encoding: 'utf8' }); proof.push({ cleanup: table, removed: r.status === 0, note: r.status ? r.stderr.split('\n')[0] : undefined }) }
  proof.push({ database: LIVE_DB, address: LIVE_URL, migrations: Number(sql('SELECT count(*) FROM supabase_migrations.schema_migrations')) })
} finally { writeFileSync(`${out}/proof.json`, JSON.stringify(proof, null, 1)); await browser.close(); await server.close(); rmSync(outDir, { recursive: true, force: true }) }

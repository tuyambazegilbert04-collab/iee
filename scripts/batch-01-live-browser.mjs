// Built administration against a disposable local stack: invitation, acceptance, TOTP, screens and sign-out with genuine sessions.
// Started by scripts/database/verify-staff-operations.mjs, which supplies the local addresses and synthetic credentials.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { build, preview } from 'vite'
const { LIVE_URL, LIVE_ANON, LIVE_SERVICE, LIVE_EMAIL, LIVE_PASSWORD, LIVE_SECRET } = process.env
assert.equal(new URL(LIVE_URL).hostname, '127.0.0.1', 'Local stack only')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE)
const out = process.env.LIVE_EVIDENCE || '/tmp/ieee-batch-01-live'; mkdirSync(out, { recursive: true })
const totp = (secret, at = Date.now()) => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret.replace(/=+$/, '')) bits += a.indexOf(c.toUpperCase()).toString(2).padStart(5, '0'); const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2)); const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(at / 30000))); const mac = createHmac('sha1', Buffer.from(bytes)).update(n).digest(); return ((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6, '0') }
Object.assign(process.env, { VITE_ADMIN_ENABLED: 'true', VITE_SUPABASE_URL: LIVE_URL, VITE_SUPABASE_ANON_KEY: LIVE_ANON }); delete process.env.NODE_ENV
const outDir = '/tmp/ieee-batch-01-live-dist'
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true, reportCompressedSize: false } })
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port: 5187, strictPort: true } }), base = 'http://127.0.0.1:5187'
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true }), problems = []
const open = async () => { const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), page = await context.newPage()
  page.on('pageerror', e => problems.push(e.message)); page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && ![base, LIVE_URL].includes(u.origin)) problems.push(`external ${u.origin}`); if (/token=[a-f0-9]{64}/.test(r.url())) problems.push('token in a request address') }); return page }
const h = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor()
const signIn = async (page, email, password) => { await page.getByLabel(/^Email address/).fill(email); await page.getByLabel(/^Password/).fill(password); await page.getByRole('button', { name: 'Sign in', exact: true }).click() }
const hub = async (page, name) => page.getByRole('navigation', { name: 'Management hubs', exact: true }).getByRole('link', { name }).click()
const flow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
try {
  const admin = await open(); await admin.goto(`${base}/admin/people`); await h(admin, 'Sign in'); assert.equal(await admin.getByRole('navigation', { name: 'Management hubs' }).getByRole('link').count(), 0)
  await admin.waitForTimeout(700); await admin.screenshot({ path: `${out}/sign-in-1440.png` })
  await admin.getByRole('button', { name: 'Sign in', exact: true }).click(); await admin.getByText('Enter your password.').first().waitFor()
  await signIn(admin, LIVE_EMAIL, 'wrong-password-value'); await admin.getByText('The email address or password is incorrect.').waitFor()
  await signIn(admin, LIVE_EMAIL, LIVE_PASSWORD); await h(admin, 'Enter your code')
  // Skipping MFA must still leave protected hubs closed.
  await admin.getByRole('button', { name: /Continue with limited access/ }).click(); await h(admin, 'MFA verification required'); await admin.getByRole('button', { name: 'Verify now' }).click()
  await admin.getByLabel(/^6-digit code/).fill('000000'); await admin.getByRole('button', { name: 'Verify', exact: true }).click(); await admin.getByText(/That code is not correct/).waitFor()
  await admin.getByLabel(/^6-digit code/).fill(totp(LIVE_SECRET)); await admin.getByRole('button', { name: 'Verify', exact: true }).click()
  assert.deepEqual(await admin.locator('.admin-rail').evaluate(rail => { const name = rail.querySelector('.admin-officer strong'), shown = name.textContent; name.textContent = 'a.very.long.staff.address.without.spaces@example.invalid'; const wide = rail.scrollWidth > rail.clientWidth; name.textContent = shown; return [shown, wide] }), ['Synthetic second', false], 'Officer name and sidebar width')
  await admin.getByRole('table', { name: /Officer/ }).first().waitFor(); await admin.getByText('Active · MFA verified').first().waitFor(); await admin.getByText('Active · MFA pending').first().waitFor()
  assert.equal(await admin.getByText(/Synthetic preview|Not available yet/).count(), 0)
  await admin.getByRole('button', { name: /^Invite an officer/ }).click(); await admin.getByLabel(/^Officer full name/).fill('Synthetic Browser Officer'); await admin.getByLabel(/^Verified email address/).fill('browser@example.invalid'); await admin.getByRole('button', { name: 'Send invitation' }).click()
  await admin.getByText('Invitation created for browser@example.invalid.').waitFor(); await admin.getByRole('tab', { name: /invitations/ }).click(); await admin.getByRole('button', { name: 'Revoke invitation for browser@example.invalid' }).waitFor()
  await admin.screenshot({ path: `${out}/people-invitations-1440.png`, fullPage: true })
  console.log('PASS live browser: sign-in, refusals, TOTP challenge, limited access stays closed, invitation sent and listed')

  const mail = await (await fetch(`${LIVE_URL}/rest/v1/test_mail?select=body&order=id.desc&limit=1`, { headers: { apikey: LIVE_SERVICE, Authorization: `Bearer ${LIVE_SERVICE}` } })).json(), link = mail[0].body.textContent.match(/http\S+#token=[a-f0-9]{64}/)[0]
  const invitee = await open(); await invitee.setViewportSize({ width: 390, height: 844 }); await invitee.goto(link); await h(invitee, 'Accept your invitation'); assert.equal(new URL(invitee.url()).hash, '')
  const password = `Local-${crypto.randomUUID()}`
  await invitee.getByLabel(/^Full name/).fill('Synthetic Browser Officer'); await invitee.getByLabel(/^New password/).fill('short'); await invitee.getByLabel(/^Repeat new password/).fill('different'); await invitee.getByRole('button', { name: 'Create account' }).click(); await invitee.getByText('The two passwords do not match.').first().waitFor(); assert(await flow(invitee))
  await invitee.getByLabel(/^New password/).fill(password); await invitee.getByLabel(/^Repeat new password/).fill(password); await invitee.waitForTimeout(700); await invitee.screenshot({ path: `${out}/accept-390.png`, fullPage: true }); await invitee.getByRole('button', { name: 'Create account' }).click()
  await h(invitee, 'Set up an authenticator app'); await invitee.getByRole('button', { name: 'Start setup' }).click(); const key = await invitee.locator('.admin-auth__key').innerText()
  assert.equal(await invitee.getByText('Authentication adapter').count(), 0); assert(await invitee.locator('.admin-auth__qr').evaluate(img => img.complete && img.naturalWidth > 0), 'QR image'); assert(await flow(invitee))
  await invitee.getByLabel(/^6-digit code/).fill(totp(key)); await invitee.getByRole('button', { name: 'Confirm and finish' }).click(); await h(invitee, 'Overview')
  await invitee.getByText('Welcome, Synthetic Browser Officer.').waitFor()
  await invitee.getByRole('button', { name: 'Open navigation' }).click(); const drawer = invitee.getByRole('dialog'); await drawer.getByText('MFA verified (aal2)').waitFor(); await drawer.getByText('COORDINATOR', { exact: true }).waitFor(); assert.equal(await drawer.getByRole('link', { name: 'People & Access' }).count(), 0)
  await drawer.getByRole('button', { name: 'Sign out' }).click(); await h(invitee, 'Sign in'); await invitee.reload(); await h(invitee, 'Sign in')
  await invitee.goto(link); await h(invitee, 'Accept your invitation'); for (const [label, value] of [[/^Full name/, 'Replay'], [/^New password/, password], [/^Repeat new password/, password]]) await invitee.getByLabel(label).fill(value); await invitee.getByRole('button', { name: 'Create account' }).click(); await invitee.getByText(/This invitation link is not valid/).waitFor()
  console.log('PASS live browser: invitation accepted at 390px, authenticator enrolled, role enforced, sign-out ends the session, used link refused')

  await admin.getByRole('tab', { name: /Participants/ }).click(); await admin.getByText('f•••@example.invalid').first().waitFor(); assert.equal(await admin.getByText('formula@example.invalid').count(), 0)
  await admin.getByRole('button', { name: /^Export participants/ }).click(); const [file] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: 'Request export' }).click()])
  const csv = readFileSync(await file.path(), 'utf8'); assert(csv.startsWith('\uFEFF"Full name"')); assert.equal(csv.trim().split('\r\n').length, 3); assert(csv.includes(`"'=HYPERLINK`)); await admin.getByText('Export completed.').waitFor()
  await hub(admin, 'Analytics, Audit & Settings'); await admin.getByRole('link', { name: 'System Settings' }).click(); const short = admin.getByLabel(/^Proposed short display name/); await short.waitFor()
  await admin.locator('#settings-recovery').getByText('1 open erasure').waitFor()
  const save = async value => { await short.fill(value); await admin.getByRole('button', { name: 'Review and save', exact: true }).click(); await admin.getByRole('button', { name: 'Confirm and save' }).click(); await admin.getByText('Identity settings saved.').waitFor(); await admin.getByRole('button', { name: 'Dismiss notification' }).click() }
  // Two saves in a row prove the form picks up the new revision.
  await save('Synthetic browser one'); await admin.waitForTimeout(500); await save('Synthetic browser two'); await admin.waitForTimeout(500); assert.equal(await short.inputValue(), 'Synthetic browser two')
  await admin.screenshot({ path: `${out}/settings-1440.png`, fullPage: true })
  await admin.reload(); await short.waitFor(); assert.equal(await short.inputValue(), 'Synthetic browser two')
  await admin.locator('.admin-rail').getByRole('button', { name: 'Sign out' }).click(); await h(admin, 'Sign in'); await admin.goBack().catch(() => {}); await admin.waitForTimeout(300); assert.equal(await admin.getByText('Synthetic browser two').count(), 0)
  assert.deepEqual(problems, []); console.log('PASS live browser: masked participants, CSV download, repeated settings saves, erasure status, sign-out clears protected data')
} finally { await browser.close(); await server.close() }

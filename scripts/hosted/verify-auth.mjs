// Hosted Auth and API boundaries with genuine sessions. Creates one temporary account without a role and always removes it.
// Sends no email, reads no records, prints no keys. Usage: node scripts/hosted/verify-auth.mjs
import assert from 'node:assert/strict'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
const REF = 'tghxmaaelmhurkzxozgp', env = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').map(l => l.match(/^(\w+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]))
const url = env.VITE_SUPABASE_URL.replace(/\/$/, ''); assert.equal(new URL(url).hostname, `${REF}.supabase.co`, 'Unexpected project')
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }, connect = key => createClient(url, key, options)
const service = connect(env.SUPABASE_SERVICE_ROLE_SECRET), visitor = connect(env.VITE_SUPABASE_ANON_KEY), pass = label => console.log(`PASS hosted: ${label}`)
const totp = secret => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret.replace(/=+$/, '')) bits += a.indexOf(c).toString(2).padStart(5, '0'); const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2)); const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const mac = createHmac('sha1', Buffer.from(bytes)).update(n).digest(); return ((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).toString().padStart(6, '0') }
const ok = (r, label) => { assert(!r.error, `${label}: ${r.error?.code} ${r.error?.message}`); return r.data }
const calls = { list_admin_invitations: {}, revoke_admin_invitation: { p_id: randomUUID() }, remove_staff_resource: { p_assignment: randomUUID() }, list_staff_mfa_status: {}, list_participants: {}, export_opted_in_participants: {}, get_admin_settings: {}, save_identity_settings: { p_display_name: 'Refused', p_short_name: 'Refused', p_email: 'refused@example.invalid', p_revision: 0 }, save_media_policy: { p_previous_versions: 1, p_abandoned_hours: 168, p_orphan_cleanup: true, p_revision: 0 }, get_erasure_journal_status: {} }
const refuseAll = async (client, label) => { await Promise.all(Object.entries(calls).map(async ([name, args]) => { const { error } = await client.rpc(name, args); assert.equal(error?.code, '42501', `${label} ${name}: ${error?.code}`) })) }
const invoke = async (client, body) => { const { error, data } = await client.functions.invoke('admin-auth-invitations', { body }); return error ? { status: error.context?.status, ...await error.context?.json?.().catch(() => ({})) } : data }
await refuseAll(visitor, 'visitor'); await refuseAll(service, 'service role')
for (const table of ['user_profiles', 'admin_invitations', 'communication_contacts', 'site_settings', 'audit_activity_logs']) assert((await visitor.from(table).select('*').limit(1)).error, `Visitor read ${table}`)
assert.equal((await visitor.auth.signUp({ email: `probe-${randomUUID()}@example.invalid`, password: randomBytes(18).toString('base64url') })).error?.code, 'signup_disabled')
pass('visitors and the service role are refused by all ten staff functions; tables are closed; public sign-up is off')
assert.deepEqual(await invoke(visitor, { action: 'create', email: 'x@example.invalid', name: 'Refused', role: 'VIEWER' }), { status: 403, code: 'NOT_PERMITTED' })
assert.deepEqual(await invoke(visitor, { action: 'accept', token: '0'.repeat(64), name: 'Refused', password: 'Refused-password-1' }), { status: 410, code: 'INVITATION_INVALID' })
assert.equal((await fetch(`${url}/functions/v1/admin-auth-invitations`, { method: 'POST', body: '{}' })).status, 401)
const preflight = await fetch(`${url}/functions/v1/admin-auth-invitations`, { method: 'OPTIONS' }); assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://ieee-univ-rwanda.vercel.app')
pass('invitation function refuses visitors, invalid links and unsigned calls, and accepts browsers from the official website only')
const email = `temporary-${randomUUID()}@example.invalid`, password = randomBytes(24).toString('base64url')
const { user } = ok(await service.auth.admin.createUser({ email, password, email_confirm: true }), 'create')
try {
  const person = connect(env.VITE_SUPABASE_ANON_KEY)
  assert.equal((await person.auth.signInWithPassword({ email, password: `${password}x` })).error?.code, 'invalid_credentials')
  ok(await person.auth.signInWithPassword({ email, password }), 'sign in'); assert.equal(ok(await person.rpc('is_mfa_aal2'), 'aal'), false)
  const factor = ok(await person.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Temporary' }), 'enroll')
  assert.equal((await person.auth.mfa.challengeAndVerify({ factorId: factor.id, code: '000000' })).error?.code, 'mfa_verification_failed')
  ok(await person.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }), 'verify')
  assert.equal(ok(await person.rpc('is_mfa_aal2'), 'aal'), true); assert.equal(ok(await person.rpc('current_active_role'), 'role'), null)
  await refuseAll(person, 'account without a role'); assert.equal((await invoke(person, { action: 'create', email: 'x@example.invalid', name: 'Refused', role: 'VIEWER' })).code, 'NOT_PERMITTED')
  pass('password sign-in, wrong password, TOTP enrolment, wrong code and aal2 work; MFA without a role still opens nothing')
  const { refresh_token } = (await person.auth.getSession()).data.session, renewed = ok(await person.auth.refreshSession(), 'refresh').session
  assert(renewed.refresh_token !== refresh_token); ok({ error: (await person.auth.signOut({ scope: 'local' })).error }, 'sign out')
  assert((await connect(env.VITE_SUPABASE_ANON_KEY).auth.refreshSession({ refresh_token: renewed.refresh_token })).error, 'Session survived sign-out')
  const life = JSON.parse(Buffer.from(renewed.access_token.split('.')[1], 'base64url')); pass(`sign-out ends the session and its renewal; access tokens last ${(life.exp - life.iat) / 60} minutes`)
} finally { ok(await service.auth.admin.deleteUser(user.id), 'cleanup'); assert((await service.auth.admin.getUserById(user.id)).error, 'Temporary account remains'); console.log('Temporary account removed') }

// Staff invitation delivery and acceptance. The database decides who may invite; this function adds email and account creation.
// The invitation token goes only into the email. It is never returned to a browser or logged.
import { createClient } from 'npm:@supabase/supabase-js@2.116.0'

const env = (name: string) => { const value = Deno.env.get(name)?.trim(); if (!value) throw new Error(`Missing ${name}`); return value }
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
const appUrl = () => { const url = new URL(env('ADMIN_APP_URL')); if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('ADMIN_APP_URL must use https'); return url }
const cors = () => ({ 'Access-Control-Allow-Origin': appUrl().origin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' })
const reply = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors(), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const fail = (status: number, code: string) => reply(status, { code })
const digest = async (value: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(byte => byte.toString(16).padStart(2, '0')).join('')
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const fill = (template: string, values: Record<string, string>, encode: (value: string) => string) => template.replace(/\{\{(\w+)\}\}/g, (_, key) => { if (!Object.hasOwn(values, key)) throw new Error('Unknown template variable'); return encode(values[key]) })
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const service = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), options)

/** 'unknown' is never retried: the email may have been sent. */
async function sendBrevo(message: Record<string, unknown>): Promise<{ outcome: 'accepted' | 'unknown' | 'proven_not_sent'; messageId: string | null }> {
  const key = env('BREVO_API_KEY'), endpoint = Deno.env.get('BREVO_API_URL') || 'https://api.brevo.com/v3/smtp/email'
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(message), signal: AbortSignal.timeout(10_000) })
    if (response.ok) { const id = text((await response.json().catch(() => ({}))).messageId); return { outcome: 'accepted', messageId: /^[A-Za-z0-9<>@._:+-]{1,256}$/.test(id) ? id : null } }
    await response.body?.cancel()
    return { outcome: response.status < 500 ? 'proven_not_sent' : 'unknown', messageId: null }
  } catch { return { outcome: 'unknown', messageId: null } }
}

async function create(request: Request, body: Record<string, unknown>) {
  const email = text(body.email).toLowerCase(), name = text(body.name), role = text(body.role)
  if (name.length < 2 || name.length > 160 || !['ADMIN', 'APPROVER', 'EDITOR', 'COORDINATOR', 'VIEWER'].includes(role)) return fail(422, 'INVALID_DETAILS')
  // Fail before creating anything if delivery is not configured.
  const sender = { email: env('BREVO_SEND_EMAIL'), name: env('BREVO_SENDER_NAME') }, app = appUrl(); env('BREVO_API_KEY')
  const staff = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { ...options, global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } } })
  // Ask before reading the template, so an unauthorized caller learns nothing about configuration.
  const permitted = await staff.rpc('has_admin_permission', { p_perm: 'team.manage' })
  if (permitted.error || permitted.data !== true) return fail(403, 'NOT_PERMITTED')
  const server = service(), template = await server.rpc('op_staff_invitation_template')
  if (template.error) return fail(503, 'SERVICE_UNAVAILABLE')
  if (!template.data) return fail(503, 'TEMPLATE_NOT_INSTALLED')
  const created = await staff.rpc('create_admin_invitation', { p_email: email, p_role: role, p_name: name })
  if (created.error) return fail(...(({ 42501: [403, 'NOT_PERMITTED'], 23505: [409, 'ALREADY_INVITED'], 23514: [422, 'INVALID_DETAILS'] } as Record<string, [number, string]>)[created.error.code] ?? [503, 'SERVICE_UNAVAILABLE'] as [number, string]))
  const { id, token } = created.data as { id: string; token: string }
  // An undelivered invitation would block this address for seven days, so withdraw it.
  const withdraw = async (status: number, code: string) => { const revoked = await staff.rpc('revoke_admin_invitation', { p_id: id }); return fail(status, revoked.error ? 'NOT_SENT_NOT_WITHDRAWN' : code) }
  let lease: { id: string; lease: string } | null = null
  try {
    const identity = await server.rpc('op_invitation_identity', { p_invite_id: id })
    if (identity.error) return await withdraw(503, 'SERVICE_UNAVAILABLE')
    if (identity.data.is_staff) return await withdraw(409, 'ALREADY_STAFF')
    const link = new URL('/admin/accept-invitation', app); link.hash = `token=${token}`
    const values = { branch_name: sender.name, invitee_name: name, role, action_url: link.href, expires_on: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10) }
    const message = { sender, to: [{ email }], subject: fill(template.data.subject, values, value => value.replace(/[\r\n]+/g, ' ')), htmlContent: fill(template.data.html, values, escapeHtml), textContent: fill(template.data.text, values, value => value) }
    const reserved = await server.rpc('op_reserve_delivery_envelope', { p_envelope: await digest(`staff-invitation:${id}`), p_action: 'invite', p_template: template.data.version_id, p_recipients: [{ key: await digest(`staff-invitation:${id}:1`) }], p_priority: 'P0_CRITICAL', p_class: 'auth', p_expires: new Date(Date.now() + 3_600_000).toISOString(), p_channel: 'auth_hook_audit' })
    if (reserved.error) return await withdraw(503, 'SERVICE_UNAVAILABLE')
    if (reserved.data.status !== 'RESERVED') return await withdraw(503, reserved.data.status === 'QUOTA_EXHAUSTED' ? 'QUOTA_EXHAUSTED' : 'SERVICE_UNAVAILABLE')
    const begun = await server.rpc('op_begin_delivery', { p_id: reserved.data.ids[0], p_inline: true })
    if (begun.error || begun.data.status !== 'SEND') return await withdraw(503, 'SERVICE_UNAVAILABLE')
    lease = { id: begun.data.id, lease: begun.data.lease }
    const sent = await sendBrevo(message)
    const recorded = await server.rpc('op_record_delivery', { p_id: lease.id, p_lease: lease.lease, p_outcome: sent.outcome, p_message_id: sent.messageId })
    if (sent.outcome === 'proven_not_sent') return await withdraw(502, 'NOT_SENT')
    if (sent.outcome === 'unknown') return fail(502, 'DELIVERY_UNKNOWN')
    // Sent, but an unrecorded unit stays charged as in flight. The invitation itself is valid.
    if (recorded.error) console.error('staff-invitation: delivery accepted but not recorded')
    return reply(200, { id })
  } catch { return lease ? fail(502, 'DELIVERY_UNKNOWN') : await withdraw(503, 'SERVICE_UNAVAILABLE') }
}

async function accept(body: Record<string, unknown>) {
  const token = text(body.token), name = text(body.name), password = typeof body.password === 'string' ? body.password : ''
  if (!/^[a-f0-9]{64}$/.test(token)) return fail(410, 'INVITATION_INVALID')
  if (name.length < 2 || name.length > 160) return fail(422, 'INVALID_DETAILS')
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) return fail(422, 'WEAK_PASSWORD')
  const server = service(), claimed = await server.rpc('claim_admin_invitation', { p_token: token })
  if (claimed.error) return claimed.error.code === '42501' ? fail(410, 'INVITATION_INVALID') : fail(503, 'SERVICE_UNAVAILABLE')
  const { id, email } = claimed.data as { id: string; email: string }
  const identity = await server.rpc('op_invitation_identity', { p_invite_id: id })
  if (identity.error) return fail(503, 'SERVICE_UNAVAILABLE')
  // Never change an existing officer's password through an invitation.
  if (identity.data.is_staff) return fail(409, 'ALREADY_STAFF')
  // Holding the emailed token proves control of this mailbox. An account left by an interrupted attempt is completed, not duplicated.
  const account = identity.data.user_id
    ? await server.auth.admin.updateUserById(identity.data.user_id, { password, email_confirm: true })
    : await server.auth.admin.createUser({ email, password, email_confirm: true })
  if (account.error || !account.data.user) return account.error?.code === 'weak_password' ? fail(422, 'WEAK_PASSWORD') : fail(503, 'SERVICE_UNAVAILABLE')
  const finalized = await server.rpc('finalize_admin_invitation', { p_invite_id: id, p_auth_user_id: account.data.user.id, p_full_name: name })
  if (finalized.error) return finalized.error.code === '42501' ? fail(410, 'INVITATION_INVALID') : fail(503, 'SERVICE_UNAVAILABLE')
  return reply(200, { email })
}

Deno.serve(async request => {
  try {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() })
    if (request.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED')
    const raw = await request.text(); if (raw.length > 4096) return fail(413, 'INVALID_DETAILS')
    let body: Record<string, unknown>; try { body = JSON.parse(raw) } catch { return fail(400, 'INVALID_DETAILS') }
    if (body?.action === 'create') return await create(request, body)
    if (body?.action === 'accept') return await accept(body)
    return fail(400, 'INVALID_DETAILS')
  } catch (error) {
    // Configuration messages name a variable, never its value.
    console.error('staff-invitation:', error instanceof Error && /^(Missing |ADMIN_APP_URL)/.test(error.message) ? error.message : 'unexpected failure')
    return new Response(JSON.stringify({ code: 'SERVICE_UNAVAILABLE' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
})

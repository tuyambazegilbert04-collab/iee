import { AdapterError } from '../data/errors'
/** The narrow slice of the Supabase client used here. The caller injects it; src/admin holds no URL or key. */
export interface LiveResponse { data: unknown; error: { code?: string; message: string } | null; status?: number }
export interface LiveQuery extends PromiseLike<LiveResponse> { abortSignal(signal: AbortSignal): PromiseLike<LiveResponse> }
export interface LiveClient {
  from(table: string): { select(columns: string): LiveQuery }
  rpc(name: string, args?: Record<string, unknown>): LiveQuery
  functions: { invoke(name: string, options: { body: Record<string, unknown> }): Promise<{ data: unknown; error: unknown }> }
}
/** Translate PostgreSQL/PostgREST codes. Raw server messages are never displayed. */
export function translate(error: { code?: string; message: string }, status?: number) {
  if (status === 401 || error.code?.startsWith('PGRST30')) return new AdapterError('session', 'Your session has expired. Sign in again.')
  if (error.message.includes('LAST_ACTIVE_ADMIN_PROTECTED')) return new AdapterError('conflict', 'This is the last active Admin. Promote another officer to Admin first.')
  if (error.message.includes('SETTINGS_CHANGED')) return new AdapterError('conflict', 'Someone else changed these settings after you opened them. Select Reset to load the current values, then make your change again.')
  if (error.message.includes('INVITATION_ALREADY_ACCEPTED')) return new AdapterError('conflict', 'This invitation has already been accepted. Manage the officer’s account instead.')
  if (error.code === '42501') return new AdapterError('permission', 'The server refused this action. It needs the right permission and a current MFA session.')
  if (error.code === '40001') return new AdapterError('conflict', 'Another change was being saved. Nothing was changed; try again.')
  if (error.code === '23505') return new AdapterError('conflict', 'A matching record already exists. Nothing was changed.')
  if (error.code === '23503') return new AdapterError('conflict', 'The selected officer or resource no longer exists. Reload and try again.')
  if (error.code === '23514' || error.code === '22P02') return new AdapterError('validation', 'The server rejected these values. Nothing was changed.')
  return new AdapterError('service', 'The service could not complete the request. Check the current record before trying again.')
}
export async function read(query: LiveQuery, signal: AbortSignal) {
  const { data, error, status } = await query.abortSignal(signal)
  if (error) throw translate(error, status)
  return data
}
export const rows = async <T>(query: LiveQuery, signal: AbortSignal) => {
  const data = await read(query, signal)
  if (!Array.isArray(data)) throw new AdapterError('service', 'The service returned an unexpected response.')
  return data as T[]
}
/** RLS hides rows instead of raising, so check the permission first: a refusal must not look like an empty list. */
export async function requirePermission(client: LiveClient, permission: string, signal: AbortSignal) {
  if (await read(client.rpc('has_admin_permission', { p_perm: permission }), signal) !== true) throw new AdapterError('permission', 'The server refused this request for the current role or session.')
}
const functionErrors: Record<string, [AdapterError['kind'], string]> = {
  NOT_PERMITTED: ['permission', 'The server refused this action. It needs the right permission and a current MFA session.'],
  ALREADY_INVITED: ['conflict', 'This address already has a pending invitation. Revoke it before sending another.'],
  ALREADY_STAFF: ['conflict', 'This address already belongs to an officer. No invitation is needed.'],
  INVALID_DETAILS: ['validation', 'The server rejected these details. Nothing was changed.'],
  WEAK_PASSWORD: ['validation', 'Choose a stronger password: 12 to 72 characters, and not a common one.'],
  INVITATION_INVALID: ['validation', 'This invitation link is not valid. It may have expired, been withdrawn or already been used. Ask an Admin for a new one.'],
  QUOTA_EXHAUSTED: ['service', 'Today’s email allowance is used up. No invitation was created. Try again after 00:00 UTC.'],
  TEMPLATE_NOT_INSTALLED: ['service', 'The invitation email has not been approved for use yet. No invitation was created.'],
  NOT_SENT: ['service', 'The email provider refused this message. The invitation was withdrawn; check the address and try again.'],
  NOT_SENT_NOT_WITHDRAWN: ['service', 'The email was not sent, and the invitation could not be withdrawn. Reload this page and revoke it.'],
  DELIVERY_UNKNOWN: ['service', 'The email may or may not have been sent. Ask the officer to check. If it did not arrive, reload this page, revoke the invitation and send a new one.'],
}
/** Staff invitation function. It answers with a fixed code; anything else is reported as an outage. */
export async function invoke(client: LiveClient, body: Record<string, unknown>) {
  const { data, error } = await client.functions.invoke('admin-auth-invitations', { body })
  if (!error) return data
  const response = (error as { context?: { json?: () => Promise<unknown> } }).context
  const code = await response?.json?.().then(value => (value as { code?: unknown } | null)?.code, () => undefined)
  const known = typeof code === 'string' && Object.hasOwn(functionErrors, code) ? functionErrors[code] : null
  throw new AdapterError(...(known ?? ['service', 'The invitation service is not available. Nothing was confirmed. Reload and check the current record before trying again.'] as const))
}

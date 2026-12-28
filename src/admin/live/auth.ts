import { AdapterError } from '../data/errors'
import type { StaffAuth } from '../services/auth'
import { invoke } from './client'
import type { LiveClient } from './client'
interface AuthError { code?: string; status?: number; message: string }
type Reply<T> = Promise<{ data: T; error: AuthError | null }>
interface Factor { id: string; status: string; factor_type: string }
/** The slice of the Supabase Auth client used here. */
export interface LiveAuthClient {
  signInWithPassword(input: { email: string; password: string }): Reply<unknown>
  signOut(options: { scope: 'local' }): Promise<{ error: AuthError | null }>
  mfa: {
    listFactors(): Reply<{ all: Factor[] } | null>
    unenroll(input: { factorId: string }): Reply<unknown>
    enroll(input: { factorType: 'totp'; friendlyName: string }): Reply<{ id: string; totp: { qr_code: string; secret: string } } | null>
    challengeAndVerify(input: { factorId: string; code: string }): Reply<unknown>
  }
}
const unavailable = () => new AdapterError('service', 'The sign-in service could not be reached. Try again.')
function authError(error: AuthError) {
  if (error.status === 429 || error.code?.startsWith('over_')) return new AdapterError('service', 'Too many attempts. Wait a few minutes, then try again.')
  // One message for every credential failure: it must not reveal whether an address has an account.
  if (error.code === 'invalid_credentials' || error.code === 'email_not_confirmed' || error.code === 'user_banned') return new AdapterError('validation', 'The email address or password is incorrect.')
  if (error.code === 'mfa_verification_failed' || error.code === 'mfa_challenge_expired') return new AdapterError('validation', 'That code is not correct or has expired. Enter the current code from your app.')
  if (error.status === 401 || error.status === 403 || error.code === 'session_not_found') return new AdapterError('session', 'Your session has expired. Sign in again.')
  return unavailable()
}
export function createLiveAuth(client: LiveClient, auth: LiveAuthClient): StaffAuth {
  const ask = async <T>(reply: Promise<{ data?: T; error: AuthError | null }>) => { const { data, error } = await reply; if (error) throw authError(error); return data as T }
  const factors = async () => { const data = await ask(auth.mfa.listFactors()); if (!data) throw unavailable(); return data.all.filter(factor => factor.factor_type === 'totp') }
  const signIn = async (email: string, password: string) => { await ask(auth.signInWithPassword({ email: email.trim().toLowerCase(), password })) }
  return {
    signIn,
    // This device only: other sessions of the same officer stay signed in.
    signOut: async () => { await ask(auth.signOut({ scope: 'local' })) },
    verifiedFactor: async () => (await factors()).find(factor => factor.status === 'verified')?.id ?? null,
    enrol: async () => {
      const existing = await factors()
      if (existing.some(factor => factor.status === 'verified')) throw new AdapterError('conflict', 'An authenticator app is already set up. Reload and enter its current code.')
      // An abandoned setup leaves an unverified factor that would block a new one.
      for (const factor of existing) await ask(auth.mfa.unenroll({ factorId: factor.id }))
      const data = await ask(auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' }))
      if (!data) throw unavailable()
      return { factorId: data.id, qrImage: data.totp.qr_code, setupKey: data.totp.secret }
    },
    verify: async (factorId, code) => { await ask(auth.mfa.challengeAndVerify({ factorId, code })) },
    acceptInvitation: async ({ token, name, password }) => {
      const reply = await invoke(client, { action: 'accept', token, name: name.trim(), password }) as { email?: unknown }
      if (typeof reply.email !== 'string') throw unavailable()
      try { await signIn(reply.email, password) } catch { throw new AdapterError('session', 'Your account is ready, but sign-in did not finish. Open the administration page and sign in with your new password.') }
    },
  }
}

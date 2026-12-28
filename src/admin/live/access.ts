import { roleHubs, rolePermissions } from '../auth/access'
import type { AccessSnapshot, StaffRole } from '../auth/access'
import { AdapterError } from '../data/errors'
import { read, rows } from './client'
import type { LiveClient } from './client'
/** The officer's stored name. Access never depends on it, so a failed read falls back to the email address. */
async function profileName(client: LiveClient, id: string, signal: AbortSignal) {
  try { return (await rows<{ id: string; full_name: string | null }>(client.from('user_profiles').select('id,full_name'), signal)).find(row => row.id === id)?.full_name?.trim() || null } catch { return null }
}
export interface LiveAuth { getUser(): Promise<{ data: { user: { id: string; email?: string } | null }; error: unknown }> }
/** Role and assurance come from the database, never from client claims or user metadata. */
export async function resolveLiveAccess(client: LiveClient, auth: LiveAuth, signal: AbortSignal): Promise<AccessSnapshot> {
  const { data: { user } } = await auth.getUser()
  if (!user) return { status: 'signed-out' }
  try {
    const [role, mfa] = await Promise.all([read(client.rpc('current_active_role'), signal), read(client.rpc('is_mfa_aal2'), signal)])
    if (typeof role !== 'string' || !Object.hasOwn(rolePermissions, role)) return { status: 'restricted', message: 'This account has no active staff role.' }
    const staff = role as StaffRole
    const name = await profileName(client, user.id, signal)
    return { status: 'active', identity: user.id, displayName: name ?? user.email ?? 'Staff member', role: staff, aal: mfa === true ? 'aal2' : 'aal1', permissions: rolePermissions[staff], hubs: roleHubs[staff] }
  } catch (error) {
    if (error instanceof AdapterError && error.kind === 'session') return { status: 'signed-out', message: 'Your session has expired. Sign in again.' }
    return { status: 'restricted', message: 'Staff access could not be verified. No protected data was requested.' }
  }
}

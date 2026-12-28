export type StaffRole = 'ADMIN' | 'APPROVER' | 'EDITOR' | 'COORDINATOR' | 'VIEWER'
export type HubId = 'overview' | 'website' | 'events' | 'forms' | 'communications' | 'people' | 'system'
export type ResourceKind = 'event' | 'event_session' | 'form'
export interface ResourceGrant { kind: ResourceKind; id: string; operations: readonly string[] }
export type AccessSnapshot =
  | { status: 'resolving' | 'signed-out' | 'restricted'; message?: string }
  | { status: 'active'; identity: string; displayName: string; role: StaffRole; aal: 'aal1' | 'aal2'; permissions: readonly string[]; branchPermissions?: readonly string[]; resourceGrants?: readonly ResourceGrant[]; hubs: readonly HubId[] }
export const hubs: readonly { id: HubId; label: string; suffix: string }[] = [
  { id: 'overview', label: 'Overview', suffix: '' },
  { id: 'website', label: 'Public Website', suffix: '/website' },
  { id: 'events', label: 'Events, Attendance & Gallery', suffix: '/events' },
  { id: 'forms', label: 'Forms & Submissions', suffix: '/forms' },
  { id: 'communications', label: 'Communications', suffix: '/communications' },
  { id: 'people', label: 'People & Access', suffix: '/people' },
  { id: 'system', label: 'Analytics, Audit & Settings', suffix: '/system' },
]
const sensitive = new Set(['content.publish', 'team.manage', 'system.manage', 'contact.view_pii', 'exports.csv', 'attendance.override', 'communications.approve_send', 'media.purge', 'leadership.manage'])
/** Mirror of public.has_admin_permission(), checked against the migration by scripts/admin-001-check.mjs. */
export const rolePermissions: Record<StaffRole, readonly string[]> = {
  ADMIN: ['content.edit', 'content.publish', 'leadership.manage', 'media.upload', 'media.purge', 'events.manage', 'attendance.checkin', 'attendance.override', 'forms.manage', 'contact.view_pii', 'exports.csv', 'communications.draft', 'communications.approve_send', 'team.manage', 'system.manage'],
  APPROVER: ['content.edit', 'content.publish', 'media.upload', 'events.manage', 'attendance.checkin', 'attendance.override', 'forms.manage', 'contact.view_pii', 'exports.csv', 'communications.draft', 'communications.approve_send'],
  EDITOR: ['content.edit', 'media.upload', 'events.manage', 'attendance.checkin', 'forms.manage', 'communications.draft'],
  COORDINATOR: ['events.manage', 'attendance.checkin', 'forms.manage'],
  VIEWER: [],
}
export const roleHubs: Record<StaffRole, readonly HubId[]> = {
  ADMIN: ['overview', 'website', 'events', 'forms', 'communications', 'people', 'system'],
  APPROVER: ['overview', 'website', 'events', 'forms', 'communications'],
  EDITOR: ['overview', 'website', 'events', 'forms', 'communications'],
  COORDINATOR: ['overview', 'events', 'forms'],
  VIEWER: ['overview', 'website', 'events', 'forms'],
}
export const SETTINGS_PATH = '/system/settings'
export interface AdminRoute { hub: HubId; page: 'hub' | 'settings' }
/** Known pages only: an unknown path is null, never silently another hub. */
export function resolveAdminRoute(pathname: string, basePath: string): AdminRoute | null {
  const path = pathname.replace(/\/+$/, '')
  if (path === basePath + SETTINGS_PATH) return { hub: 'system', page: 'settings' }
  const hub = hubs.find(h => basePath + h.suffix === path)
  return hub ? { hub: hub.id, page: 'hub' } : null
}
// Presentation contracts only. The injected trusted adapter and database remain authoritative.
export function can(access: AccessSnapshot, operation: string) {
  return access.status === 'active' && access.permissions.includes(operation) && (!sensitive.has(operation) || access.aal === 'aal2')
}
export function canEnter(access: AccessSnapshot, hub: HubId) {
  return access.status === 'active' && access.hubs.includes(hub) && (!['people', 'system'].includes(hub) || access.aal === 'aal2')
}
export function safeReturnPath(candidate: string) {
  return candidate.startsWith('/') && !candidate.startsWith('//') && !/[\\\r\n]/.test(candidate) ? candidate : '/admin'
}

export function canForResource(access: AccessSnapshot, operation: string, kind: ResourceKind, id: string) {
  return access.status === 'active' && can(access, operation) && (access.branchPermissions?.includes(operation) === true || access.resourceGrants?.some(grant => grant.kind === kind && grant.id === id && grant.operations.includes(operation)) === true)
}

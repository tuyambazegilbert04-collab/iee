import type { AccessSnapshot, ResourceKind, StaffRole } from '../../auth/access'
import type { Invitation, Officer } from '../../services/people'
export const roles: readonly { id: StaffRole; summary: string }[] = [
  { id: 'ADMIN', summary: 'Branch governance (MFA required)' }, { id: 'APPROVER', summary: 'Review and publication' }, { id: 'EDITOR', summary: 'Content and form drafting' }, { id: 'COORDINATOR', summary: 'Assigned events and check-in' }, { id: 'VIEWER', summary: 'Permitted summaries' },
]
export const kindLabel: Record<ResourceKind, string> = { event: 'Event', event_session: 'Session', form: 'Form' }
/** Mirrors the SQL guards for explanation only; set_staff_role/set_staff_active still decide. */
export function officerGuard(officer: Officer, officers: readonly Officer[], access: AccessSnapshot) {
  if (access.status === 'active' && access.identity === officer.id) return 'You cannot change your own role or deactivate your own account. Another Admin must do this.'
  if (officer.role === 'ADMIN' && officer.active && officers.filter(other => other.role === 'ADMIN' && other.active).length <= 1) return 'This is the last active Admin. Promote another officer to Admin first.'
  return null
}
export function scopeSummary(officer: Officer) {
  if (!officer.active) return 'No access while inactive'
  if (officer.role === 'ADMIN' || officer.role === 'APPROVER' || officer.role === 'VIEWER') return `Branch-wide${officer.scopes.length ? ` · ${officer.scopes.length} assigned` : ''}`
  if (!officer.role) return 'No role assigned'
  return officer.scopes.length ? `${officer.scopes.length} assigned ${officer.scopes.length === 1 ? 'resource' : 'resources'}` : 'Own records only'
}
export type InvitationState = 'pending' | 'expired' | 'revoked' | 'accepted'
export function invitationState(invitation: Invitation, now: number): InvitationState {
  if (invitation.acceptedAt) return 'accepted'
  if (invitation.revokedAt) return 'revoked'
  return Date.parse(invitation.expiresAt) <= now ? 'expired' : 'pending'
}
/** Same pattern and bounds as the admin_invitations email check. */
export function emailError(value: string) {
  const email = value.trim().toLowerCase()
  return email.length >= 5 && email.length <= 254 && /^[^\s@]+@[^\s@]+[.][^\s@]+$/.test(email) ? null : 'Enter a complete email address, such as officer@example.org.'
}
export function reasonError(value: string) { const { length } = value.trim(); return length >= 5 && length <= 300 ? null : 'Enter a reason between 5 and 300 characters.' }

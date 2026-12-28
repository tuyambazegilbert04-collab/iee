import { can } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import type { ContentRecord, PublicationStatus, RecordKind } from '../../services/records'
export const statusLabels: Record<PublicationStatus, string> = { draft: 'Draft', in_review: 'In review', approved: 'Approved', published: 'Published', archived: 'Archived' }
export const statusTones: Record<PublicationStatus, 'live' | 'info' | 'warning' | 'off'> = { draft: 'warning', in_review: 'info', approved: 'info', published: 'live', archived: 'off' }
export type Transition = 'save' | 'submit' | 'approve' | 'publish' | 'update' | 'withdraw' | 'return' | 'archive'
/** Status a record takes after each action. 'save' keeps the current one. */
export const transitionTarget: Record<Exclude<Transition, 'save'>, PublicationStatus> = { submit: 'in_review', approve: 'approved', publish: 'published', update: 'published', withdraw: 'draft', return: 'draft', archive: 'archived' }
export interface Lifecycle { locked: boolean; notice: string; actions: readonly Transition[]; /** The role may publish but this session has not completed MFA. */ needsMfa: boolean }
export const isLeadership = (kind: RecordKind) => kind === 'term' || kind === 'officer'
export function canCreate(access: AccessSnapshot, kind: RecordKind) { return can(access, isLeadership(kind) ? 'leadership.manage' : kind === 'event' ? 'events.manage' : 'content.edit') }
/** What this officer may do with this record now. Mirrors the database rules, which decide again on every save. */
export function lifecycle(access: AccessSnapshot, kind: RecordKind, record: Pick<ContentRecord, 'status' | 'editable'> | null): Lifecycle {
  const permissions = access.status === 'active' ? access.permissions : [], verified = access.status === 'active' && access.aal === 'aal2'
  const publisher = can(access, 'content.publish'), status = record?.status ?? 'draft', leadership = isLeadership(kind)
  const needsMfa = !verified && permissions.includes(leadership ? 'leadership.manage' : 'content.publish')
  const closed = (notice: string): Lifecycle => ({ locked: true, notice, actions: [], needsMfa })
  if (leadership && !can(access, 'leadership.manage')) return closed(needsMfa ? 'Leadership records are read-only until you verify MFA for this session.' : 'Leadership records are read-only for your role. Only an Admin with verified MFA can change them.')
  if (!canCreate(access, kind)) return closed('Your role can read this record but cannot change it.')
  if (record && !record.editable) return closed('This record is read-only. You can edit records you created or were assigned.')
  if (['approved', 'published', 'archived'].includes(status) && !publisher) return closed(needsMfa ? `This record is ${statusLabels[status].toLowerCase()}. Verify MFA for this session to change it.` : `This record is ${statusLabels[status].toLowerCase()}. Only an Admin or Approver with verified MFA can change it.`)
  if (status === 'archived') return { locked: true, notice: 'Archived records cannot be edited. Return this record to draft to work on it again.', actions: ['return'], needsMfa }
  if (status === 'published') return { locked: false, notice: 'You are editing the published record. There is no separate draft: changes apply as soon as you confirm them.', actions: ['update', 'return', 'archive'], needsMfa }
  if (status === 'approved') return { locked: false, notice: 'Approved, but not public until it is published.', actions: ['publish', 'save', 'return', 'archive'], needsMfa }
  const review = status === 'in_review'
  if (publisher) return { locked: false, notice: review ? 'Waiting for review. You can approve or publish it, or return it to draft with a reason.' : 'You can publish directly or approve for later. Admins and Approvers may approve their own work.', actions: ['publish', 'approve', 'save', ...(review ? ['return' as const] : []), ...(record ? ['archive' as const] : [])], needsMfa }
  return { locked: false, notice: needsMfa ? 'You can edit this draft. Verify MFA for this session to approve or publish.' : review ? 'Submitted for review. You can still correct it or return it to draft.' : 'Save your work as a draft, then submit it for review. An Admin or Approver publishes it.', actions: [...(review ? [] : ['submit' as const]), 'save', ...(review ? ['withdraw' as const] : [])], needsMfa }
}
/** Only these kinds have a content_revisions snapshot trigger; the rest are recorded in the audit log. */
export const keepsRevisions = (kind: RecordKind) => ['news', 'project', 'research', 'community', 'event'].includes(kind)
export const moment = (iso: string) => `${new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kigali' })} (Kigali time)`
export const roleName = (role: string) => ({ ADMIN: 'Admin', APPROVER: 'Approver', EDITOR: 'Editor', COORDINATOR: 'Coordinator', VIEWER: 'Viewer' })[role] ?? role

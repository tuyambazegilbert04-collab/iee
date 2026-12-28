import type { ResourceKind, StaffRole } from '../auth/access'
import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
export interface ScopeGrant { id: string; kind: ResourceKind; resourceId: string; label: string }
export interface Officer {
  id: string; name: string; email: string; affiliation: string | null; role: StaffRole | null; active: boolean
  /** Whether a verified authenticator is enrolled: 'aal2' yes, 'aal1' no, null when the source does not say. Never guess it. */
  mfa: 'aal1' | 'aal2' | null
  scopes: readonly ScopeGrant[]
}
export interface Invitation { id: string; email: string; name: string | null; role: StaffRole; expiresAt: string; acceptedAt: string | null; revokedAt: string | null }
/** Address is masked by the source. A raw address must never reach this type. */
export interface Participant { id: string; name: string; maskedEmail: string; affiliation: string | null; consent: 'none' | 'pending_double_opt_in' | 'opted_in' | 'unsubscribed'; topics: { events: boolean; news: boolean; opportunities: boolean }; suppression: 'hard_bounce' | 'spam_complaint' | 'manual_block' | null; consentRecordedAt: string | null }
export interface ScopeTarget { id: string; kind: ResourceKind; label: string }
export interface PeopleService {
  readonly officers: CollectionAdapter<Officer>
  readonly targets: CollectionAdapter<ScopeTarget>
  readonly invitations: CollectionAdapter<Invitation>
  readonly participants: CollectionAdapter<Participant>
  readonly setRole: Operation<{ userId: string; role: StaffRole; reason: string }>
  readonly setActive: Operation<{ userId: string; active: boolean }>
  readonly assignScope: Operation<{ userId: string; kind: ResourceKind; resourceId: string }>
  readonly removeScope: Operation<{ grantId: string }>
  readonly invite: Operation<{ email: string; name: string; role: StaffRole }>
  readonly revokeInvitation: Operation<{ id: string }>
  readonly exportParticipants: Operation<{ audience: 'opted_in' }>
}

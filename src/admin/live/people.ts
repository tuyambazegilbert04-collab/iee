import { AdapterError } from '../data/errors'
import type { ResourceKind, StaffRole } from '../auth/access'
import type { Participant, PeopleService, ScopeTarget } from '../services/people'
import { invoke, read, requirePermission, rows } from './client'
import type { LiveClient } from './client'
interface ProfileRow { id: string; email: string; full_name: string; campus_or_college: string | null; is_active: boolean }
interface RoleRow { user_id: string; role: StaffRole }
interface GrantRow { id: string; user_id: string; resource_type: ResourceKind; resource_id: string }
interface InvitationRow { id: string; email: string; invitee_name: string | null; assigned_role: StaffRole; expires_at: string; accepted_at: string | null; revoked_at: string | null }
interface ParticipantRow { id: string; full_name: string; masked_email: string; campus_or_college: string | null; consent: Participant['consent']; topics: Record<string, unknown>; suppression: Participant['suppression']; consent_recorded_at: string | null }
const PAGE = 500
const kinds = [['event', 'events'], ['event_session', 'event_sessions'], ['form', 'forms']] as const
/** Only functions and column grants in the migrations. `saveFile` hands the export to the browser; the caller supplies it. */
export function createLivePeople(client: LiveClient, saveFile: (name: string, content: string) => void): PeopleService {
  const targets = async (signal: AbortSignal): Promise<ScopeTarget[]> => (await Promise.all(kinds.map(async ([kind, table]) =>
    (await rows<{ id: string; title: string }>(client.from(table).select('id,title'), signal)).map(row => ({ id: row.id, kind, label: row.title }))))).flat()
  return {
    officers: { origin: 'live', load: async signal => {
      await requirePermission(client, 'team.manage', signal)
      const [profiles, roles, grants, factors, labels] = await Promise.all([
        rows<ProfileRow>(client.from('user_profiles').select('id,email,full_name,campus_or_college,is_active'), signal),
        rows<RoleRow>(client.from('user_role_assignments').select('user_id,role'), signal),
        rows<GrantRow>(client.from('staff_resource_assignments').select('id,user_id,resource_type,resource_id'), signal),
        rows<{ user_id: string; enrolled: boolean }>(client.rpc('list_staff_mfa_status'), signal),
        targets(signal),
      ])
      const role = new Map(roles.map(row => [row.user_id, row.role])), label = new Map(labels.map(row => [row.id, row.label])), enrolled = new Map(factors.map(row => [row.user_id, row.enrolled]))
      const data = profiles.map(profile => ({
        id: profile.id, name: profile.full_name, email: profile.email, affiliation: profile.campus_or_college, role: role.get(profile.id) ?? null, active: profile.is_active, mfa: enrolled.has(profile.id) ? enrolled.get(profile.id) ? 'aal2' as const : 'aal1' as const : null,
        scopes: grants.filter(grant => grant.user_id === profile.id).map(grant => ({ id: grant.id, kind: grant.resource_type, resourceId: grant.resource_id, label: label.get(grant.resource_id) ?? 'Resource name unavailable' })),
      })).sort((a, b) => a.name.localeCompare(b.name))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    targets: { origin: 'live', load: async signal => { await requirePermission(client, 'team.manage', signal); const data = await targets(signal); return { status: data.length ? 'populated' : 'empty', data } } },
    invitations: { origin: 'live', load: async signal => {
      const data = (await rows<InvitationRow>(client.rpc('list_admin_invitations'), signal)).map(row => ({ id: row.id, email: row.email, name: row.invitee_name, role: row.assigned_role, expiresAt: row.expires_at, acceptedAt: row.accepted_at, revokedAt: row.revoked_at }))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    participants: { origin: 'live', load: async signal => {
      const found: ParticipantRow[] = []
      for (let after: string | null = null, more = true; more;) {
        const page: ParticipantRow[] = await rows<ParticipantRow>(client.rpc('list_participants', { p_after: after, p_limit: PAGE }), signal)
        found.push(...page); more = page.length === PAGE; after = page.at(-1)?.id ?? null
      }
      const data = found.map(row => ({ id: row.id, name: row.full_name, maskedEmail: row.masked_email, affiliation: row.campus_or_college, consent: row.consent, topics: { events: row.topics.events === true, news: row.topics.news === true, opportunities: row.topics.opportunities === true }, suppression: row.suppression, consentRecordedAt: row.consent_recorded_at })).sort((a, b) => a.name.localeCompare(b.name))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    setRole: { available: true, run: async ({ userId, role, reason }, signal) => { await read(client.rpc('set_staff_role', { p_user: userId, p_role: role, p_reason: reason }), signal) } },
    setActive: { available: true, run: async ({ userId, active }, signal) => { await read(client.rpc('set_staff_active', { p_user: userId, p_active: active }), signal) } },
    assignScope: { available: true, run: async ({ userId, kind, resourceId }, signal) => { await read(client.rpc('assign_staff_resource', { p_user: userId, p_type: kind, p_resource: resourceId }), signal) } },
    removeScope: { available: true, run: async ({ grantId }, signal) => { await read(client.rpc('remove_staff_resource', { p_assignment: grantId }), signal) } },
    // Creation and email delivery run together on the server. The invitation token never reaches this page.
    invite: { available: true, run: async ({ email, name, role }) => { await invoke(client, { action: 'create', email, name, role }) } },
    revokeInvitation: { available: true, run: async ({ id }, signal) => { await read(client.rpc('revoke_admin_invitation', { p_id: id }), signal) } },
    exportParticipants: { available: true, run: async (_, signal) => {
      const file = await read(client.rpc('export_opted_in_participants'), signal) as { count?: unknown; csv?: unknown } | null
      if (typeof file?.count !== 'number' || typeof file.csv !== 'string') throw new AdapterError('service', 'The service returned an unexpected response.')
      if (!file.count) throw new AdapterError('validation', 'No contact currently qualifies for export. No file was created.')
      if (!signal.aborted) saveFile(`participants-opted-in-${new Date().toISOString().slice(0, 10)}.csv`, file.csv)
    } },
  }
}

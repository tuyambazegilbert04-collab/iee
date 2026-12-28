// Fictional records only: generic labels and reserved example.org addresses. No branch officer, event or statistic is represented.
import { AdapterError } from '../admin/data/errors'
import type { ResourceStatus } from '../admin/data/resource'
import type { CollectionAdapter } from '../admin/data/resource'
import type { Operation } from '../admin/data/operation'
import type { AdminServices } from '../admin/AdminApp'
import type { Invitation, Officer, Participant, ScopeTarget } from '../admin/services/people'
import type { FormAction, FormDraft } from '../admin/services/forms'
import type { RecordSave } from '../admin/services/records'
import type { ErasureStatus, IdentitySettings, MediaPolicy, ProviderSnapshot } from '../admin/services/settings'
import { WORKING_BRANCH_IDENTITY as branch } from '../types/governance'
import type { StaffRole } from '../admin/auth/access'
import { createInstitutionalStore, publishSyntheticForm, saveSyntheticForm, saveSyntheticRecord, setSyntheticFormStatus, syntheticForms, syntheticRecords } from './syntheticInstitutional'
import { createOperationsStore, syntheticOperations } from './syntheticOperations'
import { overviewRecords } from './overviewFixtures'
const hour = 3_600_000, ago = (hours: number) => new Date(Date.now() - hours * hour).toISOString()
const targets: readonly ScopeTarget[] = [
  { id: 'event-1', kind: 'event', label: 'Sample technical workshop' }, { id: 'event-2', kind: 'event', label: 'Sample outreach day' }, { id: 'session-1', kind: 'event_session', label: 'Sample workshop, session 1' }, { id: 'form-1', kind: 'form', label: 'Sample interest form' },
]
const grant = (id: string, index: number) => ({ id, kind: targets[index].kind, resourceId: targets[index].id, label: targets[index].label })
export function createSyntheticStore() {
  return {
    officers: [
      { id: 'synthetic-ADMIN', name: 'Sample Admin Officer', email: 'admin@example.org', affiliation: 'Sample campus A', role: 'ADMIN', active: true, mfa: 'aal2', scopes: [] },
      { id: 'synthetic-APPROVER', name: 'Sample Approver Officer', email: 'approver@example.org', affiliation: 'Sample campus A', role: 'APPROVER', active: true, mfa: 'aal2', scopes: [grant('g1', 0)] },
      { id: 'synthetic-EDITOR', name: 'Sample Editor Officer', email: 'editor@example.org', affiliation: 'Sample campus B', role: 'EDITOR', active: true, mfa: 'aal1', scopes: [grant('g2', 3)] },
      { id: 'synthetic-COORDINATOR', name: 'Sample Coordinator Officer', email: 'coordinator@example.org', affiliation: 'Sample campus C', role: 'COORDINATOR', active: true, mfa: 'aal2', scopes: [grant('g3', 1), grant('g4', 2)] },
      { id: 'synthetic-VIEWER', name: 'Sample Viewer Officer', email: 'viewer@example.org', affiliation: null, role: 'VIEWER', active: false, mfa: null, scopes: [] },
    ] as Officer[],
    invitations: [
      { id: 'i1', name: 'Sample Invited Officer', email: 'invited@example.org', role: 'COORDINATOR', expiresAt: ago(-120), acceptedAt: null, revokedAt: null },
      { id: 'i2', name: 'Sample Late Officer', email: 'late@example.org', role: 'EDITOR', expiresAt: ago(48), acceptedAt: null, revokedAt: null },
      { id: 'i3', name: 'Sample Approver Officer', email: 'approver@example.org', role: 'APPROVER', expiresAt: ago(400), acceptedAt: ago(500), revokedAt: null },
      { id: 'i4', name: 'Sample Withdrawn Officer', email: 'withdrawn@example.org', role: 'VIEWER', expiresAt: ago(300), acceptedAt: null, revokedAt: ago(350) },
    ] as Invitation[],
    participants: [
      { id: 'p1', name: 'Sample Participant One', maskedEmail: 'o•••@example.org', affiliation: 'Sample campus A', consent: 'opted_in', topics: { events: true, news: true, opportunities: false }, suppression: null, consentRecordedAt: ago(900) },
      { id: 'p2', name: 'Sample Participant Two', maskedEmail: 't•••@example.org', affiliation: null, consent: 'none', topics: { events: false, news: false, opportunities: false }, suppression: null, consentRecordedAt: null },
      { id: 'p3', name: 'Sample Participant Three', maskedEmail: 'h•••@example.org', affiliation: 'Sample campus B', consent: 'opted_in', topics: { events: true, news: false, opportunities: false }, suppression: 'hard_bounce', consentRecordedAt: ago(700) },
      { id: 'p4', name: 'Sample Participant Four', maskedEmail: 'f•••@example.org', affiliation: 'Sample campus C', consent: 'pending_double_opt_in', topics: { events: true, news: false, opportunities: true }, suppression: null, consentRecordedAt: null },
    ] as Participant[],
    identity: { displayName: branch.fullName, shortName: branch.shortName, contactEmail: 'contact@example.org', revision: 2 } as IdentitySettings,
    policy: { previousVersions: 1, abandonedHours: 168, orphanCleanup: true, revision: 3 } as MediaPolicy,
    institutional: createInstitutionalStore(),
    operations: createOperationsStore(),
  }
}
const providers = (stale: boolean): ProviderSnapshot[] => [
  { provider: 'brevo', metrics: { emails_sent: 112 }, allowance: { emails_sent: 300 }, sync: 'ok', error: null, observedAt: ago(stale ? 60 : 2) },
  { provider: 'imagekit', metrics: { storage_mb: 1140 }, allowance: { storage_mb: 3000 }, sync: 'degraded', error: null, observedAt: ago(stale ? 60 : 2) },
  { provider: 'backups', metrics: {}, allowance: {}, sync: 'ok', error: null, observedAt: ago(stale ? 60 : 7) },
]
export interface SyntheticOptions { status: ResourceStatus; delay: number; reject: boolean; stale: boolean; gaps: boolean; role?: StaffRole; pause: (signal: AbortSignal, duration: number) => Promise<void>; onLoad: () => void; onSave: () => void }
export function createSyntheticServices(options: SyntheticOptions, data: ReturnType<typeof createSyntheticStore>): AdminServices {
  const { status, pause, delay } = options
  const adapter = <T,>(read: () => readonly T[]): CollectionAdapter<T> => ({ origin: 'synthetic', load: async signal => {
    options.onLoad(); await pause(signal, delay)
    if (status === 'error') throw new Error('Synthetic request failed')
    if (status === 'denied') throw new AdapterError('permission', 'Synthetic refusal')
    const found = status === 'populated' ? read() : []
    return { status: status === 'populated' && !found.length ? 'empty' : status, data: found }
  } })
  const write = <T, R = void>(apply: (input: T) => R): Operation<T, R> => ({ available: true, run: async (input, signal) => {
    options.onSave(); await pause(signal, delay + 60)
    if (options.reject) throw new AdapterError('conflict', 'Another change was being saved. Nothing was changed; try again.')
    return apply(input)
  } })
  const officer = (id: string, change: (value: Officer) => Partial<Officer>) => { data.officers = data.officers.map(value => value.id === id ? { ...value, ...change(value) } : value) }
  const people = {
    officers: adapter(() => data.officers), targets: adapter(() => targets), invitations: adapter(() => data.invitations), participants: adapter(() => data.participants),
    setRole: write<{ userId: string; role: Officer['role'] }>(({ userId, role }) => officer(userId, () => ({ role }))),
    setActive: write<{ userId: string; active: boolean }>(({ userId, active }) => officer(userId, () => ({ active }))),
    assignScope: write<{ userId: string; resourceId: string }>(({ userId, resourceId }) => {
      const index = targets.findIndex(item => item.id === resourceId)
      officer(userId, value => { if (value.scopes.some(scope => scope.resourceId === resourceId)) throw new AdapterError('conflict', 'A matching record already exists. Nothing was changed.'); return { scopes: [...value.scopes, grant(crypto.randomUUID(), index)] } })
    }),
    removeScope: write<{ grantId: string }>(({ grantId }) => { data.officers = data.officers.map(value => ({ ...value, scopes: value.scopes.filter(scope => scope.id !== grantId) })) }),
    invite: write<{ email: string; name: string; role: Invitation['role'] }>(input => {
      if (data.invitations.some(item => item.email === input.email && !item.acceptedAt && !item.revokedAt && Date.parse(item.expiresAt) > Date.now())) throw new AdapterError('conflict', 'A matching record already exists. Nothing was changed.')
      data.invitations = [{ ...input, id: crypto.randomUUID(), expiresAt: ago(-168), acceptedAt: null, revokedAt: null }, ...data.invitations]
    }),
    revokeInvitation: write<{ id: string }>(({ id }) => { data.invitations = data.invitations.map(item => item.id === id ? { ...item, revokedAt: ago(0) } : item) }),
    exportParticipants: write<{ audience: 'opted_in' }>(() => {}),
  }
  const settings = {
    identity: adapter(() => [data.identity]), policy: adapter(() => [data.policy]), providers: adapter(() => providers(options.stale)), erasure: adapter((): ErasureStatus[] => [{ isolated: false, prepared: 1, journaled: 0, applied: 2, oldestOpenAt: ago(20), lastAppliedAt: ago(300) }]),
    saveIdentity: write<IdentitySettings>(value => { data.identity = { ...value, revision: value.revision + 1 } }), savePolicy: write<MediaPolicy>(value => { data.policy = { ...value, revision: value.revision + 1 } }),
  }
  const overview = adapter(() => overviewRecords), store = data.institutional
  const publicSite = import.meta.env.VITE_PUBLIC_CONTENT_ENABLED === 'true'
  const history = (_kind: string, id: string) => adapter(() => store.history.filter(item => item.record === id))
  const website = { publicSite, records: adapter(() => syntheticRecords(store.website, options.role)), save: write((input: RecordSave) => saveSyntheticRecord(store, 'website', input)), history }
  const events = { publicSite, records: adapter(() => syntheticRecords(store.events, options.role)), save: write((input: RecordSave) => saveSyntheticRecord(store, 'events', input)), history }
  const forms = { forms: adapter(() => syntheticForms(store, options.role)), saveDraft: write((input: FormDraft) => saveSyntheticForm(store, input)), publish: write((input: { id: string; revision: number; privacyNotice: string }) => publishSyntheticForm(store, input)), setStatus: write((input: { id: string; revision: number; action: FormAction }) => setSyntheticFormStatus(store, input)) }
  const { attendance, submissions } = syntheticOperations(data.operations, { adapter, write, role: options.role, events: store.events })
  if (!options.gaps) return { overview, people, settings, website, events, forms, attendance, submissions }
  // How the screens present an operation whose backend is not connected. Every live operation is connected.
  const off = { available: false, reason: 'Not available yet: this operation has no connected backend.' } as const
  return { overview, website: { ...website, save: off }, events: { ...events, save: off }, forms: { ...forms, saveDraft: off, publish: off, setStatus: off },
    attendance: { ...attendance, saveSession: off, setStatus: off, allowLate: off, revokeCode: off, checkIn: off, correct: off, exportSession: off }, submissions: { ...submissions, saveReview: off, exportForm: off },
    people: { ...people, invite: off, revokeInvitation: off, removeScope: off, exportParticipants: off },
    settings: { ...settings, saveIdentity: off, savePolicy: off } }
}

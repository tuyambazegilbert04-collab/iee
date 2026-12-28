// Fictional sessions, attendance and submissions for the development harness. Generic labels and reserved example.org addresses only.
import type { StaffRole } from '../admin/auth/access'
import { AdapterError } from '../admin/data/errors'
import type { CollectionAdapter } from '../admin/data/resource'
import type { Operation } from '../admin/data/operation'
import { startFrom, templates } from '../admin/screens/forms/templates'
import type { AttendanceService, AttendanceStatus, CheckInForm, Correction, EventSession, Registration, RosterEntry, SessionCode, SessionStatus, SessionValues, WindowState } from '../admin/services/attendance'
import type { FormPurpose, FormSchema } from '../admin/services/forms'
import { fromKigali, toKigali } from '../admin/services/recordKinds'
import { QUEUE_PAGE } from '../admin/services/submissions'
import type { OpenedSubmission, ReviewStatus, SubmissionRow, SubmissionService } from '../admin/services/submissions'
import type { createInstitutionalStore } from './syntheticInstitutional'
const minute = 60_000, iso = (minutes: number) => new Date(Date.now() + minutes * minute).toISOString(), stamp = () => crypto.randomUUID(), conflict = (message: string) => new AdapterError('conflict', message)
interface Session { id: string; eventId: string; status: SessionStatus; values: SessionValues; lateUntil: string | null; revision: string }
interface Person extends Omit<RosterEntry, 'corrections' | 'submissionId' | 'maskedEmail'> { sessionId: string; email: string; submission: string | null }
interface Sent extends OpenedSubmission { formId: string; purpose: FormPurpose; event: string | null; reviewer: string | null }
const schemaOf = (purpose: FormPurpose): FormSchema => startFrom(templates.find(item => item.purpose === purpose)!).schema
const mask = (email: string) => `${email[0]}•••@${email.split('@')[1]}`
const session = (id: string, status: SessionStatus, title: string, opens: number, closes: number, more: Partial<Session> = {}): Session => { const at = toKigali(iso(opens + 30)), end = toKigali(iso(closes - 30)); return { id, eventId: 'event-1', status, lateUntil: null, revision: 'r1', ...more, values: { title, description: '', type: 'WORKSHOP', location: 'Sample hall', campus: 'Sample campus A', date: at.slice(0, 10), start: at.slice(11), end: end.slice(11), opens: toKigali(iso(opens)), closes: toKigali(iso(closes)), policy: 'hybrid_ticket_and_walkin', duplicates: 'prevent_by_email', formId: 'checkin-1', email: false } } }
const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']
const attendee = (n: number, sessionId: string, more: Partial<Person> = {}): Person => ({ id: `${sessionId}-a${n}`, sessionId, name: `Sample Participant ${names[n]}`, email: `participant${n}@example.org`, assurance: 'officer_verified', status: 'present', source: 'officer_manual', registered: n % 2 === 0, at: iso(-40 + n), redacted: false, submission: null, ...more })
const sent = (id: string, purpose: FormPurpose, n: number, status: ReviewStatus, more: Partial<Sent> = {}): Sent => ({ id, formId: `form-${purpose}`, purpose, formTitle: `Sample ${purpose.replaceAll('_', ' ')} form`, version: 1, schema: schemaOf(purpose), answers: { full_name: `Sample Participant ${names[n]}`, email: `participant${n}@example.org`, college: 'CST (Science and Technology)', message: 'A sample message.\nWith a second line.' }, name: `Sample Participant ${names[n]}`, email: `participant${n}@example.org`, status, reviewerId: null, reviewer: null, notes: '', submittedAt: iso(-1440 * (n + 1)), keepUntil: iso(1440 * 300), redacted: false, link: null, event: null, revision: stamp(), timeline: [{ at: iso(-1440 * (n + 1)), role: null, action: 'form_submitted', detail: {} }], ...more })
export function createOperationsStore() {
  return {
    forms: [{ id: 'checkin-1', title: 'Sample session check-in', version: 1, schema: schemaOf('session_attendance'), singleUse: false, sessions: 5, confirmationReady: false }, { id: 'checkin-2', title: 'Sample single-use check-in', version: 1, schema: schemaOf('session_attendance'), singleUse: true, sessions: 1, confirmationReady: false }] as CheckInForm[],
    sessions: [
      session('session-1', 'open', 'Sample morning workshop with a longer descriptive title for layout checks', -60, 90), session('session-2', 'closed', 'Sample session closed early', -90, 60), session('session-3', 'scheduled', 'Sample session waiting to open', -10, 120),
      session('session-4', 'draft', 'Sample draft session', 1440, 1620), session('session-5', 'closed', 'Sample finished session', -3000, -2800), session('session-6', 'archived', 'Sample archived session', -9000, -8800), session('session-7', 'open', 'Sample session at another event', -60, 90, { eventId: 'event-3' }),
    ],
    people: [
      attendee(0, 'session-1', { source: 'public_qr', assurance: 'ticket_verified', submission: 'sub-7' }), attendee(1, 'session-1', { source: 'public_qr', assurance: 'self_asserted_walkin' }), attendee(2, 'session-1', { source: 'public_qr', assurance: 'email_otp_verified' }), attendee(3, 'session-1'),
      attendee(4, 'session-1', { status: 'excused' }), attendee(5, 'session-1', { status: 'voided' }), attendee(6, 'session-1', { redacted: true, name: null }), attendee(0, 'session-2'), attendee(1, 'session-5'),
    ],
    corrections: [{ id: 'c1', attendanceId: 'session-1-a5', type: 'status_void', reason: 'Sample duplicate entry at the door.', role: 'ADMIN', at: iso(-20) }, { id: 'c2', attendanceId: 'session-1-a3', type: 'manual_insert', reason: 'Sample door check-in by an officer.', role: 'COORDINATOR', at: iso(-37) }] as Correction[],
    codes: [{ id: 'code-2', sessionId: 'session-1', createdAt: iso(-50), expiresAt: iso(80), revokedAt: null, reason: null, state: 'active' }, { id: 'code-1', sessionId: 'session-1', createdAt: iso(-70), expiresAt: iso(80), revokedAt: iso(-50), reason: 'Replaced', state: 'revoked' }] as (SessionCode & { sessionId: string })[],
    registrations: [0, 2, 4, 6].map((n): Registration => ({ id: `reg-${n}`, name: n === 6 ? null : `Sample Participant ${names[n]}`, maskedEmail: n === 6 ? null : 'p•••@example.org', ticket: n === 6 ? null : `SAMPLE${n}`, status: n === 4 ? 'cancelled' : 'confirmed', attended: n < 4, redacted: n === 6 })),
    submissions: [sent('sub-1', 'project_submission', 0, 'received'), sent('sub-2', 'contact_inquiry', 1, 'under_review', { reviewerId: 'synthetic-ADMIN', reviewer: 'Sample Admin Officer', notes: 'Sample private note.' }), sent('sub-3', 'volunteer_application', 2, 'accepted'), sent('sub-4', 'contact_inquiry', 3, 'spam_quarantined'), sent('sub-5', 'contact_inquiry', 4, 'resolved', { redacted: true }), sent('sub-6', 'event_registration', 5, 'received', { link: 'registration', event: 'Sample technical workshop' }), sent('sub-7', 'session_attendance', 6, 'received', { link: 'attendance', event: 'Sample technical workshop' })],
  }
}
type Store = ReturnType<typeof createOperationsStore>
const time = (local: string) => Date.parse(fromKigali(local)!)
function stateOf({ status, values, lateUntil }: Session): WindowState {
  const now = Date.now(), closes = time(values.closes), end = Math.max(closes, lateUntil ? Date.parse(lateUntil) : 0)
  if (status === 'draft' || status === 'archived' || status === 'closed') return status
  if (now < time(values.opens)) return 'upcoming'
  if (now > end) return 'ended'
  return status === 'scheduled' ? 'awaiting_officer' : now > closes ? 'extended' : end - now <= 15 * minute ? 'closing_soon' : 'open'
}
interface Tools { adapter: <T>(read: () => readonly T[]) => CollectionAdapter<T>; write: <T, R = void>(apply: (input: T) => R) => Operation<T, R>; role?: StaffRole; events: ReturnType<typeof createInstitutionalStore>['events'] }
export function syntheticOperations(store: Store, { adapter, write, role, events }: Tools): { attendance: AttendanceService; submissions: SubmissionService } {
  const override = role === 'ADMIN' || role === 'APPROVER' || role === undefined, checker = role !== 'VIEWER'
  const find = (id: string, revision?: string) => { const found = store.sessions.find(item => item.id === id); if (!found || (revision !== undefined && found.revision !== revision)) throw conflict('Someone else changed this session after you opened it. Nothing was saved. Load the current version, then make your change again.'); return found }
  const change = (id: string, next: Partial<Session>) => { store.sessions = store.sessions.map(item => item.id === id ? { ...item, ...next, revision: stamp() } : item) }
  const people = (id: string) => store.people.filter(item => item.sessionId === id)
  const view = (item: Session): EventSession => { const list = people(item.id), present = list.filter(person => person.status === 'present'); return { id: item.id, eventId: item.eventId, status: item.status, state: stateOf(item), values: item.values, opensAt: new Date(time(item.values.opens)).toISOString(), closesAt: new Date(time(item.values.closes)).toISOString(), lateUntil: item.lateUntil, revision: item.revision, canEdit: checker, canCheckIn: checker, canOverride: override, attended: list.length > 0, present: present.length, registered: 3, selfReported: present.filter(person => person.assurance === 'self_asserted_walkin').length, exportable: override ? list.filter(person => !person.redacted).length : null } }
  const row = (item: Sent): SubmissionRow => ({ id: item.id, formId: item.formId, formTitle: item.formTitle, purpose: item.purpose, version: item.version, event: item.event, link: item.link, status: item.status, submittedAt: item.submittedAt, keepUntil: item.keepUntil, redacted: item.redacted, assigned: item.reviewerId === null ? 'none' : item.reviewerId === `synthetic-${role}` ? 'self' : 'other', reviewer: item.reviewer, name: override && !item.redacted ? item.name : null, maskedEmail: override && item.email ? mask(item.email) : null, total: 0 })
  const answers = (id: string) => adapter(() => store.submissions.filter(item => item.id === id)), reach = () => store.submissions.filter(item => override || item.link !== null), reviewers = [{ id: 'synthetic-ADMIN', name: 'Sample Admin Officer', role: 'ADMIN' }, { id: 'synthetic-APPROVER', name: 'Sample Approver Officer', role: 'APPROVER' }]
  return {
    attendance: {
      events: adapter(() => events.filter(item => item.values.temporal_kind === 'scheduled').map(item => ({ id: item.id, title: String(item.values.title), startsAt: fromKigali(String(item.values.starts_at)), active: item.status !== 'archived' }))),
      forms: adapter(() => store.forms), sessions: id => adapter(() => store.sessions.filter(item => item.eventId === id).map(view)), codes: id => adapter(() => store.codes.filter(item => item.sessionId === id)),
      roster: id => adapter(() => people(id).map((item): RosterEntry => ({ ...item, maskedEmail: item.redacted ? null : mask(item.email), corrections: store.corrections.filter(entry => entry.attendanceId === item.id).length, submissionId: override ? item.submission : null }))),
      registrations: () => adapter(() => store.registrations), corrections: () => adapter(() => store.corrections), answers,
      saveSession: write(({ id, eventId, revision, values }) => { if (revision === null) store.sessions = [...store.sessions, { id, eventId, status: 'draft', values, lateUntil: null, revision: stamp() }]; else { find(id, revision); change(id, { values }) } }),
      setStatus: write(({ id, revision, status }) => { find(id, revision); change(id, { status, ...(status === 'closed' || status === 'archived' ? { lateUntil: null } : {}) }); if (status !== 'open' && status !== 'scheduled') store.codes = store.codes.map(code => code.sessionId === id && code.state === 'active' ? { ...code, state: 'revoked', revokedAt: iso(0), reason: `Session ${status}` } : code) }),
      allowLate: write(({ id, revision, minutes }) => { find(id, revision); change(id, { status: 'open', lateUntil: iso(minutes) }) }),
      revokeCode: write(({ id }) => { store.codes = store.codes.map(code => code.id === id ? { ...code, state: 'revoked', revokedAt: iso(0) } : code) }),
      checkIn: write(({ sessionId, answers: given, reason }) => {
        const email = String(given.email).toLowerCase(); if (people(sessionId).some(item => item.email === email && item.status === 'present')) throw conflict('This email address is already recorded as present in this session. Nothing was changed.')
        const id = stamp(); store.people = [...store.people, { ...attendee(0, sessionId), id, name: String(given.full_name), email, registered: false, at: iso(0) }]; store.corrections = [{ id: stamp(), attendanceId: id, type: 'manual_insert', reason, role: role ?? null, at: iso(0) }, ...store.corrections]
      }),
      correct: write(({ id, status, reason }: { id: string; status: AttendanceStatus; reason: string }) => { store.people = store.people.map(item => item.id === id ? { ...item, status } : item); store.corrections = [{ id: stamp(), attendanceId: id, type: status === 'voided' ? 'status_void' : 'status_restore', reason, role: role ?? null, at: iso(0) }, ...store.corrections] }),
      exportSession: write(({ sessionId }) => people(sessionId).filter(item => !item.redacted).length),
    },
    submissions: {
      forms: adapter(() => [...new Set(reach().map(item => item.formId))].map(id => { const list = reach().filter(item => item.formId === id); return { id, title: list[0].formTitle, purpose: list[0].purpose, status: 'published' as const, received: list.length, open: list.filter(item => !item.link && !item.redacted && ['received', 'under_review'].includes(item.status)).length } })),
      reviewers: adapter(() => reviewers), open: answers,
      queue: ({ formId, status, search, offset }) => adapter(() => { const found = reach().map(row).filter(item => (!formId || item.formId === formId) && (!status || item.status === status) && (!search || (item.name ?? '').toLowerCase().includes(search.trim().toLowerCase()))); return found.slice(offset, offset + QUEUE_PAGE).map(item => ({ ...item, total: found.length })) }),
      saveReview: write(({ id, revision, status, reviewerId, notes }) => {
        const found = store.submissions.find(item => item.id === id); if (found?.revision !== revision) throw conflict('Someone else changed this submission after you opened it. Nothing was saved. Load the current version, then make your change again.')
        store.submissions = store.submissions.map(item => item.id === id ? { ...item, status, reviewerId, reviewer: reviewers.find(person => person.id === reviewerId)?.name ?? null, notes, revision: stamp(), timeline: [{ at: iso(0), role: role ?? null, action: 'submission.reviewed', detail: { from: item.status, to: status, reviewer_changed: reviewerId !== item.reviewerId, notes_changed: notes !== item.notes } }, ...item.timeline] } : item)
      }),
      exportForm: write(({ formId, status }) => store.submissions.filter(item => item.formId === formId && !item.redacted && (status ? item.status === status : item.status !== 'spam_quarantined')).length),
    },
  }
}

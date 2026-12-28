import { AdapterError } from '../data/errors'
import type { AttendanceEvent, AttendanceService, CheckInForm, Correction, EventSession, Registration, RosterEntry, SessionCode, SessionValues } from '../services/attendance'
import type { FormSchema } from '../services/forms'
import { fromKigali, toKigali } from '../services/recordKinds'
import type { LiveClient, LiveQuery } from './client'
import { knownReader } from './known'
import { createSubmissionReader } from './submissions'
const { read, rows } = knownReader([
  ['SESSION_CHANGED', 'conflict', 'Someone else changed this session after you opened it. Nothing was saved. Load the current version, then make your change again.'],
  ['SESSION_VALUES_INVALID', 'validation', 'The server rejected these session details. Nothing was changed.'],
  ['SESSION_EVENT_INVALID', 'validation', 'Sessions can be added only to a dated event that is not archived. Nothing was changed.'],
  ['SESSION_WINDOW_INVALID', 'validation', 'The end must be after the start, and check-in must close after it opens, within 7 days. Nothing was changed.'],
  ['SESSION_POLICY_LOCKED', 'conflict', 'The check-in policy, duplicate rule and form are fixed once check-in has opened or anyone has attended. Nothing was changed.'],
  ['SESSION_FORM_INVALID', 'validation', 'The check-in form must be a published attendance form that is still open. Nothing was changed.'],
  ['SESSION_FORM_SINGLE_USE', 'validation', 'This form accepts one response per email address and another session already uses it. Choose a different form. Nothing was changed.'],
  ['SESSION_EMAIL_UNAVAILABLE', 'validation', 'Confirmation emails are not available for this form yet. Nothing was changed.'],
  ['SESSION_WINDOW_ENDED', 'validation', 'The closing time has passed. Set a later closing time, or allow late check-in. Nothing was changed.'],
  ['SESSION_EXTENSION_INVALID', 'validation', 'Late check-in needs 1 to 60 minutes and a reason of 10 to 500 characters. Nothing was changed.'],
  ['SESSION_STATE_INVALID', 'conflict', 'The session is no longer in a state that allows this. Load the current version and check it.'],
  ['ATTENDANCE_SCOPE_DENIED', 'permission', 'This needs an Admin, or an Approver assigned to this event or session. Nothing was changed.'],
  ['ATTENDANCE_OVERRIDE_DENIED', 'permission', 'Check-in is not open now. An Admin or Approver with verified MFA can still record this person. Nothing was saved.'],
  ['MANUAL_ATTENDANCE_DENIED', 'permission', 'You are not assigned to check people in for this session. Nothing was saved.'],
  ['MANUAL_REASON_REQUIRED', 'validation', 'Give a reason of 10 to 500 characters. Nothing was saved.'],
  ['REGISTRATION_REQUIRED', 'validation', 'This session accepts confirmed registrations only, and this email address has none. Nothing was saved.'],
  ['ATTENDANCE_UNAVAILABLE', 'conflict', 'This session is archived, so nobody can be checked in. Nothing was saved.'],
  ['IDEMPOTENCY_PAYLOAD_MISMATCH', 'conflict', 'An earlier attempt from this window was already saved with different details. Close it, reload the roster and check the entry.'],
  ['FORM_RESPONSE_INVALID', 'validation', 'The server rejected these answers, or the form is no longer accepting responses. Nothing was saved.'],
  ['FORM_CAPACITY_REACHED', 'conflict', 'The check-in form has reached its response limit. Nothing was saved.'],
  ['FORM_DUPLICATE', 'conflict', 'This email address has already answered this check-in form. Nothing was saved.'],
  ['attendance_unique_active_email_idx', 'conflict', 'This email address is already recorded as present in this session. Nothing was changed.'],
  ['attendance_unique_active_phone_idx', 'conflict', 'This telephone number is already recorded as present in this session. Nothing was changed.'],
  ['CORRECTION_INVALID', 'validation', 'Choose a status and give a reason of 10 to 500 characters. Nothing was changed.'],
  ['CORRECTION_RETRY_READ_COMMITTED', 'conflict', 'Another change was being saved. Nothing was changed; try again.'],
  ['ATTENDANCE_NOT_FOUND', 'conflict', 'This attendance record no longer exists. Reload the roster.'],
])
/** A refused export answers normally, so that the server can keep the attempt in the audit log. */
const refusals: Record<string, [AdapterError['kind'], string]> = {
  mfa: ['mfa', 'Verify with your authenticator app, then try again. No file was created and the attempt was recorded.'],
  denied: ['permission', 'You cannot export this session’s attendance. No file was created and the attempt was recorded.'],
  too_large: ['validation', 'This session has more than 5,000 records, so it cannot be exported in one file. No file was created and the attempt was recorded.'],
}
interface SessionRow { id: string; event_id: string; title: string; description: string | null; session_type: string; checkin_status: EventSession['status']; location: string; host_campus: string | null; session_date: string; start_time: string; end_time: string; attendance_opens_at: string; attendance_closes_at: string; attendance_override_until: string | null; checkin_policy: string; duplicate_policy: string; checkin_form_id: string; send_confirmation_email: boolean; revision: string; window_state: EventSession['state']; can_edit: boolean; can_checkin: boolean; can_override: boolean; policy_locked: boolean; present_count: number; registration_count: number; self_asserted_count: number; exportable_count: number | null }
interface RosterRow { id: string; full_name: string | null; masked_email: string | null; assurance: RosterEntry['assurance']; status: RosterEntry['status']; source: RosterEntry['source']; registered: boolean; checked_in_at: string; redacted: boolean; corrections: number; submission_id: string | null }
interface RegistrationRow { id: string; full_name: string | null; masked_email: string | null; ticket_reference: string | null; status: Registration['status']; attended: boolean; redacted: boolean }
const PAGE = 500
const collection = <T>(load: (signal: AbortSignal) => Promise<T[]>) => ({ origin: 'live' as const, load: async (signal: AbortSignal) => { const data = await load(signal); return { status: data.length ? 'populated' as const : 'empty' as const, data } } })
async function pages<T extends { id: string }>(query: (after: string | null) => LiveQuery, signal: AbortSignal) {
  const found: T[] = []
  for (let after: string | null = null, more = true; more;) {
    const page: T[] = await rows<T>(query(after), signal)
    found.push(...page); more = page.length === PAGE; after = page.at(-1)?.id ?? null
  }
  return found
}
const stored = (values: SessionValues) => ({ title: values.title.trim(), description: values.description.trim(), session_type: values.type, location: values.location.trim(), host_campus: values.campus.trim() || null, session_date: values.date, start_time: values.start, end_time: values.end, attendance_opens_at: fromKigali(values.opens), attendance_closes_at: fromKigali(values.closes), checkin_policy: values.policy, duplicate_policy: values.duplicates, checkin_form_id: values.formId, send_confirmation_email: values.email })
export function createLiveAttendance(client: LiveClient, saveFile: (name: string, content: string) => void): AttendanceService {
  return {
    events: collection(async signal => {
      const [events, sessions] = await Promise.all([
        rows<{ id: string; title: string; starts_at: string | null; publication_status: string }>(client.from('events').select('id,title,starts_at,publication_status'), signal),
        rows<{ event_id: string | null; title: string }>(client.from('event_sessions').select('event_id,title'), signal),
      ])
      const known = new Set(events.map(row => row.id)), found = events.filter(row => row.starts_at !== null).map((row): AttendanceEvent => ({ id: row.id, title: row.title, startsAt: row.starts_at, active: row.publication_status !== 'archived' }))
      // An officer assigned to one session may not see its event, but still needs to reach the session.
      for (const row of sessions) if (row.event_id && !known.has(row.event_id)) { known.add(row.event_id); found.push({ id: row.event_id, title: `Event of “${row.title}”`, startsAt: null, active: false }) }
      return found
    }),
    forms: collection(async signal => (await rows<{ id: string; title: string; version: number; schema_json: FormSchema; duplicate_policy: string; sessions_using: number; confirmation_ready: boolean }>(client.rpc('list_checkin_forms'), signal)).map((row): CheckInForm => ({ id: row.id, title: row.title, version: row.version, schema: { ...row.schema_json, sections: row.schema_json.sections ?? [] }, singleUse: row.duplicate_policy === 'one_per_email', sessions: row.sessions_using, confirmationReady: row.confirmation_ready }))),
    sessions: eventId => collection(async signal => (await rows<SessionRow>(client.rpc('list_event_sessions', { p_event: eventId }), signal)).map((row): EventSession => ({
      id: row.id, eventId: row.event_id, status: row.checkin_status, state: row.window_state, opensAt: row.attendance_opens_at, closesAt: row.attendance_closes_at, lateUntil: row.attendance_override_until, revision: row.revision,
      values: { title: row.title, description: row.description ?? '', type: row.session_type, location: row.location, campus: row.host_campus ?? '', date: row.session_date, start: row.start_time.slice(0, 5), end: row.end_time.slice(0, 5), opens: toKigali(row.attendance_opens_at), closes: toKigali(row.attendance_closes_at), policy: row.checkin_policy, duplicates: row.duplicate_policy, formId: row.checkin_form_id, email: row.send_confirmation_email },
      canEdit: row.can_edit === true, canCheckIn: row.can_checkin === true, canOverride: row.can_override === true, attended: row.policy_locked === true, present: row.present_count, registered: row.registration_count, selfReported: row.self_asserted_count, exportable: row.exportable_count,
    }))),
    codes: sessionId => collection(async signal => (await rows<{ id: string; created_at: string; expires_at: string; revoked_at: string | null; revoke_reason: string | null; state: SessionCode['state'] }>(client.rpc('list_session_qr', { p_session: sessionId }), signal)).map((row): SessionCode => ({ id: row.id, createdAt: row.created_at, expiresAt: row.expires_at, revokedAt: row.revoked_at, reason: row.revoke_reason, state: row.state }))),
    roster: sessionId => collection(async signal => (await pages<RosterRow>(after => client.rpc('list_session_roster', { p_session: sessionId, p_after: after, p_limit: PAGE }), signal)).map((row): RosterEntry => ({ id: row.id, name: row.full_name, maskedEmail: row.masked_email, assurance: row.assurance, status: row.status, source: row.source, registered: row.registered, at: row.checked_in_at, redacted: row.redacted, corrections: row.corrections, submissionId: row.submission_id })).sort((a, b) => b.at.localeCompare(a.at))),
    registrations: sessionId => collection(async signal => (await pages<RegistrationRow>(after => client.rpc('list_session_registrations', { p_session: sessionId, p_after: after, p_limit: PAGE }), signal)).map((row): Registration => ({ id: row.id, name: row.full_name, maskedEmail: row.masked_email, ticket: row.ticket_reference, status: row.status, attended: row.attended, redacted: row.redacted })).sort((a, b) => (a.name ?? '\uffff').localeCompare(b.name ?? '\uffff'))),
    corrections: sessionId => collection(async signal => (await rows<{ id: string; attendance_id: string; correction_type: string; reason: string; actor_role: string | null; created_at: string }>(client.rpc('list_attendance_corrections', { p_session: sessionId }), signal)).map((row): Correction => ({ id: row.id, attendanceId: row.attendance_id, type: row.correction_type, reason: row.reason, role: row.actor_role, at: row.created_at }))),
    answers: createSubmissionReader(client),
    saveSession: { available: true, run: async ({ id, eventId, revision, values }, signal) => { await read(client.rpc('save_event_session', { p_id: id, p_event: eventId, p_revision: revision, p_values: stored(values) }), signal) } },
    setStatus: { available: true, run: async ({ id, revision, status }, signal) => { await read(client.rpc('set_session_status', { p_id: id, p_revision: revision, p_status: status }), signal) } },
    allowLate: { available: true, run: async ({ id, revision, minutes, reason }, signal) => { await read(client.rpc('extend_session_window', { p_id: id, p_revision: revision, p_minutes: minutes, p_reason: reason }), signal) } },
    revokeCode: { available: true, run: async ({ id }, signal) => { await read(client.rpc('op_revoke_qr', { p_id: id }), signal) } },
    checkIn: { available: true, run: async ({ sessionId, answers, key, reason }, signal) => { await read(client.rpc('op_record_manual_attendance', { p_session: sessionId, p_answers: answers, p_idempotency: key, p_reason: reason }), signal) } },
    correct: { available: true, run: async ({ id, status, reason }, signal) => { await read(client.rpc('op_correct_attendance', { p_id: id, p_status: status, p_reason: reason }), signal) } },
    exportSession: { available: true, run: async ({ sessionId, date }, signal) => {
      const file = await read(client.rpc('export_session_attendance', { p_session: sessionId }), signal) as { refused?: unknown; count?: unknown; csv?: unknown } | null
      if (typeof file?.refused === 'string') throw new AdapterError(...(refusals[file.refused] ?? refusals.denied))
      if (typeof file?.count !== 'number' || typeof file.csv !== 'string') throw new AdapterError('service', 'The service returned an unexpected response.')
      if (file.count && !signal.aborted) saveFile(`session-attendance-${date}.csv`, file.csv)
      return file.count
    } },
  }
}

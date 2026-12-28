import type { FormSchema } from '../../services/forms'
import type { Assurance, AttendanceEvent, AttendanceStatus, CheckInForm, EventSession, Registration, SessionStatus, SessionValues, WindowState } from '../../services/attendance'
import { fromKigali, toKigali } from '../../services/recordKinds'
import type { Problem } from '../../components/OperationForm'
import { isShown, isText } from '../forms/rules'
import type { Answer } from '../forms/rules'
type Tone = 'live' | 'info' | 'warning' | 'off'
const format = (options: Intl.DateTimeFormatOptions) => { const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'Africa/Kigali' }); return (iso: string) => formatter.format(new Date(iso)) }
/** All times are shown in Africa/Kigali, whatever the officer's device uses. */
export const clock = format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), day = format({ day: 'numeric', month: 'short', year: 'numeric' }), moment = (iso: string) => `${day(iso)}, ${clock(iso)}`
export const dateText = (date: string) => day(`${date}T12:00:00Z`)
export const stateLabels: Record<WindowState, string> = { draft: 'Draft', upcoming: 'Upcoming', awaiting_officer: 'Waiting for an officer to open', open: 'Open', closing_soon: 'Closing soon', extended: 'Late check-in open', ended: 'Ended', closed: 'Closed', archived: 'Archived' }
export const stateTones: Record<WindowState, Tone> = { draft: 'off', upcoming: 'info', awaiting_officer: 'warning', open: 'live', closing_soon: 'warning', extended: 'warning', ended: 'info', closed: 'info', archived: 'off' }
export const sessionTypes: Record<string, string> = { WORKSHOP: 'Workshop', SEMINAR: 'Seminar', SYMPOSIUM: 'Symposium', INDUSTRIAL_VISIT: 'Industrial visit', CAMPUS_FORUM: 'Campus forum', GENERAL_MEETING: 'General meeting', STUDY_GROUP: 'Study group', COMPETITION: 'Competition', WEBINAR: 'Webinar', OTHER: 'Other' }
export const policies: Record<string, string> = { hybrid_ticket_and_walkin: 'Registered participants or walk-ins', open_walkin: 'Open to walk-ins', registered_ticket_required: 'Confirmed event registration required' }
export const duplicateRules: Record<string, string> = { prevent_by_email: 'One check-in per email address', prevent_by_email_and_phone: 'One check-in per email address and telephone number' }
/** None of these claims that an officer or the system proved who a person is, or that they were in the room. */
export const assuranceLabels: Record<Assurance, string> = { ticket_verified: 'Personal pass checked', email_otp_verified: 'Email code checked', officer_verified: 'Recorded by an officer', self_asserted_walkin: 'Self-reported, not checked' }
export const attendanceLabels: Record<AttendanceStatus, string> = { present: 'Present', excused: 'Excused', voided: 'Voided' }
export const attendanceTones: Record<AttendanceStatus, Tone> = { present: 'live', excused: 'info', voided: 'off' }
export const registrationLabels: Record<Registration['status'], string> = { confirmed: 'Confirmed', waitlisted: 'Waitlisted', cancelled: 'Cancelled', declined: 'Declined' }
export const correctionLabels: Record<string, string> = { manual_insert: 'Checked in by an officer', status_void: 'Marked as voided', status_restore: 'Status corrected', field_edit: 'Details corrected', retention_redaction: 'Personal details erased' }
export const isOpen = (state: WindowState) => state === 'open' || state === 'closing_soon' || state === 'extended'
/** Shown as soon as late check-in is allowed, not only once the normal closing time has passed. */
export const openUntil = (session: Pick<EventSession, 'state' | 'lateUntil' | 'closesAt'>) => session.lateUntil && isOpen(session.state) && Date.parse(session.lateUntil) > Date.parse(session.closesAt) ? `Open until ${clock(session.lateUntil)}` : null
export type SessionAction = 'edit' | 'schedule' | 'open' | 'unschedule' | 'close' | 'late' | 'archive'
/** What this officer can ask for now. The server decides again. The top buttons and the row menu both use this list. */
export function sessionActions(session: EventSession, now: number): SessionAction[] {
  const { status, state, canEdit } = session, actions: SessionAction[] = [], ended = Date.parse(session.closesAt) <= now
  if (canEdit) {
    if ((status === 'draft' || status === 'scheduled' || status === 'closed') && !ended) actions.push('open')
    if (status === 'open') actions.push('close')
    if (status === 'draft' && !ended) actions.push('schedule')
  }
  if (session.canOverride && (status === 'open' || status === 'closed') && Date.parse(session.opensAt) <= now) actions.push('late')
  if (canEdit) {
    if (status === 'scheduled') actions.push('unschedule')
    if (state !== 'archived') actions.push('edit')
    if (status === 'draft' || status === 'scheduled' || status === 'closed') actions.push('archive')
  }
  return actions
}
export const rulesLocked = (session: EventSession | null) => session !== null && (session.attended || (session.status !== 'draft' && session.status !== 'scheduled'))
/** Outside the window only officers with attendance.override may record somebody. */
export const mayCheckIn = (session: EventSession, override: boolean) => session.canCheckIn && session.state !== 'archived' && ((session.status === 'open' && isOpen(session.state)) || override)
export const lateMinutes = [5, 10, 15, 30, 60] as const
export function lateProblem(session: EventSession, minutes: number, now: number) {
  return now + minutes * 60_000 <= Date.parse(session.closesAt) ? session.status === 'open' ? `Check-in already runs until ${clock(session.closesAt)}. Choose a longer duration.` : `The normal closing time, ${clock(session.closesAt)}, has not passed. Choose a longer duration, or open check-in again instead.` : null
}
/** The session an officer most likely needs: open now, then next to open, then the latest one. */
export function defaultSession(sessions: readonly EventSession[]) {
  const order: WindowState[] = ['open', 'closing_soon', 'extended', 'awaiting_officer', 'upcoming', 'draft']
  for (const state of order) { const found = sessions.find(session => session.state === state); if (found) return found }
  return sessions.filter(session => session.state !== 'archived').at(-1) ?? sessions[0] ?? null
}
/** The event closest to now, in the past or the future. */
export const defaultEvent = (events: readonly AttendanceEvent[], now: number) => [...events].filter(event => event.active || event.startsAt === null).sort((a, b) => Math.abs(Date.parse(a.startsAt ?? '') - now || 0) - Math.abs(Date.parse(b.startsAt ?? '') - now || 0))[0] ?? events[0] ?? null
const shift = (local: string, minutes: number) => toKigali(new Date(Date.parse(fromKigali(local)!) + minutes * 60_000).toISOString())
/** A new session suggests today, one hour from now, with check-in 30 minutes either side. */
export function newSession(now: number, forms: readonly CheckInForm[]): SessionValues {
  const today = toKigali(new Date(now).toISOString()).slice(0, 10), hour = Math.min(21, Number(clock(new Date(now).toISOString()).slice(0, 2)) + 1), at = (value: number) => `${String(value).padStart(2, '0')}:00`
  const start = at(hour), end = at(hour + 2 > 23 ? 23 : hour + 2)
  return { title: '', description: '', type: 'WORKSHOP', location: '', campus: '', date: today, start, end, opens: shift(`${today}T${start}`, -30), closes: shift(`${today}T${end}`, 30), policy: 'hybrid_ticket_and_walkin', duplicates: 'prevent_by_email', formId: forms.find(form => !form.singleUse || form.sessions === 0)?.id ?? '', email: false }
}
/** Moves the check-in window with the schedule until the officer sets it. */
export const suggestedWindow = ({ date, start, end }: SessionValues) => date && start && end ? { opens: shift(`${date}T${start}`, -30), closes: shift(`${date}T${end}`, 30) } : null
const spell = (minutes: number) => [[Math.floor(minutes / 1440), 'day'], [Math.floor(minutes / 60) % 24, 'hour'], [minutes % 60, 'minute']].filter(([count]) => count).map(([count, unit]) => `${count} ${unit}${count === 1 ? '' : 's'}`).join(' ')
const LONG = 120
/** Check-in times that are allowed but do not fit the session. They never block saving. Closing early is not listed: some sessions stop check-in on purpose. */
export function windowWarnings({ date, start, end, opens, closes }: Pick<SessionValues, 'date' | 'start' | 'end' | 'opens' | 'closes'>): string[] {
  const at = (local: string) => Date.parse(fromKigali(local) ?? '') / 60_000, from = at(date && start && `${date}T${start}`), to = at(date && end && `${date}T${end}`), opening = at(opens), closing = at(closes)
  // Missing or reversed times are errors, which sessionProblems reports.
  if (!(from < to && opening < closing)) return []
  const say = (local: string) => local.slice(0, 10) === date ? `at ${local.slice(11, 16)}` : `on ${dateText(local.slice(0, 10))} at ${local.slice(11, 16)}`
  if (closing <= from) return [`Check-in closes ${say(closes)}, before the session starts at ${start}.`]
  if (opening >= to) return [`Check-in opens ${say(opens)}, after the session ends at ${end}.`]
  return [...(opening > from ? [`Check-in opens ${say(opens)}, ${spell(opening - from)} after the session starts at ${start}.`] : from - opening > LONG ? [`Check-in opens ${say(opens)}, ${spell(from - opening)} before the session starts at ${start}.`] : []),
    ...(closing - to > LONG ? [`Check-in stays open until ${say(closes).replace(/^(at|on) /, '')}, ${spell(closing - to)} after the session ends at ${end}.`] : [])]
}
/** The check-in window with a date wherever it is not the session's own day. */
export function windowText({ values: { date }, opensAt, closesAt }: Pick<EventSession, 'values' | 'opensAt' | 'closesAt'>) {
  const from = day(opensAt), first = from === dateText(date) ? clock(opensAt) : moment(opensAt)
  return day(closesAt) === from ? `${first}–${clock(closesAt)}` : `${first} to ${moment(closesAt)}`
}
const length = (value: string) => [...value.trim()].length, WEEK = 7 * 86_400_000
export function sessionProblems(values: SessionValues, forms: readonly CheckInForm[], session: EventSession | null): Problem[] {
  const problems: Problem[] = [], add = (field: string, message: string) => problems.push({ fieldId: `session-${field}`, message })
  if (length(values.title) < 3 || length(values.title) > 180) add('title', 'Session title: use 3 to 180 characters.')
  if (length(values.description) > 2000) add('description', 'Description: use at most 2,000 characters.')
  if (length(values.location) < 2 || length(values.location) > 300) add('location', 'Place or room: use 2 to 300 characters.')
  if (!values.date) add('date', 'Session date: choose a date.')
  if (!values.start) add('start', 'Start time: enter a time.')
  if (!values.end) add('end', 'End time: enter a time.'); else if (values.start && values.end <= values.start) add('end', 'End time: it must be after the start time.')
  const opens = Date.parse(fromKigali(values.opens) ?? ''), closes = Date.parse(fromKigali(values.closes) ?? '')
  if (Number.isNaN(opens)) add('opens', 'Check-in opens: enter a date and time.')
  if (Number.isNaN(closes)) add('closes', 'Check-in closes: enter a date and time.'); else if (closes <= opens) add('closes', 'Check-in closes: it must be after check-in opens.'); else if (closes - opens > WEEK) add('closes', 'Check-in closes: it can be at most 7 days after check-in opens.')
  if (!rulesLocked(session)) {
    const form = forms.find(item => item.id === values.formId)
    if (!values.formId) add('form', 'Check-in form: choose a published attendance form.')
    else if (form?.singleUse && form.sessions > (session?.values.formId === form.id ? 1 : 0)) add('form', 'Check-in form: this form accepts one response per email address and another session already uses it.')
    // Without a stored number the duplicate rule would turn every participant away.
    if (values.duplicates === 'prevent_by_email_and_phone' && form && !form.schema.fields.some(field => field.id === 'phone' && field.required && field.visible && !field.condition)) add('duplicates', 'Duplicate rule: a telephone rule needs a check-in form with a required telephone question.')
  }
  return problems
}
/** Checks answers the way the server does, and builds exactly what it accepts: hidden and empty answers are left out. */
export function readAnswers(schema: FormSchema, answers: Readonly<Record<string, Answer>>) {
  const errors: Record<string, string> = {}, stored: Record<string, unknown> = {}
  for (const field of schema.fields) {
    if (!isShown(field, answers)) continue
    const raw = answers[field.id], { minLength, maxLength, min = -Infinity, max = Infinity } = field.validation ?? {}, fail = (message: string) => { errors[field.id] = `${field.label}: ${message}` }
    const value = typeof raw === 'string' ? field.type === 'PHONE' ? raw.replace(/[\s()-]/g, '') : raw.trim() : raw
    if (value === undefined || value === '' || value === false || (Array.isArray(value) && !value.length)) { if (field.required) fail(field.type === 'CONSENT' ? 'this agreement is required.' : 'an answer is required.'); else if (value === false) stored[field.id] = false; continue }
    if (field.type === 'NUMBER') { const number = Number(value); if (!Number.isFinite(number) || number < min || number > max) fail(`enter a number${min > -Infinity ? ` from ${min}` : ''}${max < Infinity ? ` up to ${max}` : ''}.`); stored[field.id] = number; continue }
    if (typeof value === 'string') {
      const size = [...value].length, most = maxLength ?? (field.id === 'full_name' ? 160 : field.type === 'LONG_TEXT' ? 6000 : field.type === 'EMAIL' ? 254 : 500), least = Math.max(minLength ?? 1, field.id === 'full_name' ? 2 : 1)
      if (field.type === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('enter a complete email address.')
      else if (field.type === 'PHONE' && !/^\+?[0-9]{7,18}$/.test(value)) fail('use 7 to 18 digits, with an optional + at the start.')
      else if ((isText(field.type) || field.type === 'EMAIL') && (size < least || size > most)) fail(`use ${least} to ${most.toLocaleString('en-GB')} characters.`)
    }
    stored[field.id] = value
  }
  return { errors, stored }
}
export const statusDone: Record<SessionStatus, string> = { draft: 'returned to draft', scheduled: 'scheduled', open: 'opened for check-in', closed: 'closed', archived: 'archived' }

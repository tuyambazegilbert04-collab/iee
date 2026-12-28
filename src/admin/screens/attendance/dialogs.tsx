import { useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { FormField } from '../../components/Forms'
import { OperationForm, ReasonField } from '../../components/OperationForm'
import { reasonProblem } from '../../components/reason'
import { DetailList, GuardNote } from '../../components/Records'
import { ResourceBoundary } from '../../components/States'
import { useResource } from '../../data/resource'
import type { AttendanceEvent, AttendanceService, AttendanceStatus, CheckInForm, EventSession, RosterEntry, SessionCode, SessionStatus, SessionValues } from '../../services/attendance'
import { EXPORT_LIMIT } from '../../services/submissions'
import { Button } from '../../../components/ui'
import { CharCount } from '../editorial/FieldGrid'
import { FormQuestions } from '../forms/FormPreview'
import type { Answer } from '../forms/rules'
import { Answers } from '../submissions/Answers'
import { assuranceLabels, attendanceLabels, clock, correctionLabels, dateText, duplicateRules, lateMinutes, lateProblem, moment, newSession, policies, readAnswers, rulesLocked, sessionProblems, sessionTypes, statusDone, suggestedWindow, windowWarnings } from './rules'
interface Done { onDone: (message: string) => void; onCancel: () => void }
type Dirty = { onDirty: (dirty: boolean) => void }
const reloadAfter = (reload: () => void) => (kind: string) => kind === 'conflict' ? <div><Button onClick={reload}>Load the current version</Button></div> : null
const campuses = ['Nyarugenge Campus', 'Huye Campus', 'Busogo Campus', 'Remera Campus', 'Rukara Campus', 'Nyagatare Campus']
export function SessionForm({ service, event, session, forms, onDone, onCancel, onDirty, onReload }: Done & Dirty & { service: AttendanceService; event: AttendanceEvent; session: EventSession | null; forms: readonly CheckInForm[]; onReload: () => void }) {
  const [id] = useState(() => session?.id ?? crypto.randomUUID()), [values, setValues] = useState<SessionValues>(() => session?.values ?? newSession(Date.now(), forms)), [follow, setFollow] = useState(() => {
    // A window that still has the suggested times keeps following the schedule when the session moves.
    const window = session && suggestedWindow(session.values)
    return session === null || (window?.opens === session.values.opens && window.closes === session.values.closes)
  }), [checked, setChecked] = useState(false)
  const problems = sessionProblems(values, forms, session), errorOf = (field: string) => checked ? problems.find(item => item.fieldId === `session-${field}`)?.message : undefined, locked = rulesLocked(session)
  const set = (changes: Partial<SessionValues>) => { onDirty(true); setValues(current => { const next = { ...current, ...changes }, window = follow && ('date' in changes || 'start' in changes || 'end' in changes) ? suggestedWindow(next) : null; return { ...next, ...window } }) }
  const input = (field: 'title' | 'location' | 'campus' | 'date' | 'start' | 'end' | 'opens' | 'closes', label: string, type: string, help?: string, extra: { required?: boolean; focus?: boolean; list?: string } = {}) => <FormField id={`session-${field}`} label={label} required={extra.required ?? true} help={help} error={errorOf(field)}>{props => <input {...props} data-initial-focus={extra.focus || undefined} type={type} list={extra.list} autoComplete="off" value={values[field]} onChange={change => { if (field === 'opens' || field === 'closes') setFollow(false); set({ [field]: change.target.value }) }} />}</FormField>
  const select = (field: 'type' | 'policy' | 'duplicates', label: string, options: Readonly<Record<string, string>>, disabled = false) => <FormField id={`session-${field}`} label={label} required error={errorOf(field)}>{props => <select {...props} disabled={disabled} value={values[field]} onChange={change => set({ [field]: change.target.value })}>{Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>}</FormField>
  const form = forms.find(item => item.id === values.formId), warnings = windowWarnings(values)
  return <OperationForm operation={service.saveSession} input={() => ({ id, eventId: event.id, revision: session?.revision ?? null, values })} validate={() => { setChecked(true); return problems }} submitLabel={session ? 'Save session' : 'Create draft session'} onCancel={onCancel} onFailure={session ? reloadAfter(onReload) : undefined} onDone={() => onDone(session ? 'Session details saved.' : 'Draft session created. Open check-in, or schedule it, when it is ready.')}>
    <fieldset className="b3-group"><legend>1. Basics</legend>{input('title', 'Session title', 'text', undefined, { focus: true })}{select('type', 'Session type', sessionTypes)}
      <div className="b3-reason"><FormField id="session-description" label="Description" error={errorOf('description')}>{props => <textarea {...props} rows={2} value={values.description} onChange={change => set({ description: change.target.value })} />}</FormField><CharCount value={values.description} max={2000} /></div></fieldset>
    <fieldset className="b3-group b3-group--pair"><legend>2. Place</legend>{input('location', 'Place or room', 'text')}{input('campus', 'Host campus', 'text', undefined, { required: false, list: 'session-campuses' })}<datalist id="session-campuses">{campuses.map(item => <option key={item} value={item} />)}</datalist></fieldset>
    <fieldset className="b3-group b3-group--three"><legend>3. Schedule (Kigali time)</legend>{input('date', 'Session date', 'date')}{input('start', 'Start time', 'time')}{input('end', 'End time', 'time')}</fieldset>
    <fieldset className="b3-group b3-group--pair"><legend>4. Check-in rules</legend>
      {input('opens', 'Check-in opens (Kigali time)', 'datetime-local', follow ? 'Follows the schedule: 30 minutes before the start.' : undefined)}{input('closes', 'Check-in closes (Kigali time)', 'datetime-local', follow ? 'Follows the schedule: 30 minutes after the end.' : 'Up to 7 days after check-in opens.')}
      <div className="b3-window" role="status">{warnings.length > 0 && <GuardNote><strong>Check these times.</strong> {warnings.join(' ')} You can still save.<div><Button onClick={() => { setFollow(true); set(suggestedWindow(values) ?? {}) }}>Use the suggested times</Button></div></GuardNote>}</div>
      {locked && <GuardNote><strong>Fixed:</strong> the check-in policy, duplicate rule and form are fixed once check-in has opened or anyone has attended.</GuardNote>}
      {select('policy', 'Check-in policy', policies, locked)}{select('duplicates', 'Duplicate rule', duplicateRules, locked)}
      <FormField id="session-form" label="Check-in form" required error={errorOf('form')} help={forms.length ? 'Published attendance forms only. A form that accepts one response per email address can serve one session.' : 'No published attendance form is available. Publish one in Forms first.'}>{props => <select {...props} disabled={locked} value={values.formId} onChange={change => set({ formId: change.target.value })}><option value="">Choose…</option>{!form && values.formId && <option value={values.formId}>Current form (no longer accepting responses)</option>}{forms.map(item => <option key={item.id} value={item.id}>{item.title} · version {item.version}{item.singleUse ? item.sessions ? ' · single use, already in use' : ' · single use' : ''}</option>)}</select>}</FormField>
      <p className="b3-later"><strong>Confirmation email: not available yet.</strong> It needs an approved template and the email delivery service (Phases 5.4 and 5.6).</p></fieldset>
  </OperationForm>
}
const statusText: Record<SessionStatus, { label: string; text: string; danger?: boolean }> = {
  open: { label: 'Open check-in', text: 'Officers can check people in from the opening time to the closing time. The check-in policy, duplicate rule and form can no longer change.' },
  scheduled: { label: 'Schedule session', text: 'The session is ready, and waits for an officer to open check-in.' },
  draft: { label: 'Return to draft', text: 'The session leaves the schedule. Nothing recorded is removed. Any check-in code stops working for good.' },
  closed: { label: 'Close check-in', text: 'Nobody else can check in, any late check-in ends now, and any check-in code stops working for good. Check-in can be reopened until its closing time.', danger: true },
  archived: { label: 'Archive permanently', text: 'This cannot be undone. The session can never be reopened, edited or used for check-in again. Its attendance records are kept and can still be read, corrected and exported by authorized officers.', danger: true },
}
export function StatusForm({ service, session, status, onDone, onCancel, onReload }: Done & { service: AttendanceService; session: EventSession; status: SessionStatus; onReload: () => void }) {
  const { label, text, danger } = statusText[status], [sure, setSure] = useState(false), [checked, setChecked] = useState(false), permanent = status === 'archived', missing = 'Confirm that you understand this is permanent.', warnings = status === 'open' || status === 'scheduled' ? windowWarnings(session.values) : []
  return <OperationForm danger={danger} operation={service.setStatus} input={() => ({ id: session.id, revision: session.revision, status })} validate={() => { setChecked(true); return permanent && !sure ? [{ fieldId: 'archive-sure', message: missing }] : [] }} submitLabel={label} onCancel={onCancel} onFailure={reloadAfter(onReload)} onDone={() => onDone(`Session ${statusDone[status]}.`)}>
    <p><strong className="b2-wrap">{session.values.title}</strong></p><p>{text}</p>
    {warnings.length > 0 && <GuardNote><strong>Check the times first.</strong> {warnings.join(' ')}</GuardNote>}
    {permanent && <><DetailList items={[{ label: 'Present', value: session.present }, { label: 'Session date', value: dateText(session.values.date) }]} /><label className="admin-check"><input id="archive-sure" type="checkbox" aria-invalid={checked && !sure} checked={sure} onChange={event => setSure(event.target.checked)} /><span>I understand that archiving this session is permanent.</span></label></>}
  </OperationForm>
}
export function LateForm({ service, session, onDone, onCancel, onReload }: Done & { service: AttendanceService; session: EventSession; onReload: () => void }) {
  const [minutes, setMinutes] = useState(30), [reason, setReason] = useState(''), [checked, setChecked] = useState(false), [now, setNow] = useState(() => Date.now()), short = lateProblem(session, minutes, now), missing = reasonProblem(reason)
  return <OperationForm operation={service.allowLate} input={() => ({ id: session.id, revision: session.revision, minutes, reason: reason.trim() })} submitLabel="Allow late check-in" onCancel={onCancel} onFailure={reloadAfter(onReload)} onDone={() => onDone('Late check-in allowed.')}
    validate={() => { const at = Date.now(); setNow(at); setChecked(true); const problem = lateProblem(session, minutes, at); return [...(problem ? [{ fieldId: 'late-minutes', message: problem }] : []), ...(missing ? [{ fieldId: 'late-reason', message: missing }] : [])] }}>
    <p>{session.status === 'closed' ? 'Opens this closed session again for a short time.' : 'Keeps check-in open past its normal closing time.'} Closing the session ends late check-in early.</p>
    <FormField id="late-minutes" label="Duration from now" required error={short ?? undefined} help={short ? undefined : `Open until about ${clock(new Date(now + minutes * 60_000).toISOString())} (Kigali time).`}>{props => <select {...props} data-initial-focus value={minutes} onChange={event => { setNow(Date.now()); setMinutes(Number(event.target.value)) }}>{lateMinutes.map(value => <option key={value} value={value}>{value} minutes</option>)}</select>}</FormField>
    <ReasonField id="late-reason" label="Reason for late check-in" help="Recorded in the activity log with the duration." value={reason} error={checked ? missing : null} onChange={setReason} />
  </OperationForm>
}
export function RevokeForm({ service, code, onDone, onCancel }: Done & { service: AttendanceService; code: SessionCode }) {
  return <OperationForm danger operation={service.revokeCode} input={() => ({ id: code.id })} submitLabel="Revoke code" onCancel={onCancel} onDone={() => onDone('Check-in code revoked.')}>
    <p>The code created {moment(code.createdAt)} stops working at once and can never be used again. People already checked in are not affected.</p><p>Issuing a new code is not available yet.</p>
  </OperationForm>
}
export function CheckInForm({ service, session, form, onDone, onCancel, onDirty }: Done & Dirty & { service: AttendanceService; session: EventSession; form: CheckInForm }) {
  // One key per window: repeating a lost request cannot record the same person twice.
  const [key] = useState(() => crypto.randomUUID()), base = useId(), [answers, setAnswers] = useState<Record<string, Answer>>({}), [reason, setReason] = useState(''), [checked, setChecked] = useState(false)
  const { errors, stored } = readAnswers(form.schema, answers), missing = reasonProblem(reason)
  return <OperationForm operation={service.checkIn} input={() => ({ sessionId: session.id, answers: stored, key, reason: reason.trim() })} submitLabel="Record check-in" pendingLabel="Recording…" onCancel={onCancel} onDone={() => onDone('Check-in recorded.')}
    validate={() => { setChecked(true); return [...form.schema.fields.filter(field => errors[field.id]).map(field => ({ fieldId: `${base}-${field.id}`, message: errors[field.id] })), ...(missing ? [{ fieldId: 'checkin-reason', message: missing }] : [])] }}>
    <p>Recording attendance for <strong className="b2-wrap">{session.values.title}</strong>, marked <strong>{assuranceLabels.officer_verified}</strong>.</p>
    {session.values.policy === 'registered_ticket_required' && <GuardNote>This session accepts confirmed event registrations only. The email address must match the registration.</GuardNote>}
    <FormQuestions base={base} schema={form.schema} answers={answers} errors={checked ? errors : {}} onAnswer={(id, value) => { onDirty(true); setAnswers(current => ({ ...current, [id]: value })) }} />
    <ReasonField id="checkin-reason" label="Reason for manual check-in" help="Kept in the attendance history. Do not include health or other private details." value={reason} error={checked ? missing : null} onChange={value => { onDirty(true); setReason(value) }} />
  </OperationForm>
}
export function CorrectionForm({ service, session, entry, scope, onDone, onCancel }: Done & { service: AttendanceService; session: EventSession; entry: RosterEntry; scope: string }) {
  const editable = session.canOverride && !entry.redacted, choices = (Object.keys(attendanceLabels) as AttendanceStatus[]).filter(status => status !== entry.status)
  const [status, setStatus] = useState<AttendanceStatus>(entry.status === 'present' ? 'voided' : 'present'), [reason, setReason] = useState(''), [checked, setChecked] = useState(false), missing = reasonProblem(reason)
  const adapter = useMemo(() => service.corrections(session.id), [service, session.id]), { resource, reload } = useResource(adapter, scope), history = resource.data.filter(item => item.attendanceId === entry.id)
  const details = <><DetailList items={[{ label: 'Participant', value: entry.redacted ? 'Erased record' : <>{entry.name}<small>{entry.maskedEmail}</small></> }, { label: 'Status', value: attendanceLabels[entry.status] }, { label: 'Identity check', value: assuranceLabels[entry.assurance] }]} /></>
  const timeline = <section className="b3-timeline" aria-label="Attendance history"><h3>History</h3><ResourceBoundary status={resource.status === 'empty' ? 'populated' : resource.status} denial={resource.denial} retry={reload}>{history.length ? <ol>{history.map(item => <li key={item.id}><strong>{correctionLabels[item.type] ?? 'Changed'}</strong><small>{moment(item.at)}{item.role && ` · ${item.role}`}</small><p>{item.reason}</p></li>)}</ol> : <p className="admin-help">No officer has changed this record.</p>}</ResourceBoundary></section>
  if (!editable) return <div className="admin-form">{details}<GuardNote>{entry.redacted ? 'This record was erased and can no longer change.' : 'Correcting attendance needs an Admin, or an Approver assigned to this event or session, with verified MFA.'}</GuardNote>{timeline}<div className="admin-savebar"><Button onClick={onCancel}>Close</Button></div></div>
  return <OperationForm operation={service.correct} input={() => ({ id: entry.id, status, reason: reason.trim() })} submitLabel="Save correction" onCancel={onCancel} onDone={() => onDone('Attendance corrected.')} validate={() => { setChecked(true); return missing ? [{ fieldId: 'correction-reason', message: missing }] : [] }} note="The identity check and original check-in time never change.">
    {details}<FormField id="correction-status" label="Corrected status" required help="Only “Present” counts as attendance.">{props => <select {...props} data-initial-focus value={status} onChange={event => setStatus(event.target.value as AttendanceStatus)}>{choices.map(value => <option key={value} value={value}>{attendanceLabels[value]}</option>)}</select>}</FormField>
    <ReasonField id="correction-reason" label="Reason for correction" help="Kept in the attendance history." value={reason} error={checked ? missing : null} onChange={setReason} />{timeline}
  </OperationForm>
}
export function FullCheckIn({ service, entry, scope, onCancel }: { service: AttendanceService; entry: RosterEntry; scope: string; onCancel: () => void }) {
  const adapter = useMemo(() => service.answers(entry.submissionId!), [service, entry.submissionId]), { resource, reload } = useResource(adapter, scope), opened = resource.data[0]
  return <div className="admin-form"><div className="admin-callout" role="note"><strong>This view is recorded</strong><p>It shows full contact details and answers.</p></div>
    <ResourceBoundary status={resource.status} denial={resource.denial} retry={reload}>{opened && <><DetailList items={[{ label: 'Participant', value: opened.name }, { label: 'Email address', value: opened.email ?? '—' }, { label: 'Checked in (Kigali time)', value: moment(entry.at) }, { label: 'Identity check', value: assuranceLabels[entry.assurance] }]} /><section className="admin-stack"><h3 className="b2-subhead">Answers · {opened.formTitle}, version {opened.version}</h3><Answers schema={opened.schema} answers={opened.answers} /></section></>}</ResourceBoundary>
    <div className="admin-savebar"><Button onClick={onCancel}>Close</Button></div></div>
}
export function ExportForm({ service, session, onDone, onCancel, onVerify }: Done & { service: AttendanceService; session: EventSession; onVerify?: () => void }) {
  const count = session.exportable ?? 0, blocked = count === 0 || count > EXPORT_LIMIT, number = (value: number) => `${value.toLocaleString('en-GB')} ${value === 1 ? 'record' : 'records'}`
  const summary: ReactNode = <DetailList items={[{ label: 'Session', value: session.values.title }, { label: 'Session date (Kigali time)', value: `${dateText(session.values.date)}, ${session.values.start}–${session.values.end}` }, { label: 'Attendance records to export', value: number(count) }]} />
  if (blocked) return <div className="admin-form">{summary}<GuardNote>{count ? `One file holds at most ${number(EXPORT_LIMIT)}, so this session cannot be exported.` : 'This session has no attendance records yet, so there is nothing to export. No file is created.'}</GuardNote><div className="admin-savebar"><Button data-initial-focus onClick={onCancel}>Close</Button></div></div>
  return <OperationForm operation={service.exportSession} input={() => ({ sessionId: session.id, date: session.values.date })} submitLabel="Export" pendingLabel="Exporting…" onCancel={onCancel} onFailure={kind => kind === 'mfa' && onVerify ? <div><Button onClick={onVerify}>Verify now</Button></div> : null} onDone={saved => onDone(saved ? `Export completed: ${number(saved)}.` : 'This session has no attendance records. No file was created.')}>
    {summary}<GuardNote><strong>Personal data:</strong> the file holds full names and email addresses, and the export is recorded against your account. Do not keep it on shared devices.</GuardNote>
    <p className="admin-help"><strong>Included:</strong> event, session, times, name, email address, attendance status, check-in time and method, identity check, and whether check-in was late. Voided and excused records are included and marked. <strong>Left out:</strong> telephone numbers, form answers, correction reasons, check-in codes and erased records.</p>
  </OperationForm>
}

import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ATTENDANCE_PATH } from '../../auth/access'
import { ErrorSummary, FormField } from '../../components/Forms'
import { DetailList, GuardNote, RecordStatus } from '../../components/Records'
import { useSubmit } from '../../data/operation'
import { useResource } from '../../data/resource'
import type { OpenedSubmission, ReviewStatus, SubmissionRow, SubmissionService } from '../../services/submissions'
import { Button } from '../../../components/ui'
import { day, moment } from '../attendance/rules'
import { CharCount } from '../editorial/FieldGrid'
import { Answers } from './Answers'
import { describe, NOTES, reviewChoices, reviewLabels, reviewTones } from './rules'
/** State, reviewer and notes are saved together against the version that was read. */
export function Review({ service, scope, row, opened, basePath, onDirty, onSaved, onReload }: { service: SubmissionService; scope: string; row: SubmissionRow | undefined; opened: OpenedSubmission; basePath: string; onDirty: (dirty: boolean) => void; onSaved: () => void; onReload: () => void }) {
  const [status, setStatus] = useState(opened.status), [reviewerId, setReviewer] = useState(opened.reviewerId ?? ''), [notes, setNotes] = useState(opened.notes), [checked, setChecked] = useState(false), [attempt, setAttempt] = useState(0)
  const reviewers = useResource(service.reviewers, scope), { pending, failure, submit } = useSubmit(), long = [...notes.trim()].length > NOTES
  const changed = status !== opened.status || reviewerId !== (opened.reviewerId ?? '') || notes.trim() !== opened.notes, locked = pending || !service.saveReview.available
  const edit = (next: { status?: ReviewStatus; reviewerId?: string; notes?: string }) => {
    const value = { status, reviewerId, notes, ...next }
    setStatus(value.status); setReviewer(value.reviewerId); setNotes(value.notes); onDirty(value.status !== opened.status || value.reviewerId !== (opened.reviewerId ?? '') || value.notes.trim() !== opened.notes)
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    const { saveReview } = service
    if (!saveReview.available || pending || !changed) return
    setChecked(true); setAttempt(value => value + 1)
    if (long) return
    if (await submit(signal => saveReview.run({ id: opened.id, revision: opened.revision, status, reviewerId: reviewerId || null, notes: notes.trim() }, signal)) === 'committed') onSaved()
  }
  const missing = reviewerId && !reviewers.resource.data.some(item => item.id === reviewerId)
  return <div className="admin-stack">
    {opened.redacted && <GuardNote><strong>Erased:</strong> contact details and answers were removed. The review can no longer change.</GuardNote>}
    {opened.link && <GuardNote><strong>{opened.link === 'attendance' ? 'Attendance record.' : 'Event registration.'}</strong> {row?.event && `It belongs to ${row.event}. `}Its state changes in <Link to={basePath + ATTENDANCE_PATH}>Session attendance</Link>, not here.</GuardNote>}
    <DetailList items={[...(opened.redacted ? [] : [{ label: 'Submitter', value: opened.name }, { label: 'Email address', value: opened.email ?? '—' }]), { label: 'Received (Kigali time)', value: moment(opened.submittedAt) }, { label: 'Kept until', value: day(opened.keepUntil) }]} />
    {!opened.redacted && <section className="admin-stack"><h3 className="b2-subhead">Answers · version {opened.version}</h3><Answers schema={opened.schema} answers={opened.answers} /></section>}
    {!opened.redacted && <form className="admin-form b3-review" noValidate aria-busy={pending} onSubmit={save}><h3 className="b2-subhead">Review</h3>
      <ErrorSummary title="The review was not saved" focusKey={attempt} errors={failure ? [{ message: failure.message }] : checked && long ? [{ fieldId: 'review-notes', message: 'Private notes: use at most 2,000 characters.' }] : []} />
      {failure?.kind === 'conflict' && <div><Button onClick={onReload}>Load the current version</Button></div>}
      <FormField id="review-status" label="State" required help={opened.link ? 'Fixed for attendance and registration records.' : undefined}>{props => <select {...props} disabled={locked || opened.link !== null} value={status} onChange={event => edit({ status: event.target.value as ReviewStatus })}>{reviewChoices(opened.status).map(value => <option key={value} value={value}>{reviewLabels[value]}</option>)}</select>}</FormField>
      <FormField id="review-reviewer" label="Reviewer" help={reviewers.resource.status === 'error' || reviewers.resource.status === 'denied' ? 'The list of reviewers could not be loaded.' : undefined}>{props => <select {...props} disabled={locked} value={reviewerId} onChange={event => edit({ reviewerId: event.target.value })}><option value="">Nobody</option>{missing && <option value={reviewerId}>{row?.reviewer ?? 'Current reviewer'}</option>}{reviewers.resource.data.map(item => <option key={item.id} value={item.id}>{item.name} · {item.role}</option>)}</select>}</FormField>
      <div className="b3-reason"><FormField id="review-notes" label="Private notes" help="Never sent to the submitter, and left out of the activity log and exports." error={checked && long ? 'Use at most 2,000 characters.' : undefined}>{props => <textarea {...props} rows={3} readOnly={locked} value={notes} onChange={event => edit({ notes: event.target.value })} />}</FormField><CharCount value={notes} max={NOTES} /></div>
      {!service.saveReview.available && <GuardNote>{service.saveReview.reason}</GuardNote>}
      <div className="admin-savebar"><Button type="submit" variant="pill-solid" disabled={locked || !changed}>{pending ? 'Saving…' : 'Save review'}</Button><span className="admin-help" role="status">{changed ? 'Unsaved changes' : 'No unsaved changes'}</span></div>
      <p className="b3-later"><strong>Replying by email: not available yet.</strong> It arrives with Communications (Phase 5.6).</p>
    </form>}
    <section className="b3-timeline" aria-label="Submission history"><h3>History</h3>{opened.timeline.length ? <ol>{opened.timeline.map((entry, i) => <li key={`${entry.at}-${i}`}><strong>{describe(entry)}</strong><small>{moment(entry.at)}{entry.role && ` · ${entry.role}`}</small></li>)}</ol> : <p className="admin-help">No recorded changes.</p>}</section>
  </div>
}
export function ReviewHead({ row, opened }: { row: SubmissionRow; opened?: OpenedSubmission }) {
  const status = opened?.status ?? row.status
  return <header className="b2-editor-head"><div><p className="admin-kicker">Submission</p><h2 id="submission-title">{row.formTitle}</h2></div><RecordStatus tone={reviewTones[status]}>{reviewLabels[status]}</RecordStatus></header>
}

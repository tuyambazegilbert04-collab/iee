import { AdapterError } from '../data/errors'
import type { FormPurpose, FormSchema, FormStatus } from '../services/forms'
import { QUEUE_PAGE } from '../services/submissions'
import type { OpenedSubmission, Reviewer, ReviewStatus, SubmissionForm, SubmissionLink, SubmissionRow, SubmissionService, TimelineEntry } from '../services/submissions'
import type { LiveClient } from './client'
import { knownReader } from './known'
const { read, rows } = knownReader([
  ['SUBMISSION_CHANGED', 'conflict', 'Someone else changed this submission after you opened it. Nothing was saved. Load the current version, then make your change again.'],
  ['SUBMISSION_REDACTED', 'conflict', 'This submission has been erased, so its review can no longer change.'],
  ['SUBMISSION_REVIEW_INVALID', 'validation', 'The server rejected this review. Check the state and keep the notes within 2,000 characters. Nothing was changed.'],
  ['SUBMISSION_LINKED', 'validation', 'This submission belongs to an attendance or registration record, so its state cannot change here. Nothing was changed.'],
  ['SUBMISSION_REVIEWER_INVALID', 'validation', 'The chosen reviewer is no longer an active Admin or Approver. Nothing was changed.'],
  ['EXPORT_TOO_LARGE', 'validation', 'This export would hold more than 5,000 rows. Choose one review state to make it smaller. No file was created.'],
  ['INVALID_PAGE', 'validation', 'The search can hold at most 120 characters.'],
  ['PII_ERASURE_PENDING', 'permission', 'This submission is waiting to be erased and can no longer be opened.'],
])
interface QueueRow { id: string; form_id: string; form_title: string; form_purpose: FormPurpose; form_version: number; event_title: string | null; link: SubmissionLink; review_status: ReviewStatus; submitted_at: string; retention_expires_at: string; redacted: boolean; assigned: SubmissionRow['assigned']; reviewer_name: string | null; full_name: string | null; masked_email: string | null; total: number }
interface Stored { submission: { id: string; form_version: number; responses_json: Record<string, unknown>; submitter_name: string; submitter_email: string | null; review_status: ReviewStatus; assigned_reviewer_id: string | null; reviewer_notes: string | null; submitted_at: string; retention_expires_at: string; anonymized_at: string | null }; revision: string; link: SubmissionLink; form_title: string; schema: FormSchema; timeline: TimelineEntry[] }
/** One stored submission with its questions. Also used by the attendance roster for a full check-in. */
export const createSubmissionReader = (client: LiveClient) => (id: string) => ({ origin: 'live' as const, load: async (signal: AbortSignal) => {
  const found = await read(client.rpc('open_submission', { p_id: id }), signal) as Stored | null
  if (!found?.submission) throw new AdapterError('service', 'The service returned an unexpected response.')
  const { submission: row } = found
  const data: OpenedSubmission = { id: row.id, formTitle: found.form_title, version: row.form_version, schema: { ...found.schema, sections: found.schema.sections ?? [] }, answers: row.responses_json, name: row.submitter_name, email: row.submitter_email, status: row.review_status, reviewerId: row.assigned_reviewer_id, notes: row.reviewer_notes ?? '', submittedAt: row.submitted_at, keepUntil: row.retention_expires_at, redacted: row.anonymized_at !== null, link: found.link, revision: found.revision, timeline: found.timeline }
  return { status: 'populated' as const, data: [data] }
} })
export function createLiveSubmissions(client: LiveClient, saveFile: (name: string, content: string) => void): SubmissionService {
  return {
    forms: { origin: 'live', load: async signal => {
      const data = (await rows<{ id: string; title: string; form_purpose: FormPurpose; status: FormStatus; received: number; open_count: number }>(client.rpc('list_submission_forms'), signal)).map((row): SubmissionForm => ({ id: row.id, title: row.title, purpose: row.form_purpose, status: row.status, received: Number(row.received), open: Number(row.open_count) }))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    reviewers: { origin: 'live', load: async signal => {
      const data = (await rows<{ id: string; full_name: string; role: string }>(client.rpc('list_submission_reviewers'), signal)).map((row): Reviewer => ({ id: row.id, name: row.full_name, role: row.role }))
      return { status: data.length ? 'populated' : 'empty', data }
    } },
    queue: ({ formId, status, search, offset }) => ({ origin: 'live', load: async signal => {
      const data = (await rows<QueueRow>(client.rpc('list_form_submissions', { p_form: formId || null, p_status: status || null, p_search: search.trim() || null, p_offset: offset, p_limit: QUEUE_PAGE }), signal)).map((row): SubmissionRow => ({ id: row.id, formId: row.form_id, formTitle: row.form_title, purpose: row.form_purpose, version: row.form_version, event: row.event_title, link: row.link, status: row.review_status, submittedAt: row.submitted_at, keepUntil: row.retention_expires_at, redacted: row.redacted, assigned: row.assigned, reviewer: row.reviewer_name, name: row.full_name, maskedEmail: row.masked_email, total: Number(row.total) }))
      return { status: data.length ? 'populated' : 'empty', data }
    } }),
    open: createSubmissionReader(client),
    saveReview: { available: true, run: async ({ id, revision, status, reviewerId, notes }, signal) => { await read(client.rpc('save_submission_review', { p_id: id, p_revision: revision, p_status: status, p_reviewer: reviewerId, p_notes: notes }), signal) } },
    exportForm: { available: true, run: async ({ formId, status }, signal) => {
      const file = await read(client.rpc('export_form_submissions', { p_form: formId, p_status: status || null }), signal) as { count?: unknown; csv?: unknown } | null
      if (typeof file?.count !== 'number' || typeof file.csv !== 'string') throw new AdapterError('service', 'The service returned an unexpected response.')
      if (file.count && !signal.aborted) saveFile(`form-submissions-${new Date().toISOString().slice(0, 10)}.csv`, file.csv)
      return file.count
    } },
  }
}

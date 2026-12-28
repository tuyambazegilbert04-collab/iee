import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
import type { FormPurpose, FormSchema, FormStatus } from './forms'
export type ReviewStatus = 'received' | 'under_review' | 'accepted' | 'waitlisted' | 'declined' | 'resolved' | 'spam_quarantined'
/** A submission that records attendance or an event registration. Its state changes there, not in the review queue. */
export type SubmissionLink = 'attendance' | 'registration' | null
/** `name` and `maskedEmail` are null when the server withheld them for this role or session. */
export interface SubmissionRow { id: string; formId: string; formTitle: string; purpose: FormPurpose; version: number; event: string | null; link: SubmissionLink; status: ReviewStatus; submittedAt: string; keepUntil: string; redacted: boolean; assigned: 'none' | 'self' | 'other'; reviewer: string | null; name: string | null; maskedEmail: string | null; /** Rows matching the filter on every page. */ total: number }
export interface SubmissionForm { id: string; title: string; purpose: FormPurpose; status: FormStatus; received: number; open: number }
export interface Reviewer { id: string; name: string; role: string }
export interface TimelineEntry { at: string; role: string | null; action: string; detail: Readonly<Record<string, unknown>> }
/** Full contact details and answers. The server records each time one is read. */
export interface OpenedSubmission { id: string; formTitle: string; version: number; schema: FormSchema; answers: Readonly<Record<string, unknown>>; name: string; email: string | null; status: ReviewStatus; reviewerId: string | null; notes: string; submittedAt: string; keepUntil: string; redacted: boolean; link: SubmissionLink; revision: string; timeline: readonly TimelineEntry[] }
export interface SubmissionFilter { formId: string; status: ReviewStatus | ''; search: string; offset: number }
export const QUEUE_PAGE = 50, EXPORT_LIMIT = 5000
export interface SubmissionService {
  readonly forms: CollectionAdapter<SubmissionForm>
  readonly reviewers: CollectionAdapter<Reviewer>
  readonly queue: (filter: SubmissionFilter) => CollectionAdapter<SubmissionRow>
  readonly open: (id: string) => CollectionAdapter<OpenedSubmission>
  readonly saveReview: Operation<{ id: string; revision: string; status: ReviewStatus; reviewerId: string | null; notes: string }>
  /** Resolves to the number of rows written. No file is created for zero rows. */
  readonly exportForm: Operation<{ formId: string; status: ReviewStatus | '' }, number>
}

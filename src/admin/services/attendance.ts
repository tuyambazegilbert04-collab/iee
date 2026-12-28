import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
import type { FormSchema } from './forms'
import type { OpenedSubmission } from './submissions'
export type SessionStatus = 'draft' | 'scheduled' | 'open' | 'closed' | 'archived'
/** What check-in is doing now, decided by the server's clock. */
export type WindowState = 'draft' | 'upcoming' | 'awaiting_officer' | 'open' | 'closing_soon' | 'extended' | 'ended' | 'closed' | 'archived'
export type AttendanceStatus = 'present' | 'excused' | 'voided'
export type Assurance = 'ticket_verified' | 'email_otp_verified' | 'officer_verified' | 'self_asserted_walkin'
export interface AttendanceEvent { id: string; title: string; startsAt: string | null; /** Dated and not archived, so sessions can be added. */ active: boolean }
/** Text values as the form controls hold them. Times without a date are Africa/Kigali local time. */
export interface SessionValues { title: string; description: string; type: string; location: string; campus: string; date: string; start: string; end: string; opens: string; closes: string; policy: string; duplicates: string; formId: string; email: boolean }
export interface EventSession {
  id: string; eventId: string; status: SessionStatus; state: WindowState; values: SessionValues; closesAt: string; opensAt: string; lateUntil: string | null; revision: string
  canEdit: boolean; canCheckIn: boolean; /** Corrections, late check-in and export: Admin, or an assigned Approver, with MFA. */ canOverride: boolean; attended: boolean
  present: number; registered: number; selfReported: number; /** Rows an export would hold now. Null when this officer may not export the session. */ exportable: number | null
}
export interface CheckInForm { id: string; title: string; version: number; schema: FormSchema; singleUse: boolean; sessions: number; confirmationReady: boolean }
export interface SessionCode { id: string; createdAt: string; expiresAt: string; revokedAt: string | null; reason: string | null; state: 'active' | 'expired' | 'revoked' }
export interface RosterEntry { id: string; name: string | null; maskedEmail: string | null; assurance: Assurance; status: AttendanceStatus; source: 'public_qr' | 'officer_manual'; registered: boolean; at: string; redacted: boolean; corrections: number; /** Null unless this officer may read full answers. */ submissionId: string | null }
export interface Registration { id: string; name: string | null; maskedEmail: string | null; ticket: string | null; status: 'confirmed' | 'waitlisted' | 'cancelled' | 'declined'; attended: boolean; redacted: boolean }
export interface Correction { id: string; attendanceId: string; type: string; reason: string; role: string | null; at: string }
export interface AttendanceService {
  readonly events: CollectionAdapter<AttendanceEvent>
  readonly forms: CollectionAdapter<CheckInForm>
  readonly sessions: (eventId: string) => CollectionAdapter<EventSession>
  readonly codes: (sessionId: string) => CollectionAdapter<SessionCode>
  /** The server records each time the roster or the registrations are loaded. */
  readonly roster: (sessionId: string) => CollectionAdapter<RosterEntry>
  readonly registrations: (sessionId: string) => CollectionAdapter<Registration>
  readonly corrections: (sessionId: string) => CollectionAdapter<Correction>
  readonly answers: (submissionId: string) => CollectionAdapter<OpenedSubmission>
  readonly saveSession: Operation<{ id: string; eventId: string; /** Null creates a draft. */ revision: string | null; values: SessionValues }>
  readonly setStatus: Operation<{ id: string; revision: string; status: SessionStatus }>
  readonly allowLate: Operation<{ id: string; revision: string; minutes: number; reason: string }>
  readonly revokeCode: Operation<{ id: string }>
  /** `key` identifies one attempt, so repeating it after a lost connection cannot record a person twice. */
  readonly checkIn: Operation<{ sessionId: string; answers: Readonly<Record<string, unknown>>; key: string; reason: string }>
  readonly correct: Operation<{ id: string; status: AttendanceStatus; reason: string }>
  /** Resolves to the number of records written. */
  readonly exportSession: Operation<{ sessionId: string; date: string }, number>
}

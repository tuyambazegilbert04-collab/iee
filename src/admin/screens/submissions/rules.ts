import type { ReviewStatus, TimelineEntry } from '../../services/submissions'
export const reviewLabels: Record<ReviewStatus, string> = { received: 'Received', under_review: 'Under review', accepted: 'Accepted', waitlisted: 'Waitlisted', declined: 'Declined', resolved: 'Resolved', spam_quarantined: 'Quarantined as spam' }
export const reviewTones: Record<ReviewStatus, 'live' | 'info' | 'warning' | 'off'> = { received: 'warning', under_review: 'info', accepted: 'live', waitlisted: 'info', declined: 'off', resolved: 'live', spam_quarantined: 'off' }
/** “Received” is where every submission starts. It cannot be chosen again once a review has begun. */
export const reviewChoices = (stored: ReviewStatus) => (Object.keys(reviewLabels) as ReviewStatus[]).filter(status => status !== 'received' || stored === 'received')
export const NOTES = 2000
const label = (value: unknown) => typeof value === 'string' && Object.hasOwn(reviewLabels, value) ? reviewLabels[value as ReviewStatus] : 'unknown'
export function describe({ action, detail }: TimelineEntry) {
  if (action === 'form_submitted') return 'Submission received'
  const parts = [detail.from !== detail.to && `State changed from ${label(detail.from)} to ${label(detail.to)}`, detail.reviewer_changed === true && 'Reviewer changed', detail.notes_changed === true && 'Private notes changed'].filter(Boolean)
  return parts.length ? parts.join('. ') : 'Reviewed'
}

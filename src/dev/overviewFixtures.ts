import type { OverviewRecord } from '../admin/screens/Overview'
// Fictional examples only. No branch officers, real events or live statistics.
export const overviewRecords: readonly OverviewRecord[] = [
  { id: 'sample-story', title: 'Sample branch update', detail: 'Check the draft summary and source credit before publication.', status: 'Awaiting review', hub: 'website', permission: 'content.publish', activity: 'A sample draft was submitted for review' },
  { id: 'sample-event', title: 'Sample technical workshop', detail: 'Review the planning checklist for this fictional activity.', status: 'Needs attention', hub: 'events', permission: 'events.manage', activity: 'A sample event checklist was updated' },
  { id: 'sample-message', title: 'Sample member bulletin', detail: 'Review draft wording. No recipients or delivery are configured.', status: 'Draft', hub: 'communications', permission: 'communications.draft', activity: 'A sample bulletin draft was saved' },
]

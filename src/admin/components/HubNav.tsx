import { Link } from 'react-router'
import { ATTENDANCE_PATH, SUBMISSIONS_PATH } from '../auth/access'
interface Item { id: string; label: string; to: string }
function HubNav({ label, items, current, later }: { label: string; items: readonly Item[]; current: string; later?: string }) {
  // The current page is an in-page link: following it again must not ask about unsaved changes or reload the record.
  return <nav className="admin-subnav" aria-label={label}>{items.map(item => item.id === current ? <a key={item.id} href="#admin-main" aria-current="page" onClick={event => event.preventDefault()}>{item.label}</a> : <Link key={item.id} to={item.to}>{item.label}</Link>)}{later && <span className="b2-later">{later}</span>}</nav>
}
export function EventsNav({ basePath, current, eventId }: { basePath: string; current: 'events' | 'attendance'; eventId?: string }) {
  return <HubNav label="Events, Attendance & Gallery" current={current} later="Media and gallery · not available yet" items={[{ id: 'events', label: 'Events', to: `${basePath}/events` }, { id: 'attendance', label: 'Session attendance', to: basePath + (eventId ? `/events/${eventId}/attendance` : ATTENDANCE_PATH) }]} />
}
export function FormsNav({ basePath, current }: { basePath: string; current: 'forms' | 'submissions' }) {
  return <HubNav label="Forms & Submissions" current={current} items={[{ id: 'forms', label: 'Forms', to: `${basePath}/forms` }, { id: 'submissions', label: 'Submissions', to: basePath + SUBMISSIONS_PATH }]} />
}

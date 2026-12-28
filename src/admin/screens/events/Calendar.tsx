import type { ContentRecord } from '../../services/records'
import { Button } from '../../../components/ui'
import { text } from '../editorial/fields'
import { statusLabels } from '../editorial/lifecycle'
import { kigaliDay, monthDays, shiftMonth, timing, timingLabels } from './rules'
const date = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
/** Month grid on wide screens and a dated list at 768px and below. */
export function Calendar({ events, month, now, onMonth, onOpen }: { events: readonly ContentRecord[]; month: string; now: number; onMonth: (month: string) => void; onOpen: (event: ContentRecord) => void }) {
  const today = kigaliDay(now), days = monthDays(month), name = date(`${month}-01`, { month: 'long', year: 'numeric' })
  const on = (day: string) => events.filter(event => text(event.values, 'starts_at').slice(0, 10) <= day && text(event.values, 'ends_at').slice(0, 10) >= day).sort((a, b) => text(a.values, 'starts_at').localeCompare(text(b.values, 'starts_at')))
  const any = days.some(day => day.startsWith(month) && on(day).length)
  return <section className="b2-calendar" aria-label={`Events in ${name}`}>
    <div className="b2-cal-head"><h3 aria-live="polite">{name}</h3><div className="b2-cal-nav"><Button onClick={() => onMonth(shiftMonth(month, -1))}>Previous month</Button><Button disabled={month === today.slice(0, 7)} onClick={() => onMonth(today.slice(0, 7))}>This month</Button><Button onClick={() => onMonth(shiftMonth(month, 1))}>Next month</Button></div></div>
    <p className="admin-help">Times are Africa/Kigali. Choose an event to open it in the editor. Entries without a date are in the historical list.</p>
    {!any && <p className="admin-card b2-empty" role="status">No dated events in {name}.</p>}
    <ol className="b2-cal-grid" data-empty={!any || undefined}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(label => <li key={label} className="b2-cal-dow" aria-hidden="true">{label}</li>)}
      {days.map(day => { const found = day.startsWith(month) ? on(day) : []; return <li key={day} className={`b2-cal-cell${day.startsWith(month) ? '' : ' b2-cal-cell--muted'}`} data-events={found.length || undefined}>
        <time dateTime={day} className={`b2-cal-day${day === today ? ' b2-cal-day--today' : ''}`}><span className="b2-cal-day__short" aria-hidden="true">{Number(day.slice(8))}</span><span className="b2-cal-day__full">{date(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>{day === today && ' (today)'}</time>
        {found.map(event => { const state = timing(event.values, now); return <button key={event.id} type="button" className={`b2-cal-event${event.status === 'draft' ? ' b2-cal-event--draft' : state === 'ongoing' && event.status === 'published' ? ' b2-cal-event--ongoing' : ''}`} onClick={() => onOpen(event)}><strong>{text(event.values, 'title')}</strong><span>{text(event.values, 'starts_at').slice(0, 10) === day ? text(event.values, 'starts_at').slice(11) : 'Continues'} · {statusLabels[event.status]}{state && ` · ${timingLabels[state]}`}</span></button> })}
      </li> })}</ol>
  </section>
}

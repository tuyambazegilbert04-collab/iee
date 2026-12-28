import { fromKigali, toKigali } from '../../services/recordKinds'
import type { PublicationStatus, RecordValues } from '../../services/records'
import type { StaffForm } from '../../services/forms'
import { detailError, detailFields, fieldId, text } from '../editorial/fields'
import type { FieldSpec } from '../editorial/fields'
import type { KindSpec } from '../editorial/RecordEditor'
export type Timing = 'upcoming' | 'ongoing' | 'completed'
export const timingLabels: Record<Timing, string> = { upcoming: 'Upcoming', ongoing: 'Ongoing', completed: 'Completed' }
export const formats = [{ value: 'in_person', label: 'In person' }, { value: 'online', label: 'Online' }, { value: 'hybrid', label: 'Hybrid (in person and online)' }] as const
export const registrationModes = [{ value: 'none', label: 'No registration' }, { value: 'internal_form', label: 'Branch form' }, { value: 'external_link', label: 'External registration link' }] as const
export const isUndated = (values: RecordValues) => values.temporal_kind === 'documented_undated_archive'
const at = (values: RecordValues, key: string) => Date.parse(fromKigali(text(values, key)) ?? '')
/** Always calculated from the stored times; it is never a choice an officer makes. */
export function timing(values: RecordValues, now: number): Timing | null {
  if (isUndated(values)) return null
  const start = at(values, 'starts_at'), end = at(values, 'ends_at')
  return Number.isNaN(start) || Number.isNaN(end) ? null : now < start ? 'upcoming' : now < end ? 'ongoing' : 'completed'
}
/** True when any part of the event falls on or between two Kigali dates. An empty limit is open. */
export const during = (values: RecordValues, from: string, to: string) => { const start = text(values, 'starts_at').slice(0, 10), end = text(values, 'ends_at').slice(0, 10) || start; return (!from && !to) || (start !== '' && (!from || end >= from) && (!to || start <= to)) }
const dated = (values: RecordValues) => !isUndated(values)
const fields: readonly FieldSpec[] = [
  { key: 'title', label: 'Event title', control: 'text', required: true, min: 4, max: 180 },
  { key: 'slug', label: 'Web address name', control: 'slug', required: true, max: 120, help: 'Lowercase letters, numbers and single hyphens. Must be unique among events.' },
  { key: 'category', label: 'Category', control: 'text', required: true, max: 80, half: true, suggestions: ['Campus forum', 'Technical workshop', 'Seminar', 'Industrial visit', 'Competition'] },
  { key: 'format', label: 'Delivery format', control: 'select', required: true, options: formats, half: true },
  { key: 'starts_at', label: 'Starts (Africa/Kigali)', control: 'time', required: true, half: true, when: dated },
  { key: 'ends_at', label: 'Ends (Africa/Kigali)', control: 'time', required: true, half: true, when: dated },
  { key: 'venue_name', label: 'Venue or online platform', control: 'text', required: true, max: 200, half: true, help: 'Needed for every format, including online events.' },
  { key: 'host_campus', label: 'Host campus', control: 'text', max: 120, half: true },
  { key: 'online_url', label: 'Online joining link', control: 'url', max: 500, help: 'Everyone can see this link once the event is published. Never enter a host or moderator link.', when: values => values.format !== 'in_person' || Boolean(text(values, 'online_url')) },
  { key: 'summary', label: 'Event summary', control: 'area', required: true, min: 15, max: 500 },
  ...detailFields.map(field => field.key === 'body_md' ? field : { ...field, label: 'Include a full description', help: 'Needs at least 120 characters of body content. Leave off for a card-only entry.' }),
  { key: 'registration_mode', label: 'Registration', control: 'select', required: true, options: registrationModes, half: true, when: dated },
  { key: 'capacity', label: 'Capacity', control: 'number', min: 1, max: 100000, half: true, help: 'Leave empty for no limit.', when: dated },
  { key: 'registration_form_id', label: 'Registration form', control: 'select', required: true, when: values => dated(values) && values.registration_mode === 'internal_form' },
  { key: 'external_registration_url', label: 'External registration link', control: 'url', required: true, max: 500, when: values => dated(values) && values.registration_mode === 'external_link' },
  { key: 'is_featured_home', label: 'Feature this event', control: 'flag', help: 'Marks the event for prominent placement.' },
]
const initial: RecordValues = { title: '', slug: '', category: '', format: 'in_person', temporal_kind: 'scheduled', starts_at: '', ends_at: '', venue_name: '', host_campus: '', online_url: '', summary: '', has_detail_page: false, body_md: '', registration_mode: 'none', capacity: '', registration_form_id: '', external_registration_url: '', is_featured_home: false }
export const undatedInitial: RecordValues = { ...initial, temporal_kind: 'documented_undated_archive' }
/** Forms an event may use: event registration forms that already have a published version. */
export const linkable = (forms: readonly StaffForm[]) => forms.filter(form => form.purpose === 'event_registration' && form.publishedVersion !== null && (form.status === 'published' || form.status === 'closed'))
export function eventSpec(forms: readonly StaffForm[], current: string): KindSpec {
  const options = linkable(forms).map(form => ({ value: form.id, label: `${form.title}${form.status === 'closed' ? ' (closed)' : ''}` }))
  if (current && !options.some(option => option.value === current)) options.push({ value: current, label: forms.find(form => form.id === current)?.title ?? 'Linked form (not visible to you)' })
  return { kind: 'event', singular: 'Event', titleKey: 'title', initial, fields: fields.map(field => field.key === 'registration_form_id' ? { ...field, options } : field), rules: (values, target) => eventRules(values, target, forms) }
}
export function eventRules(values: RecordValues, target: PublicationStatus, forms: readonly StaffForm[]) {
  const errors = detailError(values), start = at(values, 'starts_at'), end = at(values, 'ends_at')
  if (!isUndated(values) && end <= start) errors.push({ fieldId: fieldId('ends_at'), message: 'Ends: choose a time after the start.' })
  const linked = forms.find(form => form.id === values.registration_form_id)
  if (values.registration_mode === 'internal_form' && (target === 'approved' || target === 'published') && linked && !linkable([linked]).length) errors.push({ fieldId: fieldId('registration_form_id'), message: 'Registration form: choose a published event registration form.' })
  return errors
}
const parts = (value: string) => new Date(`${value}:00Z`)
const dayText = (value: string) => parts(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
/** Kigali wall-clock values are formatted as they are, whatever the officer's own time zone. */
export function when(values: RecordValues) {
  if (isUndated(values)) return 'Exact date not recorded'
  const start = text(values, 'starts_at'), end = text(values, 'ends_at')
  if (!start || !end) return 'Dates not set'
  return start.slice(0, 10) === end.slice(0, 10) ? `${dayText(start)}, ${start.slice(11)}–${end.slice(11)}` : `${dayText(start)}, ${start.slice(11)} – ${dayText(end)}, ${end.slice(11)}`
}
export const kigaliDay = (now: number) => toKigali(new Date(now).toISOString()).slice(0, 10)
/** Weeks start on Monday. Days outside the month complete the first and last week. */
export function monthDays(month: string) {
  const first = new Date(`${month}-01T00:00:00Z`), lead = (first.getUTCDay() + 6) % 7, length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => new Date(first.getTime() + (i - lead) * 86_400_000).toISOString().slice(0, 10))
}
export const shiftMonth = (month: string, by: number) => { const [year, number] = month.split('-').map(Number); return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7) }

import { useState } from 'react'
import type { ReactNode } from 'react'
import { canEnter } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { OperationalLedger } from '../../components/Editorial'
import { RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { EventsNav } from '../../components/HubNav'
import { ListFilter } from '../../components/ListFilter'
import { SectionTabs } from '../../components/SectionTabs'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { useResource } from '../../data/resource'
import type { FormService } from '../../services/forms'
import type { ContentRecord, PublicationStatus, RecordService } from '../../services/records'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { Markdown } from '../../../components/content/Markdown'
import { fieldErrors, text } from '../editorial/fields'
import { canCreate, statusLabels, statusTones } from '../editorial/lifecycle'
import { RecordEditor } from '../editorial/RecordEditor'
import { useRecordAddress } from '../editorial/useRecordAddress'
import { useRecordWorkspace } from '../editorial/useRecordWorkspace'
import { useUnsavedGuard } from '../editorial/useUnsavedGuard'
import { publicPath } from '../website/kinds'
import { Calendar } from './Calendar'
import { during, eventSpec, formats, isUndated, kigaliDay, linkable, timing, timingLabels, undatedInitial, when } from './rules'
import type { Timing } from './rules'
const NO_CAMPUS = '-'
export function Events({ access, service, forms: formService, recordId, basePath = '/admin', onSignOut, onVerify, home }: { recordId?: string; access: AccessSnapshot; service: RecordService; forms: FormService; basePath?: string; onSignOut?: () => Promise<void>; onVerify?: () => void; home: ReactNode }) {
  const { publicSite } = service
  const allowed = canEnter(access, 'events'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null
  const workspace = useRecordWorkspace(service, scope), { resource, values, dirty } = workspace, formList = useResource(formService.forms, scope)
  const [now] = useState(() => Date.now()), [tab, setTab] = useState('list'), [month, setMonth] = useState(() => kigaliDay(now).slice(0, 7)), [query, setQuery] = useState(''), [state, setState] = useState<PublicationStatus | ''>(''), [phase, setPhase] = useState<Timing | ''>(''), [campus, setCampus] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState(''), [notice, setNotice] = useState('')
  const { guard, dialog } = useUnsavedGuard(dirty, 'event')
  const ready = resource.status === 'populated' || resource.status === 'empty', synthetic = service.records.origin === 'synthetic', creates = canCreate(access, 'event')
  const dated = resource.data.filter(item => !isUndated(item.values)), undated = resource.data.filter(item => isUndated(item.values)), search = query.trim().toLowerCase()
  // Campuses are free text, so the choices are the names already used. Letter case does not split them.
  const campusOf = (item: ContentRecord) => text(item.values, 'host_campus').toLowerCase() || NO_CAMPUS, campuses = Object.fromEntries(dated.map(item => [campusOf(item), text(item.values, 'host_campus') || 'No campus recorded'] as const).sort((a, b) => a[1].localeCompare(b[1])))
  const phases = (value: Timing) => dated.filter(item => item.status !== 'archived' && timing(item.values, now) === value).length
  const shown = dated.filter(item => (!state || item.status === state) && (!phase || timing(item.values, now) === phase) && (!campus || campusOf(item) === campus) && during(item.values, from, to) && (!search || `${text(item.values, 'title')} ${text(item.values, 'venue_name')}`.toLowerCase().includes(search))).sort((a, b) => text(b.values, 'starts_at').localeCompare(text(a.values, 'starts_at')))
  const focusEditor = () => requestAnimationFrame(() => { const pane = document.getElementById('record-editor'); pane?.scrollIntoView({ block: 'nearest' }); pane?.focus({ preventScroll: true }) })
  const reveal = (next: ContentRecord) => setTab(isUndated(next.values) ? 'undated' : 'list')
  const show = (next: ContentRecord) => { setNotice(''); workspace.open(next); reveal(next); focusEditor() }
  const address = useRecordAddress({ addressed: recordId, selected: workspace.selectedId, isNew: workspace.isNew, ready, exists: resource.data.some(item => item.id === recordId), path: id => `${basePath}/events${id ? `/${id}` : ''}`, show: id => show(resource.data.find(item => item.id === id)!), close: workspace.close })
  const open = (next: ContentRecord) => { if (next.id === workspace.selectedId) { reveal(next); focusEditor() } else guard(() => { show(next); address.go(next.id) }) }
  const spec = eventSpec(formList.resource.data, values ? text(values, 'registration_form_id') : '')
  const create = (historical: boolean) => guard(() => { setNotice(''); workspace.create('event', historical ? undatedInitial : spec.initial); setTab(historical ? 'undated' : 'list'); address.go(); focusEditor() })
  const current = values ? timing(values, now) : null, link = values ? text(values, 'online_url') : '', choices = linkable(formList.resource.data).length
  const formNote = values?.registration_mode === 'internal_form' && values && !isUndated(values) ? <p className="admin-help">{formList.resource.status === 'loading' ? 'Loading registration forms…' : formList.resource.status === 'error' || formList.resource.status === 'denied' ? 'Registration forms could not be loaded. Reload the page to try again.' : choices ? 'The public website does not have a form page yet, so participants cannot answer this form online until that page is added.' : 'No published event registration form is available to you. Publish one in Forms, or use an external link.'}</p> : undefined
  const editorTab = values && isUndated(values) ? 'undated' : 'list'
  const editor = values && tab === editorTab ? <RecordEditor key={workspace.selectedId} service={service} access={access} workspace={workspace} spec={spec} onVerify={onVerify && (() => guard(onVerify))} onDone={setNotice}
    errorsFor={(draft, target) => [...fieldErrors(spec.fields, draft), ...(spec.rules?.(draft, target) ?? [])]} after={{ registration_form_id: formNote }}
    badges={<span className={`b2-time-pill${current === 'ongoing' ? ' b2-time-pill--ongoing' : ''}`}>{current ? timingLabels[current] : isUndated(values) ? 'Undated' : 'Dates not set'}</span>}
    aside={<><div className="b2-note"><h3>Cover image</h3><p>{values.cover_media_id ? 'A cover image from the media library is attached. It keeps its stored description and credit.' : 'No image is attached.'} Choosing or uploading media is not available yet; it arrives with the media library screen.</p></div>
      <p className="admin-help"><strong>Cancelling an event:</strong> not available yet. Archiving hides an event without telling visitors that it was cancelled.</p></>}
    publishDetails={[{ label: 'Web address', value: publicPath('event', values) }, { label: 'When', value: isUndated(values) ? when(values) : `${when(values)} (Africa/Kigali)` }, { label: 'Venue', value: text(values, 'venue_name') || '—' }]}
    publishWarning={link ? <div className="admin-guard"><strong>The joining link becomes public.</strong> Anyone can read {link} once this event is published. Make sure it is not a host link.</div> : undefined}
    preview={<><p className="admin-kicker">{[text(values, 'category'), formats.find(item => item.value === values.format)?.label].filter(Boolean).join(' · ')}</p><h3>{text(values, 'title') || 'Untitled event'}</h3><p><strong>{when(values)}</strong>{!isUndated(values) && ' (Africa/Kigali)'}<br />{[text(values, 'venue_name'), text(values, 'host_campus')].filter(Boolean).join(', ')}</p><p>{text(values, 'summary') || 'No summary yet.'}</p>{values.has_detail_page === true && <div className="b2-preview-prose"><Markdown source={text(values, 'body_md')} level={3} /></div>}{link && <p className="b2-wrap">Joining link (public): {link}</p>}</>} />
    : <section className="b2-editor-pane b2-empty" id="record-editor" tabIndex={-1}><h2>No event open</h2><p>Choose an event from the list to read or edit it{creates && ', or create a new draft'}.</p></section>
  const table = (caption: string, rows: readonly ContentRecord[]) => <RecordTable caption={caption} rows={rows} selectedId={workspace.selectedId} columns={[
    { key: 'title', label: 'Event', render: row => <><button type="button" className="admin-link" aria-current={row.id === workspace.selectedId || undefined} onClick={() => open(row)}>{text(row.values, 'title')}</button><small>{[formats.find(item => item.value === row.values.format)?.label.replace(' (in person and online)', ''), text(row.values, 'venue_name'), row.values.is_featured_home === true && 'Featured'].filter(Boolean).join(' · ')}</small></> },
    { key: 'when', label: 'When', render: row => when(row.values) },
    { key: 'state', label: 'State', render: row => { const value = timing(row.values, now); return <span className="b2-badges"><RecordStatus tone={statusTones[row.status]}>{statusLabels[row.status]}</RecordStatus>{value && <span className={`b2-time-pill${value === 'ongoing' ? ' b2-time-pill--ongoing' : ''}`}>{timingLabels[value]}</span>}</span> } }]} />
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'Events management', crumbs: ['Events, Attendance & Gallery', 'Events'] }}
    subnav={<EventsNav basePath={basePath} current="events" eventId={values && !isUndated(values) && !workspace.isNew && workspace.selectedId || undefined} />}
    introduction="Schedule, review and publish campus, online and hybrid events in Africa/Kigali time."
    tasks={allowed ? <><h2 className="admin-tasks__title">Event actions</h2><ul><TaskButton title="Create an event" hint="Starts as a private draft" blocked={!creates && 'Your role can read events only'} onClick={() => create(false)} /><TaskButton title="Open the month calendar" hint="See dated events together" onClick={() => setTab('calendar')} /><TaskButton title="Add a historical entry" hint="For past activities without a confirmed date" blocked={!creates && 'Your role can read events only'} onClick={() => create(true)} /></ul></> : <p>Event permission is required.</p>}>
    <AccessBoundary access={access} hub="events" action={home}>
      <div className="overview-context"><span>ADMIN-003</span><Provenance origin={service.records.origin} /></div>
      <OperationalLedger items={[{ label: 'Upcoming', value: ready ? phases('upcoming') : null, note: ready ? `${phases('ongoing')} ongoing now` : 'Records unavailable' }, { label: 'Completed', value: ready ? phases('completed') : null, note: 'Calculated from the end time' }, { label: 'Published', value: ready ? resource.data.filter(item => item.status === 'published').length : null, note: ready ? `${resource.data.filter(item => item.status === 'in_review').length} waiting for review` : 'Records unavailable' }, { label: 'Undated history', value: ready ? undated.length : null, note: 'Kept separate from the calendar' }]} />
      <section className="admin-workspace" aria-label="Events" tabIndex={-1}>
        {notice && <Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification>}
        {address.missing && <div className="admin-callout" role="alert"><strong>This event cannot be opened</strong><p>The address does not match an event available to you. Choose one from the list.</p></div>}
        <div className="admin-callout" role="note"><strong>Upcoming, ongoing and completed are automatic</strong><p>They follow the start and end times. Publishing makes an event public in the database{publicSite ? ' and on the Events page' : '; the website keeps its built-in Events page until the branch switches it to published records'}. Registrations and check-in are managed in Session attendance.</p></div>
        <SectionTabs label="Event views" selected={tab} onSelect={setTab} tabs={[{ id: 'list', label: 'Events', count: ready ? String(dated.length) : undefined }, { id: 'calendar', label: 'Calendar' }, { id: 'undated', label: 'Undated history', count: ready ? String(undated.length) : undefined }]}>
          <ResourceBoundary status={resource.status === 'empty' ? 'populated' : resource.status} denial={resource.denial} retry={workspace.reload}>
            {tab === 'calendar' ? <Calendar events={dated.filter(item => item.status !== 'archived')} month={month} now={now} onMonth={setMonth} onOpen={open} />
              : <div className="b2-editor-split"><div className="admin-stack">
                {tab === 'list' ? <><ListFilter label="Filter events" searchId="event-search" searchLabel="Search title or venue" query={query} onQuery={setQuery} shown={shown.length} total={dated.length} choices={[
                  { id: 'event-state', label: 'State', all: 'All states', value: state, options: statusLabels, onChange: value => setState(value as PublicationStatus | '') },
                  { id: 'event-timing', label: 'Timing', all: 'All timings', value: phase, options: timingLabels, onChange: value => setPhase(value as Timing | '') },
                  { id: 'event-campus', label: 'Campus', all: 'All campuses', value: campus, options: campuses, onChange: setCampus }]}
                  dates={[{ id: 'event-from', label: 'From date', value: from, max: to, onChange: setFrom }, { id: 'event-to', label: 'To date', value: to, min: from, onChange: setTo }]} />
                  <div className="b2-listbar">{creates ? <Button onClick={() => create(false)}>New event</Button> : <p className="admin-help">Your role can read events but cannot create them.</p>}</div>
                  {shown.length ? table('Dated events', shown) : <section className="admin-card b2-empty"><h3>{dated.length ? 'No events match these filters' : 'No dated events yet'}</h3><p>{from && to && from > to ? 'The “From” date is after the “To” date.' : dated.length ? 'Reset the filters to see every event.' : creates ? 'Create an event draft to start. Nothing is public until it is published.' : 'Events appear here once an officer creates them.'}</p></section>}</>
                  : <><div className="admin-callout admin-callout--muted"><strong>Past activities without a confirmed date</strong><p>These entries never receive an invented date, stay out of the calendar and cannot take registrations.</p></div><div className="b2-listbar">{creates && <Button onClick={() => create(true)}>New historical entry</Button>}</div>
                    {undated.length ? table('Undated historical entries', undated) : <section className="admin-card b2-empty"><h3>No undated entries yet</h3><p>Add a past activity here when its exact date is not recorded.</p></section>}</>}
              </div>{editor}</div>}
          </ResourceBoundary>
        </SectionTabs>
      </section>
      {dialog}
    </AccessBoundary>
  </AdminShell>
}

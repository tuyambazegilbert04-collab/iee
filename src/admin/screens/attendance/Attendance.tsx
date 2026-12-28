import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { can, canEnter } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { ActionMenu } from '../../components/ActionMenu'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { EventsNav } from '../../components/HubNav'
import { DetailList, GuardNote, RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { SectionTabs } from '../../components/SectionTabs'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { useResource } from '../../data/resource'
import { useKept } from '../../data/useKept'
import type { AttendanceService, CheckInForm as Form, EventSession, RosterEntry, SessionCode, SessionStatus, WindowState } from '../../services/attendance'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { useUnsavedGuard } from '../editorial/useUnsavedGuard'
import { CheckInForm, CorrectionForm, ExportForm, FullCheckIn, LateForm, RevokeForm, SessionForm, StatusForm } from './dialogs'
import { RegistrationsPanel, RosterPanel } from './Roster'
import { clock, dateText, day, defaultEvent, defaultSession, isOpen, mayCheckIn, moment, openUntil, sessionActions, sessionTypes, stateLabels, stateTones, windowText, windowWarnings } from './rules'
import type { SessionAction } from './rules'
const REFRESH = 30_000
type Ask = { kind: 'create' } | { kind: 'edit' | 'late' | 'export'; session: EventSession } | { kind: 'status'; session: EventSession; status: SessionStatus } | { kind: 'checkin'; session: EventSession; form: Form } | { kind: 'correct' | 'answers'; session: EventSession; entry: RosterEntry } | { kind: 'revoke'; code: SessionCode }
const actionLabels: Record<SessionAction, string> = { open: 'Open check-in…', close: 'Close check-in…', schedule: 'Schedule…', late: 'Allow late check-in…', unschedule: 'Return to draft…', edit: 'Edit details…', archive: 'Archive…' }
const targets: Partial<Record<SessionAction, SessionStatus>> = { open: 'open', close: 'closed', schedule: 'scheduled', unschedule: 'draft', archive: 'archived' }
const statusTitles: Record<SessionStatus, string> = { open: 'Open check-in?', closed: 'Close check-in?', scheduled: 'Schedule this session?', draft: 'Return to draft?', archived: 'Archive this session permanently?' }
function heading(ask: Ask | null) {
  switch (ask?.kind) {
    case 'create': return ['New session', 'Create a session']
    case 'edit': return ['Session details', 'Edit session']
    case 'late': return ['Late check-in', 'Allow late check-in']
    case 'export': return ['Attendance file', 'Export session attendance']
    case 'status': return ['Session state', statusTitles[ask.status]]
    case 'checkin': return ['Manual check-in', 'Check in a participant']
    case 'correct': return ['Attendance record', ask.session.canOverride && !ask.entry.redacted ? 'Correct attendance' : 'Attendance history']
    case 'answers': return ['Personal data', 'Full check-in']
    default: return ['Check-in code', 'Revoke this check-in code?']
  }
}
export function Attendance({ access, service, recordId, basePath = '/admin', onSignOut, onVerify, home }: { access: AccessSnapshot; service: AttendanceService; recordId?: string; basePath?: string; onSignOut?: () => Promise<void>; onVerify?: () => void; home: ReactNode }) {
  const allowed = canEnter(access, 'events'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null, navigate = useNavigate()
  const verified = access.status === 'active' && access.aal === 'aal2', checker = can(access, 'attendance.checkin'), manager = can(access, 'events.manage'), override = can(access, 'attendance.override'), exporter = access.status === 'active' && access.permissions.includes('exports.csv')
  const [opened] = useState(() => Date.now()), events = useResource(service.events, scope), eventsReady = events.resource.status === 'populated' || events.resource.status === 'empty'
  const event = recordId ? events.resource.data.find(item => item.id === recordId) ?? null : defaultEvent(events.resource.data, opened), eventId = event?.id
  const sessions = useKept(service.sessions, eventId, scope), { data } = sessions.resource, sessionsReady = sessions.resource.status === 'populated' || sessions.resource.status === 'empty'
  const [picked, setPicked] = useState<string | null>(null), [tab, setTab] = useState(checker ? 'roster' : 'sessions'), [filter, setFilter] = useState<WindowState | ''>(''), [notice, setNotice] = useState('')
  // The first choice is kept, so a refresh that changes session states does not move the officer to another session.
  const session = data.find(item => item.id === picked) ?? defaultSession(data)
  if (session && session.id !== picked) setPicked(session.id)
  const forms = useResource(service.forms, checker ? scope : null), form = forms.resource.data.find(item => item.id === session?.values.formId)
  const sessionId = session?.id, personal = checker && verified ? scope : null
  // Personal data loads only for a tab that was opened, and stays while the officer moves between tabs.
  const [rosterFor, setRosterFor] = useState<string>(), [registrationsFor, setRegistrationsFor] = useState<string>()
  if (sessionId && tab === 'roster' && rosterFor !== sessionId) setRosterFor(sessionId)
  if (sessionId && tab === 'registrations' && registrationsFor !== sessionId) setRegistrationsFor(sessionId)
  const rosterId = personal && rosterFor === sessionId ? sessionId : undefined, registrationsId = personal && registrationsFor === sessionId ? sessionId : undefined, codesId = checker ? sessionId : undefined
  const roster = useKept(service.roster, rosterId, personal)
  const registrations = useKept(service.registrations, registrationsId, personal)
  // Viewers never request codes: the server refuses them, and the screen does not mention any.
  const codes = useKept(service.codes, codesId, scope), current = codes.resource.data.find(item => item.state === 'active'), codesReady = codes.resource.status === 'populated' || codes.resource.status === 'empty'
  const reloadSessions = sessions.reload, live = data.some(item => isOpen(item.state) || item.state === 'upcoming' || item.state === 'awaiting_officer')
  useEffect(() => {
    if (!live) return
    const timer = setInterval(() => { if (!document.hidden) reloadSessions() }, REFRESH)
    return () => clearInterval(timer)
  }, [live, reloadSessions])
  const [ask, setAsk] = useState<Ask | null>(null), [open, setOpen] = useState(false), [dirty, setDirty] = useState(false), finished = useRef(false), message = useRef<HTMLDivElement>(null)
  const { guard, dialog } = useUnsavedGuard(dirty && open, ask?.kind === 'checkin' ? 'check-in' : 'session')
  const start = (next: Ask) => { setNotice(''); setDirty(false); finished.current = false; setAsk(next); setOpen(true) }
  const cancel = () => guard(() => { setDirty(false); setOpen(false) })
  const reloadCodes = codes.reload, reloadRoster = roster.reload, reloadRegistrations = registrations.reload
  const refresh = () => { reloadSessions(); reloadCodes() }
  const done = (text: string) => {
    setNotice(text); setDirty(false); finished.current = true; setOpen(false)
    if (ask?.kind === 'export') return
    refresh()
    if (ask?.kind === 'checkin' || ask?.kind === 'correct') { reloadRoster(); reloadRegistrations() }
  }
  const reopen = () => { refresh(); setDirty(false); setOpen(false) }
  const act = (target: EventSession, action: SessionAction) => { const status = targets[action]; start(status ? { kind: 'status', session: target, status } : { kind: action === 'late' ? 'late' : 'edit', session: target }) }
  const now = Date.parse(sessions.loaded?.at ?? '') || opened, actions = session ? sessionActions(session, now) : [], until = session && openUntil(session)
  // Only while the times still matter: not after check-in has ended, closed or been extended.
  const warnings = session && ['draft', 'upcoming', 'awaiting_officer', 'open', 'closing_soon'].includes(session.state) ? windowWarnings(session.values) : []
  const checkInBlocked = !checker ? 'Your role cannot check people in' : !session ? 'Create a session first' : session.state === 'archived' ? 'This session is archived' : !mayCheckIn(session, override) ? session.state === 'upcoming' ? `Check-in opens at ${day(session.opensAt) === day(new Date(now).toISOString()) ? clock(session.opensAt) : moment(session.opensAt)}, Kigali time` : 'Check-in is not open' : forms.resource.status === 'loading' ? 'Loading the check-in form…' : !form ? 'The check-in form is not accepting responses' : false
  const createBlocked = !manager ? 'Your role can read sessions only' : !event ? 'Choose an event first' : !event.active && 'This event cannot take new sessions'
  const exportBlocked = !exporter ? 'Your role cannot export attendance' : !verified ? 'Verify with your authenticator app first' : !session ? 'Choose a session first' : session.exportable === null && 'Only for sessions assigned to you'
  const checkIn = () => { if (session && form) start({ kind: 'checkin', session, form }) }
  const rosterReady = roster.resource.status === 'populated' || roster.resource.status === 'empty', tally = (status: string) => roster.resource.data.filter(row => row.status === status).length
  const shown = data.filter(item => !filter || item.state === filter), synthetic = service.events.origin === 'synthetic'
  const gate = (what: string) => <section className="admin-state admin-boundary admin-boundary--mfa"><div><h3>{checker ? 'Verify with your authenticator app' : 'Names are not shown to your role'}</h3><p>{checker ? `The ${what} holds many people’s names, so it needs verified MFA in this session. Each view is recorded.${what === 'roster' ? ' You can still check people in while check-in is open.' : ''}` : 'Your role can see sessions and totals, but not who attended or registered.'}</p>{checker && onVerify && <div><Button variant="pill-solid" onClick={onVerify}>Verify now</Button></div>}</div></section>
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'Session attendance', crumbs: ['Events, Attendance & Gallery', 'Session attendance'] }} subnav={<EventsNav basePath={basePath} current="attendance" eventId={eventId} />}
    introduction="Run check-in for each session of an event, and keep registration separate from attendance. All times are in Africa/Kigali."
    tasks={allowed ? <><h2 className="admin-tasks__title">Attendance actions</h2><ul><TaskButton title="Check in a participant" hint="Name, email address and a reason are required" blocked={checkInBlocked} onClick={checkIn} /><TaskButton title="Create a session" hint="Starts as a draft" blocked={createBlocked} onClick={() => start({ kind: 'create' })} /><TaskButton title="Export attendance" hint="One session as a spreadsheet file" blocked={exportBlocked} onClick={() => session && start({ kind: 'export', session })} /></ul></> : <p>Event permission is required.</p>}>
    <AccessBoundary access={access} hub="events" action={home}>
      <div className="overview-context b3-context"><span>ADMIN-004</span><Provenance origin={service.events.origin} /></div>
      {session && <section className="b3-door" aria-label="Selected session"><div className="b3-door__about"><h2>{session.values.title}</h2><p className="b3-door__meta"><RecordStatus tone={stateTones[session.state]}>{stateLabels[session.state]}</RecordStatus>{until ? <strong>{until}</strong> : <span>Check-in {windowText(session)}, Kigali time</span>}<span>{session.present} present</span></p></div>
        <div className="b3-door__actions">{checker && <Button variant="pill-solid" disabled={Boolean(checkInBlocked)} onClick={checkIn}>Check in</Button>}{actions.filter(action => ['open', 'close', 'late'].includes(action)).map(action => <Button key={action} onClick={() => act(session, action)}>{actionLabels[action]}</Button>)}</div>
        {checker && checkInBlocked && <p className="admin-help b3-door__why">{checkInBlocked}.</p>}
        {warnings.length > 0 && <div className="b3-door__why"><GuardNote><strong>Check-in and session times do not match.</strong> {warnings.join(' ')}{session.canEdit && ' Change them in Edit details.'}</GuardNote></div>}</section>}
      <OperationalLedger items={[
        { label: 'Sessions', value: sessionsReady ? data.length : null, note: sessionsReady ? `${data.filter(item => isOpen(item.state)).length} open now` : 'Records unavailable' },
        { label: 'Present', value: session?.present ?? null, note: !session ? 'No session selected' : rosterReady ? `${tally('excused')} excused and ${tally('voided')} voided are not counted` : `${session.selfReported} self-reported` },
        { label: 'Confirmed registrations', value: session?.registered ?? null, note: 'For the whole event. Never counted as present' },
        checker ? { label: 'Check-in code', value: null, text: !session || !codesReady ? '—' : current ? 'Active' : 'None', note: current ? `Expires ${moment(current.expiresAt)}` : 'New codes are not available yet' } : { label: 'Check-in now', value: null, text: session ? stateLabels[session.state] : '—', note: 'Decided by the server’s clock' }]} />
      <section className="admin-workspace b3-workspace" aria-label="Attendance" tabIndex={-1}>
        {notice && <div ref={message} tabIndex={-1}><Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification></div>}
        {recordId && eventsReady && !event && <div className="admin-callout" role="alert"><strong>This event cannot be opened</strong><p>The address does not match an event available to you. Choose one from the list.</p></div>}
        <ResourceBoundary status={events.resource.status} denial={events.resource.denial} retry={events.reload} empty={{ title: 'No dated events yet', description: 'Sessions belong to an event. Create a dated event first.' }}>
          <div className="admin-card b3-pick"><div className="admin-field"><label htmlFor="attendance-event">Event</label><select id="attendance-event" value={eventId ?? ''} onChange={change => { setNotice(''); setPicked(null); setFilter(''); void navigate(`${basePath}/events/${change.target.value}/attendance`, { replace: true }) }}>{!event && <option value="">Choose an event…</option>}{[...events.resource.data].sort((a, b) => (b.startsAt ?? '').localeCompare(a.startsAt ?? '')).map(item => <option key={item.id} value={item.id}>{item.title}{item.startsAt && ` · ${day(item.startsAt)}`}</option>)}</select></div>
            <div className="admin-field"><label htmlFor="attendance-session">Session</label><select id="attendance-session" value={sessionId ?? ''} disabled={!data.length} onChange={change => { setNotice(''); setPicked(change.target.value) }}>{!data.length && <option value="">No sessions</option>}{data.map(item => <option key={item.id} value={item.id}>{item.values.title} · {dateText(item.values.date)}, {item.values.start} · {stateLabels[item.state]}</option>)}</select></div>
            {exporter && <Button disabled={Boolean(exportBlocked)} onClick={() => session && start({ kind: 'export', session })}>Export attendance…</Button>}
            {exporter && exportBlocked && <p className="admin-help">Export: {exportBlocked.toLowerCase()}.</p>}</div>
          {sessions.loaded?.stale && <GuardNote><strong>Not up to date:</strong> the last refresh failed. States and totals are from {clock(sessions.loaded.at)}.</GuardNote>}
          {(access.status === 'active' && ['COORDINATOR', 'EDITOR'].includes(access.role)) && <p className="admin-help">You see the events and sessions that you created or that are assigned to you.</p>}
          {event && <ResourceBoundary status={sessions.resource.status} denial={sessions.resource.denial} retry={sessions.reload} empty={{ title: 'No sessions for this event yet', description: 'Attendance is recorded for a session, not for the event as a whole.', action: createBlocked ? undefined : <Button variant="pill-solid" onClick={() => start({ kind: 'create' })}>Create the first session</Button> }}>
            {session && <SectionTabs label="Attendance views" selected={tab} onSelect={setTab} tabs={[{ id: 'roster', label: 'Roster', count: rosterReady ? String(roster.resource.data.length) : undefined }, { id: 'sessions', label: checker ? 'Sessions and code' : 'Sessions', count: String(data.length) }, { id: 'registrations', label: 'Registrations' }]}>
              {tab === 'roster' ? personal ? <RosterPanel key={session.id} session={session} resource={roster.resource} loaded={roster.loaded} onReload={reloadRoster} onCorrect={entry => start({ kind: 'correct', session, entry })} onAnswers={entry => start({ kind: 'answers', session, entry })} /> : gate('roster')
                : tab === 'registrations' ? personal ? <RegistrationsPanel key={session.id} session={session} resource={registrations.resource} loaded={registrations.loaded} onReload={reloadRegistrations} /> : gate('registration list')
                  : <div className="b3-sessions" data-code={checker || undefined}><div className="admin-stack">
                    <div className="b2-listbar b3-sessions__bar"><div className="admin-field"><label htmlFor="session-state">Show</label><select id="session-state" value={filter} onChange={change => setFilter(change.target.value as WindowState | '')}><option value="">All sessions</option>{Object.entries(stateLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>{manager && <Button disabled={Boolean(createBlocked)} onClick={() => start({ kind: 'create' })}>New session</Button>}</div>
                    {shown.length ? <RecordTable caption="Sessions of this event" rows={shown} selectedId={session.id} columns={[
                      { key: 'title', label: 'Session', render: row => <><button type="button" className="admin-link b2-wrap" aria-current={row.id === session.id || undefined} onClick={() => setPicked(row.id)}>{row.values.title}</button><small>{sessionTypes[row.values.type]} · {row.values.location}</small></> },
                      { key: 'when', label: 'When', render: row => <>{dateText(row.values.date)}<small>{row.values.start}–{row.values.end}</small></> },
                      { key: 'state', label: 'State', render: row => <><RecordStatus tone={stateTones[row.state]}>{stateLabels[row.state]}</RecordStatus><small>{openUntil(row) ?? `Check-in ${windowText(row)}`}</small></> },
                      { key: 'present', label: 'Present', render: row => row.present }]}
                      actions={manager || override ? row => { const list = sessionActions(row, now); return list.length ? <ActionMenu label="Actions" accessibleLabel={`Actions for ${row.values.title}`} actions={list.map(action => ({ label: actionLabels[action], danger: action === 'archive', onSelect: () => act(row, action) }))} /> : null } : undefined} />
                      : <section className="admin-card b2-empty"><h3>No session is in this state</h3><Button onClick={() => { setFilter(''); document.getElementById('session-state')?.focus() }}>Show all sessions</Button></section>}
                    <p className="admin-help">The server’s clock decides each state. States and totals refresh every 30 seconds while a session is open or waiting to open.</p></div>
                    {checker && <CodePanel session={session} status={codes.resource.status} denial={codes.resource.denial} codes={codes.resource.data} current={current} retry={reloadCodes} onRevoke={code => start({ kind: 'revoke', code })} />}</div>}
            </SectionTabs>}
          </ResourceBoundary>}
        </ResourceBoundary>
      </section>
      <AdminDialog open={open} kicker={heading(ask)[0]} title={heading(ask)[1]} className={ask && ['create', 'edit', 'checkin', 'correct', 'answers', 'export'].includes(ask.kind) ? 'b2-dialog--wide' : ''} onClose={cancel} afterClose={() => { setAsk(null); if (finished.current) message.current?.focus() }}>
        {ask?.kind === 'create' && event && (forms.resource.status === 'loading' ? <ResourceBoundary status="loading">{null}</ResourceBoundary> : <SessionForm service={service} event={event} session={null} forms={forms.resource.data} onDone={done} onCancel={cancel} onDirty={setDirty} onReload={reopen} />)}
        {ask?.kind === 'edit' && event && <SessionForm service={service} event={event} session={ask.session} forms={forms.resource.data} onDone={done} onCancel={cancel} onDirty={setDirty} onReload={reopen} />}
        {ask?.kind === 'status' && <StatusForm service={service} session={ask.session} status={ask.status} onDone={done} onCancel={cancel} onReload={reopen} />}
        {ask?.kind === 'late' && <LateForm service={service} session={ask.session} onDone={done} onCancel={cancel} onReload={reopen} />}
        {ask?.kind === 'checkin' && <CheckInForm service={service} session={ask.session} form={ask.form} onDone={done} onCancel={cancel} onDirty={setDirty} />}
        {ask?.kind === 'correct' && personal && <CorrectionForm service={service} session={ask.session} entry={ask.entry} scope={personal} onDone={done} onCancel={cancel} />}
        {ask?.kind === 'answers' && personal && <FullCheckIn service={service} entry={ask.entry} scope={personal} onCancel={cancel} />}
        {ask?.kind === 'export' && <ExportForm service={service} session={ask.session} onDone={done} onCancel={cancel} onVerify={onVerify} />}
        {ask?.kind === 'revoke' && <RevokeForm service={service} code={ask.code} onDone={done} onCancel={cancel} />}
      </AdminDialog>
      {dialog}
    </AccessBoundary>
  </AdminShell>
}
const codeStates = { active: 'Active', expired: 'Expired', revoked: 'Revoked' }
function CodePanel({ session, status, denial, codes, current, retry, onRevoke }: { session: EventSession; status: Parameters<typeof ResourceBoundary>[0]['status']; denial?: Parameters<typeof ResourceBoundary>[0]['denial']; codes: readonly SessionCode[]; current?: SessionCode; retry: () => void; onRevoke: (code: SessionCode) => void }) {
  return <section className="admin-card b3-code" aria-label="Check-in code"><header><div><p className="admin-kicker">Check-in code</p><h3 className="b2-subhead b2-wrap">{session.values.title}</h3></div><RecordStatus tone={current ? 'live' : 'off'}>{current ? 'Active' : 'No active code'}</RecordStatus></header>
    <GuardNote><strong>New codes are not available yet.</strong> Creating or printing a code needs the public check-in page (Phase 5.4), and so do rotating projector codes. Until then, officers check people in by hand.</GuardNote>
    <ResourceBoundary status={status === 'empty' ? 'populated' : status} denial={denial} retry={retry}>
      {current && <><DetailList items={[{ label: 'Created', value: moment(current.createdAt) }, { label: 'Expires', value: moment(current.expiresAt) }]} /><div><Button className="admin-danger" onClick={() => onRevoke(current)}>Revoke code…</Button></div></>}
      <section className="b3-timeline" aria-label="Code history"><h4>History</h4>{codes.length ? <ol>{codes.map(code => <li key={code.id}><strong>{codeStates[code.state]}{code.reason && ` · ${code.reason.toLowerCase()}`}</strong><small>Created {moment(code.createdAt)}{code.revokedAt ? ` · ended ${moment(code.revokedAt)}` : ` · ${code.state === 'expired' ? 'expired' : 'expires'} ${moment(code.expiresAt)}`}</small></li>)}</ol> : <p className="admin-help">No code has been created for this session.</p>}</section>
    </ResourceBoundary>
    <p className="admin-help">Only one code can be valid at a time. No part of a code is shown after it is created.</p></section>
}

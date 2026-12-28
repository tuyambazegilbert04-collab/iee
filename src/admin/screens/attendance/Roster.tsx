import { useState } from 'react'
import type { ReactNode } from 'react'
import { ActionMenu } from '../../components/ActionMenu'
import type { MenuAction } from '../../components/ActionMenu'
import { ListFilter } from '../../components/ListFilter'
import { RecordStatus, RecordTable } from '../../components/Records'
import { ResourceBoundary } from '../../components/States'
import type { Resource } from '../../data/resource'
import type { Assurance, AttendanceStatus, EventSession, Registration, RosterEntry } from '../../services/attendance'
import { Button } from '../../../components/ui'
import { assuranceLabels, attendanceLabels, attendanceTones, clock, moment, registrationLabels } from './rules'
const STEP = 200
type Loaded = { at: string; stale: boolean } | null
/** Long lists are shown in steps, so a full session stays quick on a telephone. */
function Steps<T>({ rows, children }: { rows: readonly T[]; children: (visible: readonly T[]) => ReactNode }) {
  const [limit, setLimit] = useState(STEP)
  return <>{children(rows.slice(0, limit))}{rows.length > limit && <div className="b2-listbar"><Button onClick={() => setLimit(limit + STEP)}>Show {Math.min(STEP, rows.length - limit)} more</Button><span className="admin-help">{limit} of {rows.length} shown</span></div>}</>
}
function LoadedBar({ loaded, label, onReload }: { loaded: Loaded; label: string; onReload: () => void }) {
  return <div className="b2-listbar"><Button onClick={onReload}>Reload {label}</Button><p className="admin-help">{loaded && `Loaded at ${clock(loaded.at)}. `}{loaded?.stale ? <strong>The last reload failed, so this list may be out of date.</strong> : `Each view of the ${label} is recorded, so it reloads only when you ask or change an entry here.`}</p></div>
}
const Who = ({ name, email, redacted }: { name: string | null; email: string | null; redacted: boolean }) => redacted ? <><span>Erased record</span><small>Personal details were removed</small></> : <><span className="b2-wrap">{name}</span><small>{email}</small></>
export function RosterPanel({ session, resource, loaded, onReload, onCorrect, onAnswers }: { session: EventSession; resource: Resource<RosterEntry>; loaded: Loaded; onReload: () => void; onCorrect: (entry: RosterEntry) => void; onAnswers: (entry: RosterEntry) => void }) {
  const [query, setQuery] = useState(''), [status, setStatus] = useState<AttendanceStatus | ''>(''), [assurance, setAssurance] = useState<Assurance | ''>(''), search = query.trim().toLowerCase()
  const shown = resource.data.filter(row => (!status || row.status === status) && (!assurance || row.assurance === assurance) && (!search || `${row.name ?? ''} ${row.maskedEmail ?? ''}`.toLowerCase().includes(search)))
  const actions = (row: RosterEntry): MenuAction[] => [{ label: session.canOverride && !row.redacted ? 'Correct attendance…' : 'View history', onSelect: () => onCorrect(row) }, ...(row.submissionId ? [{ label: 'Full check-in…', onSelect: () => onAnswers(row) }] : [])]
  return <ResourceBoundary status={resource.status} denial={resource.denial} retry={onReload} empty={{ title: 'Nobody has been checked in yet', description: 'People appear here once an officer records them.', action: <Button onClick={onReload}>Reload roster</Button> }}>
    <div className="admin-stack"><ListFilter label="Filter roster" searchId="roster-search" searchLabel="Search participant name" query={query} onQuery={setQuery} shown={shown.length} total={resource.data.length} choices={[{ id: 'roster-status', label: 'Status', all: 'All statuses', value: status, options: attendanceLabels, onChange: value => setStatus(value as AttendanceStatus | '') }, { id: 'roster-check', label: 'Identity check', all: 'All identity checks', value: assurance, options: assuranceLabels, onChange: value => setAssurance(value as Assurance | '') }]} />
      <LoadedBar loaded={loaded} label="roster" onReload={onReload} />
      {shown.length ? <Steps rows={shown}>{visible => <RecordTable caption="Session roster" rows={visible} actions={row => <ActionMenu label="Actions" accessibleLabel={`Actions for ${row.name ?? 'erased record'}`} actions={actions(row)} />} columns={[
        { key: 'who', label: 'Participant', render: row => <Who name={row.name} email={row.maskedEmail} redacted={row.redacted} /> },
        { key: 'check', label: 'Identity check', render: row => <><span className="b3-assurance" data-assurance={row.assurance}>{assuranceLabels[row.assurance]}</span><small>{row.source === 'officer_manual' ? 'Entered by an officer' : 'Check-in code'}{row.registered && ' · registered'}</small></> },
        { key: 'status', label: 'Status', render: row => <><RecordStatus tone={attendanceTones[row.status]}>{attendanceLabels[row.status]}</RecordStatus><small>{moment(row.at)}{Date.parse(row.at) > Date.parse(session.closesAt) && ' · late'}{row.corrections > 0 && ` · ${row.corrections} in history`}</small></> }]} />}</Steps>
        : <section className="admin-card b2-empty"><h3>No entries match these filters</h3><p>Reset the filters to see everyone in this session.</p></section>}
      <p className="admin-help">Email addresses are always masked here. No identity check proves that a person was in the room.</p></div>
  </ResourceBoundary>
}
export function RegistrationsPanel({ session, resource, loaded, onReload }: { session: EventSession; resource: Resource<Registration>; loaded: Loaded; onReload: () => void }) {
  const [query, setQuery] = useState(''), [status, setStatus] = useState<Registration['status'] | ''>(''), [came, setCame] = useState(''), search = query.trim().toLowerCase()
  const shown = resource.data.filter(row => (!status || row.status === status) && (!came || row.attended === (came === 'yes')) && (!search || `${row.name ?? ''} ${row.ticket ?? ''}`.toLowerCase().includes(search)))
  return <div className="admin-stack"><div className="admin-callout admin-callout--muted" role="note"><strong>Registration is not attendance</strong><p>A registration never counts as being present. The last column compares each one with “{session.values.title}”.</p></div>
    <ResourceBoundary status={resource.status} denial={resource.denial} retry={onReload} empty={{ title: 'No registrations', description: 'Nobody has registered for this event. Public registration is not available yet (Phase 5.4).' }}>
      <ListFilter label="Filter registrations" searchId="registration-search" searchLabel="Search name or ticket" query={query} onQuery={setQuery} shown={shown.length} total={resource.data.length} choices={[{ id: 'registration-status', label: 'Registration', all: 'All registrations', value: status, options: registrationLabels, onChange: value => setStatus(value as Registration['status'] | '') }, { id: 'registration-came', label: 'Attendance', all: 'Everyone', value: came, options: { yes: 'Attended this session', no: 'Not attended' }, onChange: setCame }]} />
      <LoadedBar loaded={loaded} label="registrations" onReload={onReload} />
      {shown.length ? <Steps rows={shown}>{visible => <RecordTable caption="Event registrations" rows={visible} columns={[
        { key: 'who', label: 'Registrant', render: row => <Who name={row.name} email={row.maskedEmail} redacted={row.redacted} /> },
        { key: 'ticket', label: 'Ticket', render: row => <span className="b2-wrap">{row.ticket ?? '—'}</span> },
        { key: 'status', label: 'Registration', render: row => <RecordStatus tone={row.status === 'confirmed' ? 'info' : 'off'}>{registrationLabels[row.status]}</RecordStatus> },
        { key: 'came', label: 'This session', render: row => row.attended ? <RecordStatus tone="live">Attended</RecordStatus> : 'Not attended' }]} />}</Steps>
        : <section className="admin-card b2-empty"><h3>No registrations match these filters</h3><p>Reset the filters to see every registration.</p></section>}
    </ResourceBoundary></div>
}

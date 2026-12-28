import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { can, canEnter } from '../../auth/access'
import type { AccessSnapshot, StaffRole } from '../../auth/access'
import { ActionMenu } from '../../components/ActionMenu'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { FormField } from '../../components/Forms'
import { DetailList, GuardNote, RecordStatus, RecordTable, TaskButton } from '../../components/Records'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { Tabs } from '../../components/Tabs'
import type { TabItem } from '../../components/Tabs'
import { useResource } from '../../data/resource'
import type { Invitation, Officer, Participant, PeopleService } from '../../services/people'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { ActiveForm, ConfirmForm, ExportForm, InviteForm, RoleForm, ScopeForm } from './dialogs'
import { invitationState, kindLabel, officerGuard, roles, scopeSummary } from './rules'
type Overlay =
  | { kind: 'invite'; initial?: { email: string; name: string; role: StaffRole } } | { kind: 'scope'; officerId?: string } | { kind: 'role'; officer: Officer; role: StaffRole } | { kind: 'active'; officer: Officer }
  | { kind: 'remove-scope'; officer: Officer; grant: Officer['scopes'][number] } | { kind: 'revoke-invitation'; invitation: Invitation } | { kind: 'export' } | { kind: 'participant'; participant: Participant }
const consentLabel: Record<Participant['consent'], string> = { none: 'No marketing consent', pending_double_opt_in: 'Confirmation pending', opted_in: 'Opted in', unsubscribed: 'Unsubscribed' }
const suppressionLabel = { hard_bounce: 'hard bounce', spam_complaint: 'spam complaint', manual_block: 'manual block' } as const
const date = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kigali' })
const count = (value: { status: string; data: readonly unknown[] }) => value.status === 'populated' ? value.data.length : value.status === 'empty' ? 0 : null
function OfficerStatus({ officer }: { officer: Officer }) {
  if (!officer.active) return <RecordStatus tone="off">Inactive</RecordStatus>
  return officer.mfa === 'aal2' ? <RecordStatus tone="live">Active · MFA verified</RecordStatus> : officer.mfa === 'aal1' ? <RecordStatus tone="warning">Active · MFA pending</RecordStatus> : <RecordStatus tone="info">Active · MFA status not available</RecordStatus>
}
const noFilter = { query: '', role: '', state: '' }
function OfficerFilters({ applied, onApply }: { applied: typeof noFilter; onApply: (value: typeof noFilter) => void }) {
  const [draft, setDraft] = useState(applied), [open, setOpen] = useState(false)
  const chips = [applied.query && `Search: ${applied.query}`, applied.role && `Role: ${applied.role}`, applied.state && `State: ${applied.state}`].filter(Boolean)
  return <div className="admin-card admin-filter" data-open={open}>
    <button type="button" className="admin-filter__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>Filter officers<span>{chips.length ? `${chips.length} active` : 'All'} <span aria-hidden="true">▾</span></span></button>
    <form onSubmit={(event: FormEvent) => { event.preventDefault(); onApply({ ...draft, query: draft.query.trim() }) }}>
      <div className="admin-filter__fields">
        <div className="admin-field"><label htmlFor="officer-query">Search officer or scope</label><input id="officer-query" type="search" value={draft.query} onChange={e => setDraft({ ...draft, query: e.target.value })} /></div>
        <div className="admin-field"><label htmlFor="officer-role">Role</label><select id="officer-role" value={draft.role} onChange={e => setDraft({ ...draft, role: e.target.value })}><option value="">All 5 roles</option>{roles.map(role => <option key={role.id}>{role.id}</option>)}</select></div>
        <div className="admin-field"><label htmlFor="officer-state">Account state</label><select id="officer-state" value={draft.state} onChange={e => setDraft({ ...draft, state: e.target.value })}><option value="">All states</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <Button type="submit" variant="pill-solid">Apply</Button>
      </div>
    </form>
    {chips.length > 0 && <p className="admin-filter__active">{chips.map(chip => <span key={String(chip)} className="admin-chip">{chip}</span>)}<button type="button" onClick={() => { setDraft(noFilter); onApply(noFilter) }}>Reset filters</button></p>}
  </div>
}
function OfficerDetail({ officer, officers, access, service, open }: { officer: Officer; officers: readonly Officer[]; access: AccessSnapshot; service: PeopleService; open: (overlay: Overlay) => void }) {
  const [role, setRole] = useState<StaffRole | ''>(officer.role ?? ''), guard = officerGuard(officer, officers, access), changed = role !== '' && role !== officer.role
  return <>
    <header><div><p className="admin-kicker">Selected officer</p><h3>{officer.name}</h3></div><span className="admin-role">{officer.role ?? 'No role'}</span></header>
    <DetailList items={[
      { label: 'Affiliation', value: officer.affiliation ?? 'Not recorded' }, { label: 'Email', value: officer.email }, { label: 'Status', value: <OfficerStatus officer={officer} /> },
      { label: 'Assigned scopes', value: officer.scopes.length ? <ul className="admin-scopes">{officer.scopes.map(grant => <li key={grant.id}><span>{kindLabel[grant.kind]} · {grant.label}</span><button type="button" disabled={!service.removeScope.available} onClick={() => open({ kind: 'remove-scope', officer, grant })} aria-label={`Remove ${grant.label}`}>Remove</button></li>)}</ul> : 'None' },
    ]} />
    {officer.scopes.length > 0 && !service.removeScope.available && <p className="admin-help">{service.removeScope.reason}</p>}
    <FormField id="officer-role-select" label="Role" required help="The role shown elsewhere changes only after the server confirms it.">{props => <select {...props} disabled={Boolean(guard)} value={role} onChange={e => setRole(e.target.value as StaffRole)}>{!officer.role && <option value="">No role</option>}{roles.map(item => <option key={item.id} value={item.id}>{item.id} — {item.summary}</option>)}</select>}</FormField>
    {guard && <GuardNote><strong>Protected account:</strong> {guard}</GuardNote>}
    <div className="admin-savebar">
      <Button disabled={!changed || Boolean(guard)} onClick={() => { if (changed) open({ kind: 'role', officer, role }) }}>Review role change</Button>
      <Button disabled={!officer.active || !officer.role} onClick={() => open({ kind: 'scope', officerId: officer.id })}>Assign scope</Button>
      <Button className={officer.active ? 'admin-danger' : undefined} disabled={Boolean(guard)} onClick={() => open({ kind: 'active', officer })}>{officer.active ? 'Deactivate officer' : 'Reactivate officer'}</Button>
    </div>
  </>
}
export function People({ access, service, basePath, onSignOut, home }: { access: AccessSnapshot; service: PeopleService; basePath?: string; onSignOut?: () => Promise<void>; home: ReactNode }) {
  const allowed = canEnter(access, 'people'), identity = access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : ''
  const team = allowed && can(access, 'team.manage'), pii = allowed && can(access, 'contact.view_pii')
  const officers = useResource(service.officers, team ? identity : null), targets = useResource(service.targets, team ? identity : null)
  const invitations = useResource(service.invitations, team ? identity : null), participants = useResource(service.participants, pii ? identity : null)
  const [selectedId, setSelectedId] = useState(''), [filter, setFilter] = useState(noFilter), [notice, setNotice] = useState(''), [now] = useState(() => Date.now())
  // The last overlay stays rendered while its dialog animates out; the serial remounts the form each time it opens.
  const [overlay, setOverlay] = useState<{ value: Overlay; serial: number } | null>(null), [shown, setShown] = useState(false)
  const detail = useRef<HTMLElement>(null)
  const open = (value: Overlay) => { setNotice(''); setOverlay(previous => ({ value, serial: (previous?.serial ?? 0) + 1 })); setShown(true) }
  const close = () => setShown(false)
  const done = (reload: () => void) => (message: string) => { close(); setNotice(message); reload() }
  const list = officers.resource.data, synthetic = service.officers.origin === 'synthetic'
  const needle = filter.query.toLowerCase()
  const visible = list.filter(officer => (!filter.role || officer.role === filter.role) && (!filter.state || officer.active === (filter.state === 'active')) && [officer.name, officer.role ?? '', officer.affiliation ?? '', ...officer.scopes.map(grant => grant.label)].some(value => value.toLowerCase().includes(needle)))
  const selected = visible.find(officer => officer.id === selectedId) ?? visible[0]
  const [inspect, setInspect] = useState(0)
  useEffect(() => { if (inspect && window.matchMedia('(max-width: 1279px)').matches) detail.current?.focus() }, [inspect])
  const states = invitations.resource.data.map(invitation => invitationState(invitation, now))
  const active = list.filter(officer => officer.active), grants = active.flatMap(officer => officer.scopes)
  const officerCount = count(officers.resource), inviteCount = count(invitations.resource)
  const tabs: TabItem[] = []
  if (team) tabs.push({ id: 'team', label: 'Officer team & scopes', count: officerCount === null ? undefined : String(officerCount), content:
    <ResourceBoundary status={officers.resource.status} denial={officers.resource.denial} retry={officers.reload} empty={{ title: 'No officer accounts', description: 'No staff accounts are recorded.' }}>
      <div className="admin-split"><div className="admin-stack">
        <OfficerFilters applied={filter} onApply={setFilter} />
        <p role="status" className="admin-help">{visible.length} of {list.length} officers shown</p>
        {visible.length > 0 && <RecordTable caption="Officer team" rows={visible} selectedId={selected?.id} columns={[
          { key: 'name', label: 'Officer', render: officer => <>{officer.name}{access.status === 'active' && access.identity === officer.id && ' (you)'}<small>{officer.affiliation ?? 'Affiliation not recorded'}</small></> },
          { key: 'role', label: 'Role', render: officer => <span className="admin-role">{officer.role ?? 'No role'}</span> },
          { key: 'status', label: 'Status', render: officer => <OfficerStatus officer={officer} /> },
          { key: 'scope', label: 'Scope', render: scopeSummary },
        ]} actions={officer => { const guard = officerGuard(officer, list, access); return <><button type="button" className="admin-link" onClick={() => { setSelectedId(officer.id); setInspect(value => value + 1) }} aria-label={`Inspect ${officer.name}`}>Inspect <span aria-hidden="true">›</span></button><ActionMenu label="Actions" accessibleLabel={`Actions for ${officer.name}`} actions={[
          { label: 'Assign scope', disabled: !officer.active || !officer.role, onSelect: () => open({ kind: 'scope', officerId: officer.id }) },
          { label: officer.active ? 'Deactivate officer' : 'Reactivate officer', danger: officer.active, disabled: Boolean(guard), onSelect: () => open({ kind: 'active', officer }) },
        ]} /></> }} />}
      </div>
      {selected && <aside className="admin-card admin-detail" ref={detail} tabIndex={-1} aria-label={`Details for ${selected.name}`}><OfficerDetail key={`${selected.id}:${selected.role}:${selected.active}`} officer={selected} officers={list} access={access} service={service} open={open} /></aside>}
      </div>
    </ResourceBoundary> })
  if (team) tabs.push({ id: 'invitations', label: 'Email-bound invitations', count: inviteCount === null ? undefined : String(inviteCount), content:
    <ResourceBoundary status={invitations.resource.status} denial={invitations.resource.denial} retry={invitations.reload} empty={{ title: 'No officer invitations', description: 'No invitations have been issued.' }}>
      <RecordTable caption="Officer invitations" rows={invitations.resource.data} columns={[
        { key: 'name', label: 'Invited officer', render: invitation => <>{invitation.name ?? 'Name not recorded'}<small>{invitation.email}</small></> },
        { key: 'role', label: 'Role', render: invitation => <span className="admin-role">{invitation.role}</span> },
        { key: 'state', label: 'State', render: invitation => { const state = invitationState(invitation, now); return <RecordStatus tone={state === 'accepted' ? 'live' : state === 'pending' ? 'info' : state === 'expired' ? 'warning' : 'off'}>{{ pending: 'Pending acceptance', expired: 'Expired', revoked: 'Revoked', accepted: 'Accepted' }[state]}</RecordStatus> } },
        { key: 'date', label: 'Date', render: invitation => invitation.acceptedAt ? `Accepted ${date(invitation.acceptedAt)}` : invitation.revokedAt ? `Revoked ${date(invitation.revokedAt)}` : `${Date.parse(invitation.expiresAt) <= now ? 'Expired' : 'Expires'} ${date(invitation.expiresAt)}` },
      ]} actions={invitation => { const state = invitationState(invitation, now); return state === 'pending' ? <button type="button" className="admin-link" disabled={!service.revokeInvitation.available} onClick={() => open({ kind: 'revoke-invitation', invitation })} aria-label={`Revoke invitation for ${invitation.email}`}>Revoke <span aria-hidden="true">›</span></button> : state === 'expired' ? <button type="button" className="admin-link" disabled={!service.invite.available} onClick={() => open({ kind: 'invite', initial: { email: invitation.email, name: invitation.name ?? '', role: invitation.role } })} aria-label={`Reissue invitation for ${invitation.email}`}>Reissue <span aria-hidden="true">›</span></button> : <span className="admin-help">No action needed</span> }} />
      {!service.revokeInvitation.available && <p className="admin-help">{service.revokeInvitation.reason}</p>}
    </ResourceBoundary> })
  tabs.push({ id: 'participants', label: 'Participants & subscribers', count: 'No account', content: <div className="admin-stack">
    <div className="admin-callout admin-callout--muted"><strong>Participants are not staff</strong><p>They register, submit forms or subscribe without an account. Addresses stay masked here, and consent is shown separately from any email suppression.</p></div>
    {!pii ? <ResourceBoundary status="denied" denial={access.status === 'active' && access.permissions.includes('contact.view_pii') ? 'mfa' : 'permission'}>{null}</ResourceBoundary> : <ResourceBoundary status={participants.resource.status} denial={participants.resource.denial} retry={participants.reload} empty={{ title: 'No participants', description: 'No participant contacts are recorded.' }}>
      <RecordTable caption="Participants and subscribers" rows={participants.resource.data} columns={[
        { key: 'name', label: 'Participant', render: person => <>{person.name}<small>{person.maskedEmail} · masked</small></> },
        { key: 'affiliation', label: 'Affiliation', render: person => person.affiliation ?? 'Not recorded' },
        { key: 'consent', label: 'Branch updates', render: person => <RecordStatus tone={person.suppression ? 'warning' : person.consent === 'opted_in' ? 'live' : person.consent === 'pending_double_opt_in' ? 'info' : 'off'}>{person.suppression ? `Suppressed · ${suppressionLabel[person.suppression]}` : consentLabel[person.consent]}</RecordStatus> },
      ]} actions={person => <button type="button" className="admin-link" onClick={() => open({ kind: 'participant', participant: person })} aria-label={`Consent detail for ${person.name}`}>Consent detail <span aria-hidden="true">›</span></button>} />
    </ResourceBoundary>}
  </div> })
  const value = overlay?.value, common = { onCancel: close, service }
  const dialog: Record<Overlay['kind'], { title: string; kicker: string }> = {
    invite: { title: 'Invite an officer', kicker: 'Email-bound invitation' }, scope: { title: 'Assign event, session or form scope', kicker: 'Resource scope' }, role: { title: 'Confirm role change', kicker: 'Staff role' },
    active: { title: value?.kind === 'active' && !value.officer.active ? 'Reactivate officer?' : 'Deactivate officer?', kicker: 'Staff access' }, 'remove-scope': { title: 'Remove scope?', kicker: 'Resource scope' }, 'revoke-invitation': { title: 'Revoke invitation?', kicker: 'Email-bound invitation' },
    export: { title: 'Export participants', kicker: 'Confidential export' }, participant: { title: 'Consent detail', kicker: 'Participant without an account' },
  }
  const denied = !can(access, 'exports.csv') && 'Your current role or session cannot export participants.'
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'People, teams & access', crumbs: ['People & Access'] }} introduction="Manage officer accounts, scopes and invitations separately from participants and subscribers."
    tasks={team ? <><h2 className="admin-tasks__title">Access actions</h2><ul>
      <TaskButton title="Invite an officer" hint="Send an invitation tied to one verified email address" blocked={!service.invite.available && service.invite.reason} onClick={() => open({ kind: 'invite' })} />
      <TaskButton title="Assign event or form scope" hint="Give an officer access to a specific resource" blocked={officers.resource.status !== 'populated' && 'Officer records are not available.'} onClick={() => open({ kind: 'scope' })} />
      <TaskButton title="Export participants" hint="Sanitized, consent-filtered and recorded" blocked={denied || (!service.exportParticipants.available && service.exportParticipants.reason)} onClick={() => open({ kind: 'export' })} />
    </ul></> : <p>Team management permission is required.</p>}>
    <AccessBoundary access={access} hub="people" action={home}>
      <div className="overview-context"><span>ADMIN-011</span><Provenance origin={service.officers.origin} /></div>
      <OperationalLedger items={[
        { label: 'Officer accounts', value: officerCount, note: officerCount === null ? 'Officer data unavailable' : `${active.length} active · ${list.length - active.length} inactive` },
        { label: 'Assigned scopes', value: officerCount === null ? null : grants.length, note: officerCount === null ? 'Scope data unavailable' : `${grants.filter(grant => grant.kind === 'event').length} event · ${grants.filter(grant => grant.kind === 'event_session').length} session · ${grants.filter(grant => grant.kind === 'form').length} form` },
        { label: 'Pending invitations', value: inviteCount === null ? null : states.filter(state => state === 'pending').length, note: inviteCount === null ? 'Invitation data unavailable' : `${states.filter(state => state === 'expired').length} expired` },
        { label: 'Participants', value: count(participants.resource), note: count(participants.resource) === null ? 'Participant data unavailable' : 'Addresses masked' },
      ]} />
      <section className="admin-workspace" aria-label="People and access records" tabIndex={-1}>
        {notice && <Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification>}
        <Tabs label="People and access sections" tabs={tabs} />
      </section>
      <footer className="overview-footer"><p>{synthetic && 'All identities and counts are synthetic. '}The server checks every change shown here.</p></footer>
      <AdminDialog open={shown} title={value ? dialog[value.kind].title : 'Details'} kicker={value && dialog[value.kind].kicker} className={value?.kind === 'participant' ? 'admin-dialog--drawer' : ''} onClose={close}>{value && <div key={overlay.serial}>
        {value.kind === 'invite' && <InviteForm {...common} initial={value.initial} onDone={done(invitations.reload)} />}
        {value.kind === 'scope' && <ResourceBoundary status={targets.resource.status === 'empty' ? 'populated' : targets.resource.status} denial={targets.resource.denial} retry={targets.reload}><ScopeForm {...common} officers={list} targets={targets.resource.data} officerId={value.officerId} onDone={done(officers.reload)} /></ResourceBoundary>}
        {value.kind === 'role' && <RoleForm {...common} officer={value.officer} role={value.role} onDone={done(officers.reload)} />}
        {value.kind === 'active' && <ActiveForm {...common} officer={value.officer} onDone={done(officers.reload)} />}
        {value.kind === 'remove-scope' && <ConfirmForm operation={service.removeScope} input={{ grantId: value.grant.id }} label="Remove scope" done={`${value.grant.label} removed from ${value.officer.name}.`} onCancel={close} onDone={done(officers.reload)}><p>Remove <strong>{value.grant.label}</strong> from <strong>{value.officer.name}</strong>? Their role stays the same.</p></ConfirmForm>}
        {value.kind === 'revoke-invitation' && <ConfirmForm operation={service.revokeInvitation} input={{ id: value.invitation.id }} label="Revoke invitation" done={`Invitation for ${value.invitation.email} revoked.`} onCancel={close} onDone={done(invitations.reload)}><p>The link sent to <strong>{value.invitation.email}</strong> will stop working. The record is kept.</p></ConfirmForm>}
        {value.kind === 'export' && <ExportForm {...common} synthetic={synthetic} onDone={done(() => {})} />}
        {value.kind === 'participant' && <div className="admin-form"><DetailList items={[
          { label: 'Name', value: value.participant.name }, { label: 'Email', value: `${value.participant.maskedEmail} (masked)` }, { label: 'Affiliation', value: value.participant.affiliation ?? 'Not recorded' },
          { label: 'Branch updates', value: consentLabel[value.participant.consent] }, { label: 'Topics', value: Object.entries(value.participant.topics).filter(([, on]) => on).map(([topic]) => topic).join(', ') || 'None' },
          { label: 'Consent recorded', value: value.participant.consentRecordedAt ? date(value.participant.consentRecordedAt) : 'Not recorded' }, { label: 'Email suppression', value: value.participant.suppression ? suppressionLabel[value.participant.suppression] : 'None' },
        ]} /><div className="admin-savebar"><Button onClick={close}>Close</Button></div></div>}
      </div>}</AdminDialog>
    </AccessBoundary>
  </AdminShell>
}

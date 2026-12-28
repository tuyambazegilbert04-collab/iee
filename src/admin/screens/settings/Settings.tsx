import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import { can, canEnter, SETTINGS_PATH } from '../../auth/access'
import type { AccessSnapshot } from '../../auth/access'
import { AdminDialog } from '../../components/AdminDialog'
import { OperationalLedger } from '../../components/Editorial'
import { ErrorSummary, FormField } from '../../components/Forms'
import { DetailList, GuardNote, RecordStatus, RecordTable } from '../../components/Records'
import { AccessBoundary, Notification, Provenance, ResourceBoundary } from '../../components/States'
import { useSubmit } from '../../data/operation'
import type { Operation } from '../../data/operation'
import { useResource } from '../../data/resource'
import type { ErasureStatus, IdentitySettings, MediaPolicy, ProviderId, ProviderSnapshot, SettingsService } from '../../services/settings'
import { AdminShell } from '../../shell/AdminShell'
import { Button } from '../../../components/ui'
import { WORKING_BRANCH_IDENTITY as branch } from '../../../types/governance'
import { identityErrors, observation, policyErrors, STALE_HOURS } from './rules'
import type { FieldErrors } from './rules'
/** Edit → validate → confirm → save. A rejected save keeps the draft; reset returns to the committed values. */
function ConfirmedForm<T>({ committed, operation, validate, same, title, submitLabel, confirm, onSaved, onReset, children }: { committed: T; operation: Operation<T>; validate: (value: T) => FieldErrors; same: (a: T, b: T) => boolean; title: string; submitLabel: string; confirm: (value: T) => ReactNode; onSaved: () => void; onReset: () => void; children: (value: T, change: (value: T) => void, error: (fieldId: string) => string | undefined) => ReactNode }) {
  const [draft, setDraft] = useState<T | null>(null), [errors, setErrors] = useState<FieldErrors>([]), [attempt, setAttempt] = useState(0), [confirming, setConfirming] = useState(false)
  const { pending, failure, submit, clear } = useSubmit()
  // Once a save is reflected in the committed values, drop the draft so the next edit starts from their revision.
  const value = draft && !same(draft, committed) ? draft : committed, dirty = value !== committed
  const review = (event: FormEvent) => { event.preventDefault(); clear(); const found = validate(value); setErrors(found); setAttempt(n => n + 1); if (!found.length) setConfirming(true) }
  const save = async () => { if (operation.available && await submit(signal => operation.run(value, signal)) === 'committed') { setConfirming(false); onSaved() } }
  return <form onSubmit={review} noValidate className="admin-form">
    <ErrorSummary title="Check these settings" errors={errors} focusKey={attempt} />
    {children(value, next => { setDraft(next); setErrors([]) }, fieldId => errors.find(error => error.fieldId === fieldId)?.message)}
    {!operation.available && <GuardNote>{operation.reason}</GuardNote>}
    <div className="admin-savebar"><span className="admin-help" role="status">{dirty ? 'Unsaved changes' : 'No unsaved changes'}</span><Button type="submit" variant="pill-solid" disabled={!operation.available || !dirty}>{submitLabel}</Button><Button disabled={!dirty} onClick={() => { setDraft(null); setErrors([]); clear(); onReset() }}>Reset</Button></div>
    <AdminDialog open={confirming} kicker="Confirm change" title={title} onClose={() => setConfirming(false)}><div className="admin-form">
      <ErrorSummary title="The change was not saved" errors={failure ? [{ message: `${failure.message} Your values are kept.` }] : []} focusKey={attempt} />
      {confirm(value)}
      <div className="admin-savebar"><Button variant="pill-solid" disabled={pending} onClick={save}>{pending ? 'Saving…' : 'Confirm and save'}</Button><Button data-initial-focus onClick={() => setConfirming(false)}>Cancel</Button></div>
    </div></AdminDialog>
  </form>
}
function Fold({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="admin-card admin-fold"><details open><summary><h2 id={`${id}-title`}>{title}</h2></summary><div><p className="admin-help">{description}</p>{children}</div></details></section>
}
const providers: readonly { id: ProviderId; label: string }[] = [{ id: 'brevo', label: 'Brevo email' }, { id: 'imagekit', label: 'ImageKit media' }]
const metric = (key: string) => key.replaceAll('_', ' ')
function Observation({ snapshot, now }: { snapshot: ProviderSnapshot | undefined; now: number }) {
  const { state, hours } = observation(snapshot, now)
  if (state === 'unconfigured') return <RecordStatus tone="off">Unconfigured · status unknown</RecordStatus>
  if (state === 'stale') return <RecordStatus tone="warning">Stale · last checked {hours === null ? 'at an unknown time' : `${hours} hours ago`}</RecordStatus>
  return <><RecordStatus tone={state === 'ok' ? 'live' : 'warning'}>{state === 'ok' ? snapshot!.provider === 'backups' ? 'Reported OK' : 'Reachable' : 'Degraded'} · checked {hours} {hours === 1 ? 'hour' : 'hours'} ago</RecordStatus>{Object.entries(snapshot!.metrics).map(([key, used]) => <span key={key} className="admin-help">{metric(key)}: {used.toLocaleString()}{snapshot!.allowance[key] !== undefined && ` of ${snapshot!.allowance[key].toLocaleString()}`}</span>)}</>
}
function ErasureObservation({ status }: { status: ErasureStatus | undefined }) {
  if (!status) return <><RecordStatus tone="off">Status not available</RecordStatus><span className="admin-help">The journal status could not be read.</span></>
  const open = status.prepared + status.journaled, day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kigali' })
  return <>{status.isolated && <RecordStatus tone="warning">Recovery isolation active</RecordStatus>}<RecordStatus tone={open ? 'warning' : 'info'}>{open ? `${open} open ${open === 1 ? 'erasure' : 'erasures'}` : status.applied ? 'No open erasures' : 'No erasures recorded'}</RecordStatus>
    {open > 0 && <span className="admin-help">{status.prepared} awaiting the journal, {status.journaled} awaiting removal{status.oldestOpenAt && `. Oldest: ${day(status.oldestOpenAt)}`}</span>}{status.applied > 0 && <span className="admin-help">{status.applied} completed{status.lastAppliedAt && `. Latest: ${day(status.lastAppliedAt)}`}</span>}</>
}
export function Settings({ access, service, basePath = '/admin', onSignOut, home }: { access: AccessSnapshot; service: SettingsService; basePath?: string; onSignOut?: () => Promise<void>; home: ReactNode }) {
  const allowed = canEnter(access, 'system') && can(access, 'system.manage'), scope = allowed && access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : null
  const identity = useResource(service.identity, scope), policy = useResource(service.policy, scope), observed = useResource(service.providers, scope), erasure = useResource(service.erasure, scope)
  const [notice, setNotice] = useState(''), [boundary, setBoundary] = useState(false), [now] = useState(() => Date.now())
  const synthetic = service.identity.origin === 'synthetic'
  const saved = (message: string, reload: () => void) => () => { setNotice(message); reload() }
  const snapshot = (id: ProviderId) => observed.resource.data.find(row => row.provider === id)
  const known = observed.resource.status === 'populated' || observed.resource.status === 'empty', media = policy.resource.status === 'populated' ? policy.resource.data[0] : undefined
  const backup = observation(snapshot('backups'), now), brevo = observation(snapshot('brevo'), now)
  const words = { ok: 'Reachable', degraded: 'Degraded', stale: 'Stale', unconfigured: 'Unknown' } as const
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} page={{ title: 'System settings', crumbs: ['Analytics, Audit & Settings', 'System Settings'] }} subnav={<SystemNav basePath={basePath} current="settings" />}
    introduction="Manage institutional identity and media policy, and check provider and backup status. Provider keys are never shown or entered here."
    tasks={allowed ? <><h2 className="admin-tasks__title">Settings &amp; diagnostics</h2><ul>{[['settings-identity', 'Institutional identity & contact', 'Working names and the public address'], ['settings-policy', 'Media retention policy', 'Image versions and unused uploads'], ['settings-privacy', 'Privacy retention', 'How long personal data is kept'], ['settings-providers', 'Provider status', 'Brevo, ImageKit and Flickr, read-only'], ['settings-recovery', 'Backup & erasure journal', 'Recovery status, read-only']].map(([id, label, hint]) => <li key={id}><a className="admin-task" href={`#${id}`}><span><strong>{label}</strong><small>{hint}</small></span><span aria-hidden="true">›</span></a></li>)}</ul></> : <p>System management permission is required.</p>}>
    <AccessBoundary access={access} hub="system" action={home}>
      <div className="overview-context"><span>ADMIN-013</span><Provenance origin={service.identity.origin} /></div>
      <OperationalLedger items={[
        { label: 'Branding authorization', value: null, text: 'Working draft', note: 'IEEE and University of Rwanda confirmation pending' },
        { label: 'Image versions kept', value: media ? media.previousVersions + 1 : null, unit: 'versions', note: media ? `Current plus ${media.previousVersions} previous` : 'Policy data unavailable' },
        { label: 'Brevo email', value: null, text: known ? words[brevo.state] : '—', note: known && brevo.hours !== null ? `Checked ${brevo.hours} hours ago` : 'No verified observation' },
        { label: 'Off-site backup', value: null, text: !known ? '—' : backup.state === 'ok' ? `${backup.hours}h ago` : words[backup.state], note: known && backup.hours !== null ? `Last check ${backup.hours} hours ago` : 'No verified observation' },
      ]} />
      <section className="admin-workspace" aria-label="System settings" tabIndex={-1}>
        {notice && <Notification kind="success" onDismiss={() => setNotice('')}>{notice}{synthetic && ' Synthetic preview: no institutional record was changed.'}</Notification>}
        <div className="admin-callout" role="note"><strong>Names are provisional</strong><p>“{branch.fullName}” and “{branch.shortName}” are working names until IEEE and the University of Rwanda confirm them. Keep historical UR-CST attribution on historical records.</p></div>
        <div className="admin-settings"><div className="admin-stack">
          <Fold id="settings-identity" title="Institutional identity & public contact" description={identity.resource.data[0]?.revision === 0 ? 'Nothing is saved yet. These are the website’s built-in working names.' : 'These values can appear on the public website.'}>
            <ResourceBoundary status={identity.resource.status} denial={identity.resource.denial} retry={identity.reload} empty={{ title: 'No published identity', description: 'No identity or contact settings have been published. The website uses its built-in working names.' }}>{identity.resource.data[0] && <ConfirmedForm<IdentitySettings> committed={identity.resource.data[0]} operation={service.saveIdentity} validate={identityErrors} same={(a, b) => a.displayName === b.displayName && a.shortName === b.shortName && a.contactEmail === b.contactEmail} title="Save identity settings?" submitLabel="Review and save" onSaved={saved('Identity settings saved.', identity.reload)} onReset={identity.reload}
              confirm={value => <><p>These values will replace the current public names and contact address.</p><DetailList items={[{ label: 'Full name', value: value.displayName }, { label: 'Short name', value: value.shortName }, { label: 'Contact', value: value.contactEmail }]} /></>}>{(value, change, error) => <>
              <FormField id="identity-display" label="Proposed full display name" required error={error('identity-display')}>{props => <input {...props} value={value.displayName} onChange={e => change({ ...value, displayName: e.target.value })} />}</FormField>
              <div className="admin-pair"><FormField id="identity-short" label="Proposed short display name" required error={error('identity-short')}>{props => <input {...props} value={value.shortName} onChange={e => change({ ...value, shortName: e.target.value })} />}</FormField>
              <FormField id="identity-email" label="Public contact address" required error={error('identity-email')}>{props => <input {...props} type="email" value={value.contactEmail} onChange={e => change({ ...value, contactEmail: e.target.value })} />}</FormField></div>
              <DetailList items={[{ label: 'Branding authorization', value: 'Working identifier. Formal confirmation pending.' }, { label: 'Email Reply-To address', value: 'Managed with the verified Brevo sender, outside this screen.' }]} />
            </>}</ConfirmedForm>}</ResourceBoundary>
          </Fold>
          <Fold id="settings-policy" title="Operational & media retention policy" description="Referenced and protected media are never removed by these rules.">
            <ResourceBoundary status={policy.resource.status} denial={policy.resource.denial} retry={policy.reload}>{policy.resource.data[0] && <ConfirmedForm<MediaPolicy> committed={policy.resource.data[0]} operation={service.savePolicy} validate={policyErrors} same={(a, b) => a.previousVersions === b.previousVersions && a.abandonedHours === b.abandonedHours && a.orphanCleanup === b.orphanCleanup} title="Save media retention policy?" submitLabel="Review and save policy" onSaved={saved('Media retention policy saved.', policy.reload)} onReset={policy.reload}
              confirm={value => <><p>Lower limits can make more unused files eligible for permanent cleanup.</p><DetailList items={[{ label: 'Image versions kept', value: `Current plus ${value.previousVersions} previous` }, { label: 'Abandoned uploads', value: `Eligible after ${value.abandonedHours} hours` }, { label: 'Unused file cleanup', value: value.orphanCleanup ? 'Automatic, after a final reference check' : 'Off' }, { label: 'Recycle bin', value: 'Unchanged: an MFA-verified Admin must purge it manually.' }]} /></>}>{(value, change, error) => <>
              <div className="admin-pair"><FormField id="policy-versions" label="Image versions kept" required help="Versions in use are always kept.">{props => <select {...props} value={value.previousVersions} onChange={e => change({ ...value, previousVersions: Number(e.target.value) })}>{[...new Set([1, 2, value.previousVersions])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n + 1} (current plus {n} previous)</option>)}</select>}</FormField>
              <FormField id="policy-hours" label="Abandoned upload window in hours" required help="24 to 720. The owner default is 168 hours." error={error('policy-hours')}>{props => <input {...props} type="number" inputMode="numeric" min={24} max={720} step={1} value={Number.isNaN(value.abandonedHours) ? '' : value.abandonedHours} onChange={e => change({ ...value, abandonedHours: e.target.valueAsNumber })} />}</FormField></div>
              <label className="admin-check"><input type="checkbox" checked={value.orphanCleanup} onChange={e => change({ ...value, orphanCleanup: e.target.checked })} /><span><strong>Clean up unused files automatically</strong><small>Only files with no references, after a final check.</small></span></label>
              <DetailList items={[{ label: 'Recycle bin', value: 'Manual Admin purge only, with MFA. Automatic purge is not allowed.' }, { label: 'Critical email reserve', value: 'Set in the email quota ledger. It cannot be changed here.' }]} />
            </>}</ConfirmedForm>}</ResourceBoundary>
          </Fold>
          <Fold id="settings-privacy" title="Privacy & data retention" description="Approved policy, for reference. This screen cannot erase or restore records.">
            <RecordTable caption="Data retention policy" rows={[
              { id: 'forms', record: 'Attendance and forms', basis: 'Full name and email; phone is optional', rule: 'Up to 24 months, then personal details are removed' },
              { id: 'contact', record: 'Contact inquiries', basis: 'Confidential; needs permission and MFA to view', rule: '12 months after the inquiry is closed, or 24 months at most if it stays open' },
              { id: 'audit', record: 'Audit trail', basis: 'Staff account and action', rule: 'Kept permanently; entries cannot be edited' },
            ]} columns={[{ key: 'record', label: 'Record', render: row => row.record }, { key: 'basis', label: 'Information held', render: row => row.basis }, { key: 'rule', label: 'Retention', render: row => row.rule }]} />
          </Fold>
        </div>
        <div className="admin-stack">
          <section id="settings-providers" tabIndex={-1} className="admin-card admin-context" aria-labelledby="providers-title"><p className="admin-kicker">Read-only</p><h2 id="providers-title">Provider status</h2><p className="admin-help">Keys stay on the server. A successful check does not authorize sending email.</p>
            <ResourceBoundary status={observed.resource.status === 'empty' ? 'populated' : observed.resource.status} denial={observed.resource.denial} retry={observed.reload}><DetailList items={[...providers.map(({ id, label }) => ({ label, value: <Observation snapshot={snapshot(id)} now={now} /> })), { label: 'Flickr references', value: <><RecordStatus tone="info">Public links only · no key needed</RecordStatus>{snapshot('flickr') && <Observation snapshot={snapshot('flickr')} now={now} />}<span className="admin-help">Removing a local reference never deletes the Flickr photo.</span></> }]} /></ResourceBoundary>
          </section>
          <section id="settings-recovery" tabIndex={-1} className="admin-card admin-context" aria-labelledby="recovery-title"><p className="admin-kicker">Read-only</p><h2 id="recovery-title">Backup &amp; erasure journal</h2>
            <ResourceBoundary status={observed.resource.status === 'empty' ? 'populated' : observed.resource.status} denial={observed.resource.denial} retry={observed.reload}><DetailList items={[{ label: 'Encrypted off-site backup', value: <><Observation snapshot={snapshot('backups')} now={now} /><span className="admin-help">Marked stale after {STALE_HOURS} hours.</span></> }, { label: 'Erasure journal', value: <ErasureObservation status={erasure.resource.status === 'populated' ? erasure.resource.data[0] : undefined} /> }]} /></ResourceBoundary>
            <button type="button" className="admin-link" onClick={() => setBoundary(true)}>Why this is read-only <span aria-hidden="true">›</span></button>
          </section>
        </div></div>
      </section>
      <footer className="overview-footer"><p>{synthetic && 'All settings and observations are synthetic. '}Unknown values are never shown as healthy.</p></footer>
      <AdminDialog open={boundary} kicker="Security boundary" title="Why recovery and keys are read-only" onClose={() => setBoundary(false)}><div className="admin-form"><p>Backup keys, journal signing keys, restores and provider keys are handled by custodians outside the browser. A compromised browser session therefore cannot reach them.</p><div className="admin-savebar"><Button onClick={() => setBoundary(false)}>Close</Button></div></div></AdminDialog>
    </AccessBoundary>
  </AdminShell>
}
export function SystemNav({ basePath, current }: { basePath: string; current: 'activity' | 'settings' }) {
  return <nav className="admin-subnav" aria-label="Analytics, Audit and Settings sections"><Link to={`${basePath}/system`} aria-current={current === 'activity' ? 'page' : undefined}>Analytics &amp; Audit</Link><Link to={basePath + SETTINGS_PATH} aria-current={current === 'settings' ? 'page' : undefined}>System Settings</Link></nav>
}

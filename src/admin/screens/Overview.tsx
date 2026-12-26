import { useState } from 'react'
import { AdminShell } from '../shell/AdminShell'
import { AccessBoundary, Provenance, ResourceBoundary } from '../components/States'
import { AttentionPanel, OperationalLedger, StatusBadge } from '../components/Editorial'
import { AdminDialog } from '../components/AdminDialog'
import { can, canEnter } from '../auth/access'
import type { AccessSnapshot, HubId } from '../auth/access'
import type { Resource } from '../data/resource'
import { Button } from '../../components/ui'
import './overview.css'

export interface OverviewRecord {
  id: string
  title: string
  detail: string
  status: string
  hub: HubId
  permission: string
  activity: string
}

export function Overview({ access, resource, retry, basePath, onSignOut }: { access: AccessSnapshot; resource: Resource<OverviewRecord>; retry: () => void; basePath?: string; onSignOut?: () => Promise<void> }) {
  const [selected, setSelected] = useState<{ id: string; resource: Resource<OverviewRecord> } | null>(null)
  const records = resource.data.filter(record => canEnter(access, record.hub) && can(access, record.permission))
  const synthetic = resource.origin === 'synthetic'
  const available = resource.status === 'populated'
  const selectedRecord = available && selected?.resource === resource ? records.find(record => record.id === selected.id) : undefined
  const quickActions = <><h2>Quick actions</h2><ul><li><a href="#overview-pending">View pending tasks <span aria-hidden="true">↗</span></a></li><li><a href="#overview-activity">Read recent activity <span aria-hidden="true">↗</span></a></li><li><a href="#overview-services">Check service status <span aria-hidden="true">↗</span></a></li><li><a href="/">View public website <span aria-hidden="true">↗</span></a></li></ul></>
  return <AdminShell access={access} basePath={basePath} onSignOut={onSignOut} introduction={access.status === 'active' ? `Welcome, ${access.displayName}. Your branch workspace at a glance.` : 'Your branch workspace at a glance.'} tasks={canEnter(access, 'overview') ? quickActions : <p>Authorized staff access is required.</p>}>
    <AccessBoundary access={access} hub="overview">
      <div className="overview-context"><span>ADMIN-001 · {synthetic ? 'Local development' : 'Overview'}</span><Provenance origin={resource.origin} /></div>
      <OperationalLedger items={[
        { label: 'Pending tasks', value: available ? records.length : null, note: available ? synthetic ? 'Synthetic tasks visible to this role' : 'Tasks visible to this role' : 'Task data unavailable' },
        { label: 'Recent activity', value: available ? records.length : null, note: available ? synthetic ? 'Synthetic entries in this preview' : 'Entries visible to this role' : 'Activity data unavailable' },
        { label: 'Email capacity', value: null, note: 'Provider not connected' },
        { label: 'Media storage', value: null, note: 'Provider not connected' },
      ]} />
      <AttentionPanel key={access.status === 'active' ? `${access.identity}:${access.aal}` : access.status} tabs={[
        { id: 'priorities', label: 'Review your priorities', title: available && records.length ? 'A clear place to begin.' : 'Your next steps, in one place.', content: <><p>{available && records.length ? `${records.length} ${synthetic ? 'synthetic tasks illustrate the work' : 'tasks are'} available to your current role. Start with the pending list below.` : 'No actionable task data is available in this view. Review service readiness below.'}</p><a className="overview-panel-link" href="#overview-pending">View pending tasks <span aria-hidden="true">→</span></a></> },
        { id: 'activity', label: 'Follow branch activity', title: 'Keep the handover clear.', content: <><p>{synthetic ? 'Review the sample activity trail for context. These entries describe fictional workflow examples, not actions by branch officers.' : 'Review recent activity for context.'}</p><a className="overview-panel-link" href="#overview-activity">Read recent activity <span aria-hidden="true">→</span></a></> },
        { id: 'services', label: 'Understand service readiness', title: 'Know what is connected.', content: <><p>Authentication, operational data and external providers are not connected. Live totals and delivery capacity remain unknown.</p><a className="overview-panel-link" href="#overview-services">View service status <span aria-hidden="true">→</span></a></> },
      ]} />
      <div className="overview-content">
        <section id="overview-pending" className="overview-section" aria-labelledby="pending-title" tabIndex={-1} data-reveal>
          <header><div><p className="overview-eyebrow">Your work queue</p><h2 id="pending-title">Pending tasks</h2></div>{synthetic && <span className="overview-caption">Synthetic examples</span>}</header>
          <ResourceBoundary status={resource.status} denial={resource.denial} retry={retry}>
            {records.length ? <ul className="overview-records">{records.map(record => <li key={record.id}><div><StatusBadge tone="warning">{record.status}</StatusBadge><h3>{record.title}</h3><p>{record.detail}</p></div><button type="button" className="overview-text-action" onClick={() => setSelected({ id: record.id, resource })} aria-label={`Preview ${record.title}`}>Preview <span aria-hidden="true">→</span></button></li>)}</ul> : <div className="admin-state"><h3>No tasks available for this role</h3><p>Your current permissions do not include these tasks.</p></div>}
          </ResourceBoundary>
        </section>
        <section id="overview-activity" className="overview-section" aria-labelledby="activity-title" tabIndex={-1} data-reveal>
          <header><div><p className="overview-eyebrow">Workspace history</p><h2 id="activity-title">Recent activity</h2></div>{synthetic && <span className="overview-caption">Synthetic sequence</span>}</header>
          <ResourceBoundary status={resource.status} denial={resource.denial} retry={retry}>
            {records.length ? <ol className="overview-activity">{records.map((record, index) => <li key={record.id}><span className="overview-sequence" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><div><h3>{record.activity}</h3><p>{record.title}{synthetic && ' · Synthetic contributor'}</p>{synthetic && <small>Sample sequence {index + 1} · no live timestamp</small>}</div></li>)}</ol> : <div className="admin-state"><h3>No activity available for this role</h3><p>Only permitted activity is shown.</p></div>}
          </ResourceBoundary>
        </section>
        <section id="overview-services" className="overview-section overview-services" aria-labelledby="services-title" tabIndex={-1} data-reveal>
          <header><div><p className="overview-eyebrow">Connection readiness</p><h2 id="services-title">System &amp; providers</h2></div></header>
          <p>Live status is unavailable until authorized services are connected.</p>
          <dl>{[['Staff authentication', 'No live staff session'], ['Operational database', 'No administration data adapter'], ['Email delivery', 'Brevo is not activated'], ['Media library', 'ImageKit / Flickr are not connected']].map(([label, detail]) => <div key={label}><dt>{label}</dt><dd><StatusBadge>Unconfigured</StatusBadge><span>{detail}</span></dd></div>)}</dl>
          <p className="overview-caption">No health, uptime or capacity claim is made. Provider observations cannot authorize email delivery.</p>
        </section>
      </div>
      <footer className="overview-footer"><p>{synthetic && 'Development preview · '}Proposed institutional identity</p><p>Permissions here control presentation. Live authentication and server authorization remain required.</p></footer>
      <AdminDialog open={!!selectedRecord} title={synthetic ? 'Synthetic task preview' : 'Task preview'} onClose={() => setSelected(null)}><h3>{selectedRecord?.title}</h3><p>{selectedRecord?.detail}</p><p>Editing, publishing and delivery are not connected here; no institutional record is changed.</p><Button onClick={() => setSelected(null)}>Return to overview</Button></AdminDialog>
    </AccessBoundary>
  </AdminShell>
}

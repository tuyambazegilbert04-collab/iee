// Development-only fixtures. This module is reachable exclusively through Vite's DEV gate.
import { useEffect, useMemo, useState } from 'react'
import { AdminApp } from '../admin/AdminApp'
import { createSyntheticServices, createSyntheticStore } from './syntheticServices'
import type { SyntheticOptions } from './syntheticServices'
import { useLocation } from 'react-router'
import { AdminShell } from '../admin/shell/AdminShell'
import { motionDiagnostics } from '../admin/motion/useAdminMotion'
import type { MotionMode } from '../admin/motion/context'
import { MotionProvider } from '../admin/motion/MotionProvider'
import { AdminDialog } from '../admin/components/AdminDialog'
import { AccessBoundary, Notification, ResourceBoundary } from '../admin/components/States'
import { AttentionPanel, OperationalLedger, QuotaMeter, StatusBadge } from '../admin/components/Editorial'
import { DataTable } from '../admin/components/DataTable'
import { MetricValue } from '../admin/components/MetricValue'
import { ActionMenu } from '../admin/components/ActionMenu'
import { ReviewForm } from '../admin/components/Forms'
import { can, canEnter, canForResource, hubs, resolveAdminRoute, roleHubs, rolePermissions as permissions } from '../admin/auth/access'
import type { AccessSnapshot, StaffRole } from '../admin/auth/access'
import { useCollection } from '../admin/data/resource'
import type { ResourceStatus } from '../admin/data/resource'
import { AdapterError } from '../admin/data/errors'
import { Button } from '../components/ui'
import '../admin/styles/admin.css'
import './admin-lab.css'
const rows = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((name, index) => ({ id: `fixture-${index}`, name: `Synthetic fixture ${name}`, status: index % 2 ? 'Draft fixture' : 'Review fixture' }))
const columns = [{ key: 'name', label: 'Name', value: (row: typeof rows[number]) => row.name }, { key: 'status', label: 'Status', value: (row: typeof rows[number]) => row.status, render: (row: typeof rows[number]) => <StatusBadge>{row.status}</StatusBadge> }]
let loads = 0, aborted = 0, saves = 0
function pause(signal: AbortSignal, duration: number) { return new Promise<void>((resolve, reject) => { if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return } const onAbort = () => { clearTimeout(timer); aborted++; reject(new DOMException('Aborted', 'AbortError')) }; const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve() }, duration); signal.addEventListener('abort', onAbort, { once: true }) }) }
declare global { interface Window { __ADMIN_COMPONENT_LAB?: () => { controllers: number; active: number; loads: number; aborted: number; saves: number } } }
export function Component() {
  const [composition, setComposition] = useState('overview')
  const [role, setRole] = useState<StaffRole>('ADMIN'), [aal, setAal] = useState<'aal1' | 'aal2'>('aal2'), [session, setSession] = useState('active'), [resource, setResource] = useState<ResourceStatus>('populated'), [mode, setMode] = useState<MotionMode>('normal'), [mounted, setMounted] = useState(true), [slow, setSlow] = useState(false), [rejectSave, setRejectSave] = useState(false), [stale, setStale] = useState(false), [gaps, setGaps] = useState(false)
  useEffect(() => { window.__ADMIN_COMPONENT_LAB = () => ({ ...motionDiagnostics(), loads, aborted, saves }); return () => { delete window.__ADMIN_COMPONENT_LAB } }, [])
  const access: AccessSnapshot = session === 'active' ? { status: 'active', identity: `synthetic-${role}`, displayName: 'Synthetic development reviewer', role, aal, permissions: permissions[role], branchPermissions: role === 'ADMIN' ? permissions[role] : [], resourceGrants: [{ kind: 'event', id: 'fixture-event-1', operations: ['events.manage'] }], hubs: roleHubs[role] } : { status: session as 'resolving' | 'signed-out' | 'restricted', message: 'Development access scenario; no live authentication is connected.' }
  return <><section className="admin-lab-tools" aria-label="Development component controls"><details><summary>Development controls · synthetic preview, no live operations</summary><div>
    <label>Composition<select aria-label="Composition" value={composition} onChange={e => setComposition(e.target.value)}><option value="overview">Administration screens</option><option value="components">Component workbench</option></select></label>
    <label>Staff role<select aria-label="Staff role" value={role} onChange={e => setRole(e.target.value as StaffRole)}>{Object.keys(permissions).map(r => <option key={r}>{r}</option>)}</select></label>
    <label>Assurance<select aria-label="Assurance" value={aal} onChange={e => setAal(e.target.value as typeof aal)}><option>aal1</option><option>aal2</option></select></label>
    <label>Session<select aria-label="Session" value={session} onChange={e => setSession(e.target.value)}>{['active', 'resolving', 'signed-out', 'restricted'].map(s => <option key={s}>{s}</option>)}</select></label>
    <label>Resource state<select aria-label="Resource state" value={resource} onChange={e => setResource(e.target.value as ResourceStatus)}>{['unconfigured', 'loading', 'empty', 'populated', 'error', 'denied'].map(s => <option key={s}>{s}</option>)}</select></label>
    <label>Motion<select aria-label="Motion" value={mode} onChange={e => setMode(e.target.value as MotionMode)}>{['normal', 'unavailable', 'initialization-failure'].map(m => <option key={m}>{m}</option>)}</select></label>
    <label><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} />Slow adapter</label><label><input type="checkbox" checked={rejectSave} onChange={e => setRejectSave(e.target.checked)} />Reject save</label><label><input type="checkbox" checked={stale} onChange={e => setStale(e.target.checked)} />Stale observations</label><label><input type="checkbox" checked={gaps} onChange={e => setGaps(e.target.checked)} />Live contract gaps</label><button type="button" onClick={() => setMounted(!mounted)}>{mounted ? 'Unmount preview' : 'Mount preview'}</button>
  </div></details></section>{mounted && <MotionProvider mode={mode}>{composition === 'overview' ? <Screens onSignOut={async () => setSession('signed-out')} access={access} resource={resource} slow={slow} rejectSave={rejectSave} stale={stale} gaps={gaps} /> : <Preview access={access} resource={resource} slow={slow} rejectSave={rejectSave} />}</MotionProvider>}</>
}
function Preview({ access, resource, slow, rejectSave }: { access: AccessSnapshot; resource: ResourceStatus; slow: boolean; rejectSave: boolean }) {
  const location = useLocation(), route = resolveAdminRoute(location.pathname, '/__dev/admin'), current = hubs.find(h => h.id === route?.hub) ?? hubs[0]
  const [retry, setRetry] = useState(0), [review, setReview] = useState<readonly string[] | null>(null), [notice, setNotice] = useState(false)
  const allowed = canEnter(access, current.id)
  const scope = allowed && access.status === 'active' ? `${access.identity}:${access.aal}:${current.id}:${resource}` : null
  const adapter = useMemo(() => ({ origin: 'synthetic' as const, load: async (signal: AbortSignal) => { loads++; const delay = slow ? 900 : 30 + retry; await pause(signal, delay); if (resource === 'error') throw new Error('Synthetic rejected request'); if (resource === 'denied') throw new AdapterError('permission', 'Synthetic refusal'); return { status: resource, data: resource === 'populated' ? rows : [] } } }), [resource, slow, retry])
  const result = useCollection(adapter, scope)
  return <AdminShell access={access} basePath="/__dev/admin"><AccessBoundary access={access} hub={current.id}>
    <OperationalLedger items={[{ label: 'Active sessions', value: null, note: 'Live adapter unconfigured' }, { label: 'Pending approvals', value: null, note: 'No operational counts' }, { label: 'Email capacity', value: null, note: 'Reservation authority required' }, { label: 'Media storage', value: null, note: 'Provider observation unavailable' }]} />
    <AttentionPanel tabs={[{ id: 'review', label: 'Review and publish', title: 'Find your next review', content: <p>Reusable editorial attention panel. No live approval queue is connected.</p> }, { id: 'activity', label: 'Coordinate activities', title: 'Support an activity', content: <p>Session controls will use verified resource scopes and server permission checks.</p> }, { id: 'system', label: 'Monitor capacity', title: 'Understand operational capacity', content: <p>Provider observations remain separate from authoritative reservations.</p> }]} />
    <section className="admin-workspace"><h2>Reusable component workbench</h2><p>This is the same development composition for each hub, not a completed administration screen.</p><div className="admin-capability" role="status">{can(access, 'content.publish') ? 'Publication presentation: permission + aal2 available; server still authoritative.' : 'Publication presentation: restricted or MFA required.'}</div>
      <ResourceBoundary status={result.status} retry={() => setRetry(retry + 1)}><DataTable rows={result.data} columns={columns} caption="Synthetic review records" scope={scope ?? ''} onReview={setReview} /></ResourceBoundary>
      <Button disabled={!canForResource(access, 'events.manage', 'event', 'fixture-event-1')} onClick={() => setNotice(true)}>Preview assigned event action</Button><QuotaMeter used={null} limit={null} /><section aria-label="Synthetic motion examples"><h3>Synthetic motion examples — not operational data</h3><MetricValue value={42} /><QuotaMeter used={2} limit={10} /></section><ActionMenu label="Component actions" actions={[{ label: 'Preview notification', onSelect: () => setNotice(true) }, { label: 'Live mutation unavailable', disabled: true, onSelect: () => {} }]} /><ReviewForm key={scope} save={async (_value, signal) => { saves++; await pause(signal, slow ? 900 : 100); if (rejectSave) throw new Error('Synthetic rejection') }} />
      <Button onClick={() => setNotice(true)}>Preview success notice</Button>{notice && <Notification kind="success" onDismiss={() => setNotice(false)}>Development action confirmed by a synthetic adapter. No institutional record was changed.</Notification>}
      <AdminDialog open={review !== null} title="Review selected records" onClose={() => setReview(null)}><p>{review?.length ?? 0} synthetic records selected. No destructive operation is connected.</p><Button onClick={() => { setReview(null); setNotice(true) }}>Confirm preview</Button></AdminDialog>
    </section>
  </AccessBoundary></AdminShell>
}

function Screens({ access, resource, slow, rejectSave, stale, gaps, onSignOut }: { onSignOut: () => Promise<void>; access: AccessSnapshot; resource: ResourceStatus; slow: boolean; rejectSave: boolean; stale: boolean; gaps: boolean }) {
  const [store] = useState(createSyntheticStore)
  const role = access.status === 'active' ? access.role : undefined
  const services = useMemo(() => { const options: SyntheticOptions = { status: resource, delay: slow ? 900 : 30, reject: rejectSave, stale, gaps, role, pause, onLoad: () => { loads++ }, onSave: () => { saves++ } }; return createSyntheticServices(options, store) }, [resource, slow, rejectSave, stale, gaps, store, role])
  return <AdminApp basePath="/__dev/admin" access={access} services={services} onSignOut={onSignOut} />
}

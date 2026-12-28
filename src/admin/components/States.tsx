import type { ReactNode } from 'react'
import type { AccessSnapshot, HubId } from '../auth/access'
import { canEnter } from '../auth/access'
import type { DataOrigin, ResourceStatus } from '../data/resource'
import type { Denial } from '../data/errors'
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui'
import { StatusBadge } from './Editorial'
export function AccessBoundary({ access, hub, action, children }: { access: AccessSnapshot; hub: HubId; action?: ReactNode; children: ReactNode }) {
  if (access.status === 'resolving') return <LoadingState label="Resolving staff access" />
  if (access.status !== 'active') return <section className="admin-state" role="status"><h2>{access.status === 'signed-out' ? 'Sign in required' : 'Restricted access'}</h2><p>{access.message ?? 'An authorized authentication adapter is required. No protected data was requested.'}</p></section>
  if (!canEnter(access, hub)) {
    const mfa = access.aal === 'aal1' && access.hubs.includes(hub)
    return <section className={`admin-state admin-boundary admin-boundary--${mfa ? 'mfa' : 'restricted'}`} role="status"><div><h2>{mfa ? 'MFA verification required' : 'Restricted access'}</h2><p>{mfa ? 'This area needs multi-factor verification (aal2) in the current session. No protected records were requested.' : 'This management area is unavailable with the current permissions. Server authorization remains required.'}</p>{action}</div></section>
  }
  return children
}
const denials: Record<Denial, { title: string; message: string }> = {
  permission: { title: 'Permission denied', message: 'The server refused this request for your current role or scope. This is not an empty collection.' },
  mfa: { title: 'MFA verification required', message: 'Complete multi-factor verification, then try again. No records were returned.' },
  session: { title: 'Session expired', message: 'Sign in again to continue. No records were returned.' },
}
/** The retry button unmounts while loading, so hand focus to its nearest programmatic region (section or main). */
function retryFrom(button: HTMLElement, retry: () => void) {
  button.closest<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true })
  retry()
}
export function ResourceBoundary({ status, denial = 'permission', children, retry, empty }: { status: ResourceStatus; denial?: Denial; children: ReactNode; retry?: () => void; empty?: { title: string; description: string; action?: ReactNode } }) {
  const again = retry && <Button onClick={event => retryFrom(event.currentTarget, retry)}>Try again</Button>
  if (status === 'loading') return <div aria-busy="true"><LoadingState label="Loading collection" /></div>
  if (status === 'unconfigured') return <section className="admin-state"><h3>Data connection unconfigured</h3><p>No live administration adapter is enabled.</p></section>
  if (status === 'denied') return <section className="admin-state admin-denied" role="alert"><h3>{denials[denial].title}</h3><p>{denials[denial].message}</p>{again}</section>
  if (status === 'empty') return <EmptyState title={empty?.title ?? 'No records'} description={empty?.description ?? 'The configured collection is empty.'} action={empty?.action} />
  if (status === 'error') return <ErrorState title="Collection unavailable" message="The request failed. No static records were substituted." secondaryAction={again} />
  return children
}
export function Provenance({ origin }: { origin: DataOrigin }) {
  return origin === 'synthetic' ? <StatusBadge tone="warning">Synthetic · no live records</StatusBadge> : <StatusBadge tone="success">Live data source</StatusBadge>
}
export function Notification({ kind, children, onDismiss }: { kind: 'success' | 'error' | 'info'; children: ReactNode; onDismiss: () => void }) {
  return <div className={`admin-notice admin-notice--${kind}`} role={kind === 'error' ? 'alert' : 'status'}><span>{children}</span><button type="button" onClick={onDismiss} aria-label="Dismiss notification">×</button></div>
}

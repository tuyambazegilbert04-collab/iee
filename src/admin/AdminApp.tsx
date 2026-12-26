import { Link, useLocation } from 'react-router'
import { canEnter, resolveAdminRoute } from './auth/access'
import type { AccessSnapshot } from './auth/access'
import { AccessBoundary } from './components/States'
import { useResource } from './data/resource'
import type { CollectionAdapter } from './data/resource'
import { Overview } from './screens/Overview'
import type { OverviewRecord } from './screens/Overview'
import { People } from './screens/people/People'
import { Settings, SystemNav } from './screens/settings/Settings'
import type { PeopleService } from './services/people'
import type { SettingsService } from './services/settings'
import { AdminShell } from './shell/AdminShell'
import { Button } from '../components/ui'
import './styles/admin.css'
import './styles/records.css'
export interface AdminServices { overview: CollectionAdapter<OverviewRecord>; people: PeopleService; settings: SettingsService }
interface AppProps { access: AccessSnapshot; services: AdminServices; basePath?: string; onSignOut?: () => Promise<void>; /** Returns to the MFA step. Offered only where aal2 is what is missing. */ onVerify?: () => void }
/** The one administration route tree, shared by the development harness and the production entry. */
export function AdminApp({ access, services, basePath = '/admin', onSignOut, onVerify }: AppProps) {
  const route = resolveAdminRoute(useLocation().pathname, basePath)
  // A new identity, role or assurance level discards every draft, selection and dialog from the previous one.
  const key = access.status === 'active' ? `${access.identity}:${access.role}:${access.aal}` : access.status
  const shared = { access, basePath, onSignOut }, home = <>{onVerify && access.status === 'active' && access.aal === 'aal1' && <p><Button variant="pill-solid" onClick={onVerify}>Verify now</Button></p>}<p><Link to={basePath}>Return to Overview</Link></p></>
  if (!route) return <AdminShell {...shared} page={{ title: 'Page not found' }} introduction="This address does not match an administration page."><section className="admin-state">{home}</section></AdminShell>
  if (route.hub === 'overview') return <OverviewScreen key={key} {...shared} adapter={services.overview} />
  if (route.hub === 'people') return <People key={key} {...shared} service={services.people} home={home} />
  if (route.page === 'settings') return <Settings key={key} {...shared} service={services.settings} home={home} />
  return <AdminShell {...shared} subnav={route.hub === 'system' ? <SystemNav basePath={basePath} current="activity" /> : undefined}><AccessBoundary access={access} hub={route.hub} action={home}><section className="admin-state"><h2>Not available yet</h2><p>This management area has not been built. No data was requested.</p></section></AccessBoundary></AdminShell>
}
function OverviewScreen({ adapter, ...shared }: Omit<AppProps, 'services' | 'onVerify'> & { adapter: CollectionAdapter<OverviewRecord> }) {
  const { access } = shared
  const { resource, reload } = useResource(adapter, canEnter(access, 'overview') && access.status === 'active' ? `${access.identity}:${access.aal}` : null)
  return <Overview {...shared} resource={resource} retry={reload} />
}

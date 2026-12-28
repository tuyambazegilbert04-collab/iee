import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Menu, Search, ExternalLink } from 'lucide-react'
import { hubs, resolveAdminRoute, SETTINGS_PATH } from '../auth/access'
import type { AccessSnapshot } from '../auth/access'
import { AdminDialog } from '../components/AdminDialog'
import { useAdminMotion, useFlipIndicator } from '../motion/useAdminMotion'
import { WORKING_BRANCH_IDENTITY } from '../../types/governance'
export function AdminShell({ access, basePath = '/admin', children, onSignOut, introduction, tasks, page, subnav }: { access: AccessSnapshot; basePath?: string; children: ReactNode; onSignOut?: () => Promise<void>; introduction?: string; tasks?: ReactNode; page?: { title: string; crumbs?: readonly string[] }; subnav?: ReactNode }) {
  const [signingOut, setSigningOut] = useState(false), [signOutError, setSignOutError] = useState('')
  const [drawer, setDrawer] = useState(false), [search, setSearch] = useState(false), [query, setQuery] = useState('')
  const location = useLocation(), main = useRef<HTMLElement>(null), root = useRef<HTMLDivElement>(null), indicator = useRef<HTMLSpanElement>(null), navigating = useRef(false)
  const visible = hubs.filter(h => access.status === 'active' && access.hubs.includes(h.id))
  const route = resolveAdminRoute(location.pathname, basePath), hub = hubs.find(h => h.id === route?.hub)
  // Opening another event or form changes the address but not the screen, so focus and entrance motion stay put.
  const screen = route ? `${route.hub}:${route.page}` : location.pathname
  useAdminMotion(root, screen)
  useFlipIndicator(indicator, screen)
  const title = page?.title ?? (hub ?? hubs[0]).label, crumbs = page?.crumbs ?? [title]
  const areas = [...visible, ...(visible.some(h => h.id === 'system') ? [{ id: 'settings', label: 'System Settings', suffix: SETTINGS_PATH }] : [])]
  useEffect(() => {
    document.title = `${title} — Administration · ${WORKING_BRANCH_IDENTITY.shortName}`
    // Route changes only. Dialogs restore their own focus when they close.
    main.current?.focus()
  }, [screen, title])
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const change = () => { if (query.matches) setDrawer(false) }
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  useEffect(() => { const element = main.current; if (element) element.inert = drawer; return () => { if (element) element.inert = false } }, [drawer])
  const navigation = (modal = false) => <nav aria-label={modal ? 'Drawer management hubs' : 'Management hubs'}><ul className="admin-hubs">{visible.map(h => <li key={h.id}><Link to={basePath + h.suffix} aria-current={hub?.id === h.id ? route?.page === 'hub' ? 'page' : 'true' : undefined} onClick={() => { navigating.current = modal; setDrawer(false); setSearch(false) }}>{h.label}{hub?.id === h.id && !modal && <span ref={indicator} className="admin-hub-indicator" aria-hidden="true" />}</Link></li>)}</ul></nav>
  // Shared by the rail and the drawer: the rail is hidden below 1024px, where sign-out must stay reachable.
  const account = (modal = false) => <div className="admin-officer"><strong>{access.status === 'active' ? access.displayName : 'Staff access'}</strong><span>{access.status === 'active' ? access.role : access.status === 'signed-out' ? 'Not signed in' : access.status === 'resolving' ? 'Checking access…' : 'Staff access not confirmed'}</span>{access.status === 'active' && <span className={`admin-aal admin-aal--${access.aal}`}>{access.aal === 'aal2' ? 'MFA verified (aal2)' : 'MFA pending (aal1)'}</span>}{!modal && <a href="/">View public website <ExternalLink size={14} aria-hidden="true" /></a>}{/* Offered to every signed-in account, including one without staff access, and to nobody else. */}{(access.status === 'active' || access.status === 'restricted') && <button type="button" className="admin-signout" disabled={!onSignOut || signingOut} onClick={async () => { if (!onSignOut || signingOut) return; setSigningOut(true); setSignOutError(''); try { await onSignOut() } catch { setSignOutError('Sign out failed. Try again.') } finally { setSigningOut(false) } }}>{signingOut ? 'Signing out…' : 'Sign out'}</button>}{!onSignOut && <small>Authentication adapter unconfigured</small>}{signOutError && <p role="alert">{signOutError}</p>}</div>
  const brand = <><strong>{WORKING_BRANCH_IDENTITY.universityLine}</strong><span>Administration</span></>
  return <div className="admin-root ds-root" ref={root}>
    <a href="#admin-main" className="admin-skip">Skip to main content</a>
    <header className="admin-topbar"><a href="/" aria-label={WORKING_BRANCH_IDENTITY.fullName}>{WORKING_BRANCH_IDENTITY.universityLine}</a><button type="button" onClick={() => setDrawer(true)} aria-label="Open navigation" aria-expanded={drawer} aria-controls="admin-navigation-dialog"><Menu aria-hidden="true" /></button></header>
    <div className="admin-shell"><aside className="admin-rail"><a className="admin-brand" href="/">{brand}</a>{navigation()}{account()}</aside>
      <main ref={main} id="admin-main" tabIndex={-1} className="admin-main">{subnav}<header className="admin-header"><div data-enter><ol aria-label="Breadcrumb"><li>Administration</li>{crumbs.map((crumb, i) => <li key={crumb} aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{crumb}</li>)}</ol><h1>{title}</h1><p>{introduction ?? 'University-wide institutional management.'}</p>{areas.length > 0 && <button className="admin-search" type="button" onClick={() => setSearch(true)}><Search size={18} aria-hidden="true" /> Search management areas</button>}</div><nav className="admin-tasks" aria-label="Start a task">{tasks ?? <><h2>Start a task</h2><ul>{visible.filter(h => ['events', 'website', 'forms', 'communications'].includes(h.id)).map(h => <li key={h.id}><NavLink to={basePath + h.suffix}>{h.label}<span aria-hidden="true">↗</span></NavLink></li>)}</ul></>}</nav></header>{children}</main>
    </div>
    <AdminDialog open={drawer} title="Administration navigation" className="admin-drawer" onClose={() => setDrawer(false)} afterClose={() => { if (navigating.current) { main.current?.focus(); navigating.current = false } }}><div id="admin-navigation-dialog">{navigation(true)}{account(true)}</div></AdminDialog>
    <AdminDialog open={search} title="Search management areas" onClose={() => setSearch(false)} afterClose={() => { if (navigating.current) { main.current?.focus(); navigating.current = false } }}><label className="admin-field">Find a hub<input data-initial-focus type="search" value={query} onChange={e => setQuery(e.target.value)} /></label><ul className="admin-search-results">{areas.filter(h => h.label.toLowerCase().includes(query.toLowerCase())).map(h => <li key={h.id}><NavLink to={basePath + h.suffix} onClick={() => { navigating.current = true; setSearch(false) }}>{h.label}</NavLink></li>)}</ul>{!areas.some(h => h.label.toLowerCase().includes(query.toLowerCase())) && <p role="status">No matching management areas.</p>}</AdminDialog>
  </div>
}

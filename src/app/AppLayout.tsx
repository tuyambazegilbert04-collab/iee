import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router'
import { Menu, Search, X } from 'lucide-react'
import {
  ArchitecturalDivider,
  Button,
  Container,
  IconButton,
  Section,
  SkipLink,
  TextLink,
} from '../components/ui'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'
import {
  ieeeLinks,
  joinUrl,
  navigation,
  resolveLegacyLocation,
} from './content'
import { developer } from './developer'
import { SearchResults } from './PublicPages'

type Drawer = { kind: 'menu' | 'search'; group?: string }

function UtilityHeader({ solid }: { solid: boolean }) {
  return (
    <nav
      className="branch-utility"
      data-surface={solid ? 'muted' : 'navy'}
      aria-label="IEEE global network"
    >
      <Container className="branch-utility__inner">
        <ul>
          {ieeeLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
        <a className="branch-utility__join" href={joinUrl}>
          Join IEEE
        </a>
      </Container>
    </nav>
  )
}

function DesktopNavigation({
  open,
  show,
}: {
  open: Drawer | null
  show: (drawer: Drawer, trigger: HTMLButtonElement) => void
}) {
  const { pathname } = useLocation()
  return (
    <nav className="branch-primary" aria-label="Primary navigation">
      {navigation.map((group) => (
        <button
          key={group.id}
          type="button"
          className={
            group.pages.some((page) => page.path === pathname)
              ? 'is-current'
              : undefined
          }
          aria-haspopup="dialog"
          aria-controls="branch-drawer"
          aria-expanded={open?.kind === 'menu' && open.group === group.id}
          onClick={(event) =>
            show({ kind: 'menu', group: group.id }, event.currentTarget)
          }
        >
          {group.label}
        </button>
      ))}
    </nav>
  )
}

function MainHeader({
  solid,
  open,
  show,
}: {
  solid: boolean
  open: Drawer | null
  show: (drawer: Drawer, trigger: HTMLButtonElement) => void
}) {
  return (
    <div className="branch-main-header" data-surface={solid ? 'white' : 'navy'}>
      <Container className="branch-main-header__inner">
        <Link className="branch-brand" to="/">
          <strong>{identity.shortName}</strong>
          <span>{identity.universityLine}</span>
        </Link>
        <DesktopNavigation open={open} show={show} />
        <div className="branch-header-tools">
          <NavLink className="branch-membership" to="/membership">
            Membership
          </NavLink>
          <IconButton
            ariaLabel="Search the site"
            aria-haspopup="dialog"
            controlsId="branch-drawer"
            expanded={open?.kind === 'search'}
            onClick={(event) => show({ kind: 'search' }, event.currentTarget)}
          >
            <Search size={22} aria-hidden="true" />
          </IconButton>
          <IconButton
            ariaLabel="Open navigation"
            aria-haspopup="dialog"
            controlsId="branch-drawer"
            expanded={open?.kind === 'menu'}
            onClick={(event) => show({ kind: 'menu' }, event.currentTarget)}
          >
            <Menu size={26} aria-hidden="true" />
          </IconButton>
        </div>
      </Container>
    </div>
  )
}

function NavigationDrawer({
  groupId,
  onNavigate,
}: {
  groupId?: string
  onNavigate: () => void
}) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Site sections" className="branch-menu-grid">
      {navigation.map((group, index) => (
        <details
          key={group.id}
          open={
            group.id === groupId ||
            group.pages.some((page) => page.path === pathname) ||
            (!groupId && index === 0)
          }
        >
          <summary>{group.label}</summary>
          <ul>
            {group.pages.map((page) => (
              <li key={page.path}>
                <NavLink
                  to={page.path}
                  onClick={(event) => {
                    if (
                      !event.ctrlKey &&
                      !event.metaKey &&
                      !event.shiftKey &&
                      !event.altKey
                    )
                      onNavigate()
                  }}
                >
                  {page.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </nav>
  )
}

function SearchOverlay({ onNavigate }: { onNavigate: () => void }) {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  return (
    <>
      <form
        className="branch-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          onNavigate()
          navigate(
            query.trim()
              ? `/search?${new URLSearchParams({ q: query.trim() })}`
              : '/search',
          )
        }}
      >
        <label htmlFor="drawer-query">Search the site</label>
        <div className="branch-search__controls">
          <input
            id="drawer-query"
            data-drawer-focus
            type="search"
            value={query}
            maxLength={160}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit">View results</Button>
          {query && (
            <Button
              onClick={() => {
                setQuery('')
                document.getElementById('drawer-query')?.focus()
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </form>
      <SearchResults query={query} onNavigate={onNavigate} />
    </>
  )
}

function Footer() {
  return (
    <footer className="branch-footer" data-surface="white">
      <ArchitecturalDivider variant="horizontal" />
      <Container>
        <nav className="branch-footer__grid" aria-label="Footer navigation">
          {navigation.map((group) => (
            <div key={group.id}>
              <h2>{group.label}</h2>
              <ul>
                {group.pages.map((page) => (
                  <li key={page.path}>
                    <NavLink to={page.path}>{page.title}</NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="branch-footer__bottom">
          <div>
            <strong>{identity.shortName}</strong>
            <p>{identity.universityLine}</p>
            <p>Kigali, Rwanda</p>
          </div>
          <div>
            <ul aria-label="IEEE resources and policies">
              {ieeeLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
              <li>
                <a href="https://www.ieee.org/security-privacy.html">
                  IEEE Privacy Policy
                </a>
              </li>
              <li>
                <a href="https://www.ieee.org/about/help/site-terms-conditions.html">
                  IEEE Terms
                </a>
              </li>
            </ul>
            <p>
              © {new Date().getFullYear()} {identity.shortName}
            </p>
            <p>
              Designed &amp; developed by{' '}
              <TextLink href={developer.portfolioUrl} variant="inline" external>
                {developer.name}
              </TextLink>
            </p>
          </div>
        </div>
      </Container>
    </footer>
  )
}

function RouteAnnouncer() {
  const { pathname } = useLocation()
  const region = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (region.current) region.current.textContent = document.title
  }, [pathname])
  return (
    <div ref={region} className="sr-only" role="status" aria-atomic="true" />
  )
}

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [drawer, setDrawer] = useState<Drawer | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const header = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const lastPath = useRef(location.pathname)
  const lastLocation = useRef(location.key)

  useLayoutEffect(() => {
    const element = header.current
    if (!element) return
    const measure = () =>
      root.current?.style.setProperty(
        '--branch-header-height',
        `${element.offsetHeight}px`,
      )
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  useLayoutEffect(() => {
    const redirect = resolveLegacyLocation(
      location.pathname,
      location.hash,
      location.search,
    )
    if (redirect) {
      void navigate(redirect, { replace: true })
      return
    }
    if (lastLocation.current !== location.key) {
      lastLocation.current = location.key
      trigger.current = null
      dialog.current?.close()
      setDrawer(null)
    }
  }, [location, navigate])

  useLayoutEffect(() => {
    if (lastPath.current === location.pathname) return
    lastPath.current = location.pathname

    // Wait for route commit, dialog cleanup and history scroll restoration.
    const frame = requestAnimationFrame(() => {
      main.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.pathname])

  const drawerOpen = drawer !== null
  useLayoutEffect(() => {
    const element = dialog.current
    if (!drawerOpen || !element) return

    const previousOverflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
    }
  }, [drawerOpen])

  useLayoutEffect(() => {
    if (drawer)
      dialog.current?.querySelector<HTMLElement>('[data-drawer-focus]')?.focus()
  }, [drawer])

  function closeForNavigation() {
    trigger.current = null
    dialog.current?.close()
  }

  function show(next: Drawer, source: HTMLButtonElement) {
    trigger.current = source
    setDrawer(next)
  }

  const overHero = location.pathname === '/'
  const solid = !overHero || scrolled

  return (
    <div className="ds-root branch-app" ref={root}>
      <SkipLink />
      <header
        ref={header}
        className={`branch-header ${overHero ? 'branch-header--over-hero' : ''}`}
        data-solid={solid}
      >
        <UtilityHeader solid={solid} />
        <MainHeader solid={solid} open={drawer} show={show} />
      </header>
      <main id="main-content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <RouteAnnouncer />
      <Footer />
      <dialog
        ref={dialog}
        id="branch-drawer"
        className="branch-drawer"
        aria-labelledby="branch-drawer-title"
        data-surface="white"
        onClose={(event) => {
          // Escape uses the browser's default cancel action. All dismissal
          // paths reconcile from the native close event.
          if (event.currentTarget.open) return
          const source = trigger.current
          trigger.current = null
          setDrawer(null)
          if (source?.isConnected && source.getClientRects().length) {
            source.focus({ preventScroll: true })
          }
        }}
      >
        {drawer && (
          <Container className="branch-drawer__inner">
            <div className="branch-drawer__top">
              <h2 id="branch-drawer-title">
                {drawer.kind === 'menu' ? 'Explore the branch' : 'Search'}
              </h2>
              <IconButton
                data-drawer-focus={drawer.kind === 'menu' ? '' : undefined}
                ariaLabel="Close panel"
                onClick={() => dialog.current?.close()}
              >
                <X size={22} aria-hidden="true" />
              </IconButton>
            </div>
            {drawer.kind === 'menu' ? (
              <NavigationDrawer
                groupId={drawer.group}
                onNavigate={closeForNavigation}
              />
            ) : (
              <SearchOverlay onNavigate={closeForNavigation} />
            )}
          </Container>
        )}
      </dialog>
      <ScrollRestoration />
    </div>
  )
}

export function PageLayout({
  page,
  children,
}: {
  page: { title: string; summary: string }
  children: ReactNode
}) {
  return (
    <>
      <Section
        surface="muted"
        spacing="compact"
        chamfer
        chamferBackdrop="white"
      >
        <Container>
          <nav aria-label="Breadcrumb" className="branch-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{page.title}</span>
          </nav>
          <h1 className="branch-page-title">{page.title}</h1>
          <p>{page.summary}</p>
        </Container>
      </Section>
      <Section>
        <Container className="branch-page-content">{children}</Container>
      </Section>
    </>
  )
}

import { ActivityArchivePage, GalleryPage } from './pages/ActivityPages'
import { AboutPage, LeadershipPage, CommunitiesPage } from './pages/InstitutionalPages'
import { useLayoutEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router'
import {
  Button,
} from '../components/ui'
export { HomePage } from './HomePage'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'
import {
  ieeeLinks,
  joinUrl,
  resourcePath,
  searchContent,
  type PublicPage,
} from './content'
function Resource({
  href,
  children,
  id,
}: {
  href: string
  children: string
  id?: string
}) {
  return (
    <li id={id}>
      <a href={href}>{children}</a>
    </li>
  )
}

export function PublicPageContent({ path }: { path: PublicPage['path'] }) {
  switch (path) {
    case '/about': return <AboutPage />
    case '/leadership': return <LeadershipPage />
    case '/communities': return <CommunitiesPage />
    case '/events': return <ActivityArchivePage />
    case '/news': return <ActivityArchivePage news />
    case '/gallery': return <GalleryPage />
    case '/projects':
      return (
        <div className="branch-prose">
          <h2>Plan a student engineering project</h2>
          <p>
            Start with a problem you can observe, define how you’ll test a
            solution and document what you learn. These IEEE programs provide
            ideas and resources for practical work.
          </p>
          <ul>
            <Resource href="https://sight.ieee.org/">
              IEEE SIGHT humanitarian technology
            </Resource>
            <Resource href="https://ieeextreme.org/">
              IEEEXtreme programming competition
            </Resource>
          </ul>
          <Link to="/resources">Find technical resources</Link>
        </div>
      )
    case '/research':
      return (
        <div className="branch-prose">
          <h2>Find and use engineering literature</h2>
          <p>
            Search by topic in IEEE Xplore, then use IEEE Standards to find
            technical requirements and terminology for your area of work.
          </p>
          <ul>
            {ieeeLinks.slice(1, 3).map((link) => (
              <Resource key={link.href} href={link.href}>
                {link.label}
              </Resource>
            ))}
          </ul>
        </div>
      )
    case '/opportunities':
      return (
        <div className="branch-prose">
          <h2>Programs for IEEE students</h2>
          <p>
            Find current eligibility, deadlines and application details on the
            program sites.
          </p>
          <ul>
            <Resource href="https://ieeextreme.org/">
              IEEEXtreme programming competition
            </Resource>
            <Resource href="https://students.ieee.org/">
              IEEE student programs and awards
            </Resource>
            <Resource href="https://wie.ieee.org/">
              IEEE Women in Engineering
            </Resource>
          </ul>
        </div>
      )
    case '/membership':
      return (
        <div className="branch-prose">
          <h2>Take part in branch activities</h2>
          <p>
            Start with the branch events and technical communities to find
            activities that match your interests.
          </p>
          <Link to="/events">Explore branch activities</Link>
          <h2>Apply for IEEE Student Membership</h2>
          <p>
            IEEE handles membership eligibility, accounts and enrollment on its
            official website.
          </p>
          <Button href={joinUrl} external>
            Join IEEE
          </Button>
        </div>
      )
    case '/resources':
      return (
        <div className="branch-prose">
          <h2>IEEE digital resources</h2>
          <ul>
            {ieeeLinks.map((link) => (
              <Resource
                key={link.href}
                id={resourcePath(link.href).split('#')[1]}
                href={link.href}
              >
                {link.label}
              </Resource>
            ))}
          </ul>
        </div>
      )
    case '/contact':
      return (
        <div className="branch-prose">
          <h2>Campus</h2>
          <p>{identity.universityLine}, Kigali, Rwanda.</p>
          <h2>IEEE support</h2>
          <p>
            For IEEE membership, account or subscription questions, use IEEE’s
            official support portal. For branch activities, see the events page.
          </p>
          <ul>
            <Resource href="https://supportcenter.ieee.org/">
              IEEE Support Center
            </Resource>
            <li>
              <Link to="/events">Branch events</Link>
            </li>
          </ul>
        </div>
      )
  }
}

export function SearchForm({ inputId }: { inputId: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  useLayoutEffect(() => {
    if (input.current) input.current.value = query
  }, [query])
  return (
    <form
      className="branch-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        const term = String(
          new FormData(event.currentTarget).get('q') ?? '',
        ).trim()
        setParams(term ? { q: term } : {})
      }}
    >
      <label htmlFor={inputId}>Search the site</label>
      <div className="branch-search__controls">
        <input
          ref={input}
          id={inputId}
          name="q"
          type="search"
          defaultValue={query}
          maxLength={160}
        />
        <Button type="submit">Search</Button>
        {query && (
          <Button
            onClick={() => {
              if (input.current) {
                input.current.value = ''
                input.current.focus()
              }
              setParams({})
            }}
          >
            Clear
          </Button>
        )}
      </div>
    </form>
  )
}

export function SearchResults({
  query,
  onNavigate,
}: {
  query: string
  onNavigate?: () => void
}) {
  const results = searchContent(query)
  if (!query.trim())
    return <p>Enter a topic, activity or IEEE resource to search.</p>
  return (
    <>
      <p role="status">
        {results.length
          ? `${results.length} results`
          : 'No results found. Try a broader search.'}
      </p>
      <ul className="branch-results">
        {results.map((item, index) => (
          <li key={`${item.path}-${index}`}>
            <Link
              to={item.path}
              onClick={(event) => {
                if (
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.shiftKey &&
                  !event.altKey
                )
                  onNavigate?.()
              }}
            >
              {item.title}
            </Link>
            <p>{item.summary}</p>
          </li>
        ))}
      </ul>
    </>
  )
}

export function SearchPage() {
  const [params] = useSearchParams()
  const query = params.get('q') ?? ''
  return (
    <div className="branch-prose">
      <SearchForm inputId="page-query" />
      <SearchResults query={query} />
    </div>
  )
}

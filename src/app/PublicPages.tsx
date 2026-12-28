import { MembershipPage, ResourcesPage, ContactPage } from './pages/ParticipationPages'
import { ProjectsPage, ResearchPage, OpportunitiesPage } from './pages/InnovationPages'
import { ActivityArchivePage, GalleryPage } from './pages/ActivityPages'
import { AboutPage, LeadershipPage, CommunitiesPage } from './pages/InstitutionalPages'
import { useLayoutEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router'
import {
  Button,
} from '../components/ui'
export { HomePage } from './HomePage'
import {
  searchContent,
  type PublicPage,
} from './content'
export function PublicPageContent({ path }: { path: PublicPage['path'] }) {
  switch (path) {
    case '/about': return <AboutPage />
    case '/leadership': return <LeadershipPage />
    case '/communities': return <CommunitiesPage />
    case '/events': return <ActivityArchivePage />
    case '/news': return <ActivityArchivePage news />
    case '/gallery': return <GalleryPage />
    case '/projects': return <ProjectsPage />
    case '/research': return <ResearchPage />
    case '/opportunities': return <OpportunitiesPage />
    case '/membership': return <MembershipPage />
    case '/resources': return <ResourcesPage />
    case '/contact': return <ContactPage />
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

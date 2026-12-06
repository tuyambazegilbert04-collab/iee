import { useLayoutEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router'
import {
  Button,
  Container,
  ContentPanel,
  ImageFrame,
  ProfilePlaceholder,
  Section,
} from '../components/ui'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'
import {
  activities,
  ieeeLinks,
  joinUrl,
  resourcePath,
  searchContent,
  type PublicPage,
} from './content'
import techx from '../GALLERY/TECHX1.jpg'
import visit from '../GALLERY/INDUSTRIALVISIT2.jpg'
import forum from '../GALLERY/START4.jpg'

const photos = import.meta.glob('../GALLERY/*.jpg', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>
const reportPhotos = [techx, visit, forum]
const sections = [
  {
    title: 'TechX Rwanda',
    names: ['TECHX1.jpg', 'TECHX2.jpg', 'TECHX3.jpg', 'TECHX4.jpg'],
  },
  {
    title: 'Zipline Muhanga visit',
    names: [
      'INDUSTRIAL VISIT1.jpg',
      'INDUSTRIALVISIT2.jpg',
      'INDUSTRIALVISIT3.jpg',
    ],
  },
  {
    title: 'Campus and joint forums',
    names: [
      'START1.jpg',
      'START 2.jpg',
      'START3.jpg',
      'START4.jpg',
      'START5.jpg',
    ],
  },
]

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

export function HomePage() {
  return (
    <>
      <Section
        surface="navy"
        spacing="none"
        chamfer
        chamferBackdrop="muted"
        className="branch-hero"
      >
        <img
          className="branch-hero__image"
          src={techx}
          alt=""
          fetchPriority="high"
        />
        <Container className="branch-hero__content">
          <ContentPanel
            variant="hero-split"
            topSlot={<h1>Build what the future needs.</h1>}
          >
            <p>Learn, lead and create with the {identity.shortName}.</p>
            <div className="branch-actions">
              <Link to="/membership">Explore membership</Link>
              <Link to="/events">Discover our activities</Link>
            </div>
          </ContentPanel>
        </Container>
      </Section>
      <Section surface="muted" topDivider="overlap">
        <Container className="branch-prose">
          <h2>Engineering in action</h2>
          <p>
            Explore student engineering activities, connect with IEEE technical
            communities and find resources for your next project.
          </p>
          <div className="branch-actions">
            <Link to="/about">About the branch</Link>
            <Link to="/gallery">See branch activities in photos</Link>
          </div>
        </Container>
      </Section>
    </>
  )
}

export function PublicPageContent({ path }: { path: PublicPage['path'] }) {
  switch (path) {
    case '/about':
      return (
        <div className="branch-prose">
          <p>
            The {identity.fullName} connects students to engineering knowledge,
            professional communities and hands-on practice.
          </p>
          <h2>Our mission</h2>
          <p>
            To develop the next generation of engineers who will build the
            prosperity of Rwanda and contribute to advancing technology for
            humanity, by giving University of Rwanda students a direct
            connection to global engineering knowledge, professional
            communities, and hands-on engineering practice.
          </p>
          <h2>Our vision</h2>
          <p>
            To be Rwanda’s leading student-driven engineering community,
            recognised within IEEE Region 8 and by Rwanda’s engineering sector
            for producing graduates who move seamlessly from classroom learning
            to real-world innovation.
          </p>
          <h2>Our commitments</h2>
          <ul>
            <li>Connect students with IEEE engineering communities.</li>
            <li>Put knowledge to work through technical activities.</li>
            <li>Develop student leadership through practical projects.</li>
          </ul>
        </div>
      )
    case '/leadership':
      return (
        <div className="ds-grid-3">
          {[
            'Chairman',
            'Vice Chairman',
            'Secretary',
            'Webmaster',
            'Media Lead',
            'Treasurer',
          ].map((role) => (
            <ProfilePlaceholder key={role} role={role} headingLevel="h2" />
          ))}
        </div>
      )
    case '/communities':
      return (
        <>
          <h2>Global IEEE technical communities</h2>
          <p>
            Explore societies and technical communities available through IEEE.
          </p>
          <ul>
            <Resource href="https://www.computer.org/">
              IEEE Computer Society
            </Resource>
            <Resource href="https://www.comsoc.org/">
              IEEE Communications Society
            </Resource>
            <Resource href="https://www.ieee-pes.org/">
              IEEE Power &amp; Energy Society
            </Resource>
          </ul>
          <h2>Regional activities</h2>
          <p>
            Our <Link to="/gallery">photo archive</Link> includes regional
            technical events and joint student forums.
          </p>
        </>
      )
    case '/events':
    case '/news': {
      const isNews = path === '/news'
      return (
        <>
          {!isNews && (
            <>
              <h2>Upcoming events</h2>
              <p>No upcoming events are listed.</p>
              <h2>Past activities</h2>
            </>
          )}
          <div className="ds-grid-3">
            {activities.map((entry, index) => (
              <article id={entry.id} key={entry.id} className="branch-activity">
                <ImageFrame
                  src={reportPhotos[index]}
                  width={800}
                  height={index === 1 ? 607 : 500}
                  alt=""
                />
                <h3>{entry.title}</h3>
                <p>{entry.summary}</p>
                <Link to={isNews ? '/gallery' : `/news#${entry.id}`}>
                  {isNews ? 'Browse the gallery' : 'View photo report'}
                </Link>
              </article>
            ))}
          </div>
        </>
      )
    }
    case '/gallery':
      return (
        <>
          {sections.map((group) => (
            <section key={group.title} className="branch-gallery">
              <h2>{group.title}</h2>
              <div className="ds-grid-3">
                {group.names.map((name, index) => (
                  <a
                    className="branch-gallery__photo"
                    key={name}
                    href={photos[`../GALLERY/${name}`]}
                    aria-label={`${group.title}, photo ${index + 1}, open full image`}
                  >
                    <img
                      src={photos[`../GALLERY/${name}`]}
                      alt=""
                      width={800}
                      height={500}
                      loading="lazy"
                    />
                  </a>
                ))}
              </div>
            </section>
          ))}
        </>
      )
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

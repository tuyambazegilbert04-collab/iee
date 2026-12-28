import { useState } from 'react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { Markdown } from '../components/content/Markdown'
import { Button, CategoryLabel, EmptyState, ErrorState, LoadingState, TextLink } from '../components/ui'
import type { PublicPage } from './content'
import { EditorialSection, InfoPanel } from './pages/PageComponents'
import { articleKinds, eventColumns, readArticles, readPublic, usePublic } from './publicContent'
import type { ArticleKind, Community, Loaded, Officer, Opportunity, PublicEvent, Resource, Term } from './publicContent'
import { Page } from './RoutePages'
const zone = 'Africa/Kigali', day = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone }), clock = (value: string) => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone })
const formats = { in_person: 'In person', online: 'Online', hybrid: 'In person and online' }
function when(event: PublicEvent) {
  if (!event.starts_at || !event.ends_at) return 'Date not recorded'
  return day(event.starts_at) === day(event.ends_at) ? `${day(event.starts_at)}, ${clock(event.starts_at)}–${clock(event.ends_at)} (Kigali time)` : `${day(event.starts_at)}, ${clock(event.starts_at)} – ${day(event.ends_at)}, ${clock(event.ends_at)} (Kigali time)`
}
/** The page around it stays useful when published records cannot be loaded. */
function Block<T>({ title, id, state, empty, children }: { title: string; id: string; state: Loaded<readonly T[]> & { retry: () => void }; empty?: ReactNode; children: (rows: readonly T[]) => ReactNode }) {
  if (state.status === 'ready' && !state.data.length && !empty) return null
  return <EditorialSection title={title} id={id}>{state.status === 'loading' ? <LoadingState label={`Loading ${title.toLowerCase()}`} /> : state.status === 'error' ? <ErrorState title={`${title} could not be loaded`} message="The rest of this page is still available." secondaryAction={<Button onClick={state.retry}>Try again</Button>} /> : state.data.length ? children(state.data) : empty}</EditorialSection>
}
function Articles({ kind }: { kind: ArticleKind }) {
  const state = usePublic(signal => readArticles(kind, signal), kind), empty = kind === 'projects' ? <EmptyState title="No verified project records are published" description="Explore the technical focus areas and resources below." /> : undefined
  return <Block title={articleKinds[kind].heading} id={`published-${kind}`} state={state} empty={empty}>{rows => <div className="ds-grid-3">{rows.map(row => <InfoPanel key={row.id} title={row.title} kicker={row.label}><p>{row.summary}</p>{kind === 'news' && <p><small>{day(row.published_at)}</small></p>}{row.links.map(link => <TextLink key={link.href} href={link.href} external>{link.label}</TextLink>)}{row.detail && <TextLink href={`/${kind}/${row.slug}`} variant="chevron-secondary">Read more<span className="sr-only"> about {row.title}</span></TextLink>}</InfoPanel>)}</div>}</Block>
}
function EventPanel({ event, past }: { event: PublicEvent; past: boolean }) {
  return <InfoPanel title={event.title} kicker={event.category}><p><strong>{when(event)}</strong><br />{formats[event.format]} · {[event.venue_name, event.host_campus].filter(Boolean).join(', ')}</p><p>{event.summary}</p>
    {!past && event.registration_mode === 'external_link' && event.external_registration_url?.startsWith('https://') && <TextLink href={event.external_registration_url} external>Register for this event</TextLink>}{!past && event.registration_mode === 'internal_form' && <p>Online registration is not open yet. Contact the branch for details.</p>}{!past && event.online_url?.startsWith('https://') && <TextLink href={event.online_url} external>Join online</TextLink>}
    {event.has_detail_page && <TextLink href={`/events/${event.slug}`} variant="chevron-secondary">Event details<span className="sr-only"> for {event.title}</span></TextLink>}</InfoPanel>
}
const isPast = (event: PublicEvent, now: number) => !event.ends_at || Date.parse(event.ends_at) <= now
function Events() {
  const [now] = useState(() => Date.now()), state = usePublic(signal => readPublic<PublicEvent>('events_public_v', `select=${eventColumns}&order=starts_at.desc.nullslast&limit=100`, signal), 'events')
  const part = (past: boolean) => state.status === 'ready' ? { ...state, data: past ? state.data.filter(event => isPast(event, now)) : state.data.filter(event => !isPast(event, now)).reverse() } : state
  const grid = (past: boolean) => (rows: readonly PublicEvent[]) => <div className="ds-grid-3">{rows.map(event => <EventPanel key={event.id} event={event} past={past} />)}</div>
  return <><Block title="Upcoming events" id="upcoming-events" state={part(false)} empty={<EmptyState title="No upcoming events are currently listed" description="New dates and registration details are listed here once confirmed." />}>{grid(false)}</Block>{state.status === 'ready' && <Block title="Past events" id="past-events" state={part(true)}>{grid(true)}</Block>}</>
}
function Communities() {
  const state = usePublic(signal => readPublic<Community>('technical_communities_public_v', 'select=id,slug,published_at,name,tier_badge_label,summary,body_md,external_url,cta_label&order=display_order.asc,name.asc&limit=60', signal), 'communities')
  return <Block title="Branch communities" id="published-communities" state={state}>{rows => <div className="ds-grid-3">{rows.map(row => <InfoPanel key={row.id} title={row.name} kicker={row.tier_badge_label}><p>{row.summary}</p>{row.body_md && <div className="published-prose"><Markdown source={row.body_md} level={3} /></div>}{row.external_url?.startsWith('https://') && <TextLink href={row.external_url} external>{row.cta_label}</TextLink>}</InfoPanel>)}</div>}</Block>
}
function Leadership() {
  const state = usePublic(async signal => { const [terms, officers] = await Promise.all([readPublic<Term>('leadership_terms_public_v', 'select=id,slug,published_at,label,is_current,term_start,term_end&order=is_current.desc,term_start.desc.nullslast&limit=20', signal), readPublic<Officer>('officer_profiles_public_v', 'select=id,term_id,role_title,full_name,campus_or_college,academic_department,public_email,responsibility_summary&order=display_order.asc&limit=200', signal)]); return terms.map(term => ({ ...term, officers: officers.filter(officer => officer.term_id === term.id) })).filter(term => term.officers.length) }, 'leadership')
  return <Block title="Branch leadership" id="published-leadership" state={state}>{terms => terms.map(term => <section key={term.id} className="published-term" aria-label={term.label}><h3>{term.label}{term.is_current && ' · Current term'}</h3><div className="ds-grid-3">{term.officers.map(officer => <InfoPanel key={officer.id} title={officer.full_name ?? 'Position open'} kicker={officer.role_title}><p>{officer.responsibility_summary}</p>{(officer.academic_department || officer.campus_or_college) && <p>{[officer.academic_department, officer.campus_or_college].filter(Boolean).join(', ')}</p>}{officer.public_email && <p><a href={`mailto:${officer.public_email}`}>{officer.public_email}</a></p>}</InfoPanel>)}</div></section>)}</Block>
}
function Opportunities() {
  const [now] = useState(() => Date.now()), state = usePublic(signal => readPublic<Opportunity>('opportunities_public_v', 'select=id,slug,published_at,name,category,summary,external_url,eligibility_note,deadline_at&order=display_order.asc,published_at.desc&limit=60', signal), 'opportunities')
  return <Block title="Current opportunities" id="published-opportunities" state={state}>{rows => <div className="ds-grid-3">{rows.map(row => { const closed = row.deadline_at !== null && Date.parse(row.deadline_at) <= now; return <InfoPanel key={row.id} title={row.name} kicker={row.category}><p>{row.summary}</p>{row.eligibility_note && <p>{row.eligibility_note}</p>}{row.deadline_at && <p><strong>{closed ? 'Closed' : 'Deadline'}:</strong> {day(row.deadline_at)}, {clock(row.deadline_at)} (Kigali time)</p>}{row.external_url.startsWith('https://') && <TextLink href={row.external_url} external>Official information</TextLink>}</InfoPanel> })}</div>}</Block>
}
function Resources() {
  const state = usePublic(signal => readPublic<Resource>('resources_public_v', 'select=id,slug,published_at,anchor_id,title,category,summary,external_url&order=display_order.asc,title.asc&limit=100', signal), 'resources')
  return <Block title="Branch resources" id="published-resources" state={state}>{rows => <div className="ds-grid-3">{rows.map(row => <div key={row.id} id={row.anchor_id} className="published-anchor"><InfoPanel title={row.title} kicker={row.category}><p>{row.summary}</p>{row.external_url?.startsWith('https://') && <TextLink href={row.external_url} external>Open resource</TextLink>}</InfoPanel></div>)}</div>}</Block>
}
/** Published records for one public page, or nothing for pages without a record type. */
export function PublishedContent({ path }: { path: PublicPage['path'] }) {
  const content = path === '/news' ? <Articles kind="news" /> : path === '/projects' ? <Articles kind="projects" /> : path === '/research' ? <Articles kind="research" /> : path === '/events' ? <Events /> : path === '/communities' ? <Communities /> : path === '/leadership' ? <Leadership /> : path === '/opportunities' ? <Opportunities /> : path === '/resources' ? <Resources /> : null
  return content && <div className="interior-page published-content">{content}</div>
}
export function PublishedDetail({ kind }: { kind: ArticleKind | 'events' }) {
  const { slug = '' } = useParams(), section = { news: 'News', projects: 'Student projects', research: 'Research', events: 'Events' }[kind]
  const state = usePublic(async signal => {
    if (kind !== 'events') { const [row] = await readArticles(kind, signal, slug); return row?.detail ? { ...row, event: null } : null }
    const [event] = await readPublic<PublicEvent>('events_public_v', `select=${eventColumns}&limit=1&slug=eq.${encodeURIComponent(slug)}`, signal)
    return event?.has_detail_page ? { title: event.title, summary: event.summary, body: event.body_md, label: event.category, links: [], published_at: event.published_at, event } : null
  }, `${kind}/${slug}`)
  const back = <TextLink href={`/${kind}`}>All {section.toLowerCase()}</TextLink>, [now] = useState(() => Date.now())
  if (state.status === 'loading') return <Page info={{ title: section, summary: 'Loading this page.' }}><LoadingState label="Loading" /></Page>
  if (state.status === 'error') return <Page info={{ title: section, summary: 'This page could not be loaded.' }}><ErrorState title="This page could not be loaded" message="Check your connection and try again." secondaryAction={<Button onClick={state.retry}>Try again</Button>} />{back}</Page>
  if (!state.data) return <Page info={{ title: 'Page not found', summary: 'This address does not match a published page.' }}><p>The page may have been moved or withdrawn.</p>{back}</Page>
  const { title, summary, body, label, links, event, published_at } = state.data
  return <Page info={{ title, summary }}><article className="interior-page published-article"><div>{label && <CategoryLabel tone="blue">{label}</CategoryLabel>}{kind === 'news' && <p><small>Published {day(published_at)}</small></p>}</div>{event && <EventPanel event={{ ...event, has_detail_page: false }} past={isPast(event, now)} />}<div className="published-prose"><Markdown source={body ?? ''} /></div>{links.map(link => <TextLink key={link.href} href={link.href} external>{link.label}</TextLink>)}{back}</article></Page>
}

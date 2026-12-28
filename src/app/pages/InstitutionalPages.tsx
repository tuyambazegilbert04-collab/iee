import { TemporaryPhotograph } from '../TemporaryPhotograph'
import { temporaryPhotoPlacements } from '../temporaryPhotography'
import { ContentPanel, ProfilePlaceholder, TextLink } from '../../components/ui'
import { DeveloperProfileCard } from '../DeveloperProfileCard'
import { communitiesSection, leadershipSection } from '../homepageData'
import { WORKING_BRANCH_IDENTITY as identity } from '../../types/governance'
import { EditorialSection, InfoPanel, InstitutionalCta, RelatedContent } from './PageComponents'

export function AboutPage() {
  return <div className="interior-page" data-page-group="a">
    <EditorialSection title="Engineering knowledge. Shared purpose." id="our-purpose" intro={`The ${identity.fullName} connects classroom learning with technical communities and hands-on engineering practice.`}>
      <div className="ds-grid-2">
        <InfoPanel title="Our mission" kicker="Purpose"><p>To develop the next generation of engineers who will build the prosperity of Rwanda and contribute to advancing technology for humanity, by giving University of Rwanda students a direct connection to global engineering knowledge, professional communities, and hands-on engineering practice.</p></InfoPanel>
        <InfoPanel title="Our vision" kicker="Aspiration" navy><p>To be Rwanda’s leading student-driven engineering community, recognised within IEEE Region 8 and by Rwanda’s engineering sector for producing graduates who move seamlessly from classroom learning to real-world innovation.</p></InfoPanel>
      </div>
    </EditorialSection>
    <EditorialSection title="From our campus archive" id="campus-photography"><TemporaryPhotograph photoKey={temporaryPhotoPlacements.about} /></EditorialSection>
    <EditorialSection title="Our commitments" id="commitments" intro="A shared direction for learning, participation and student leadership.">
      <div className="ds-grid-3">
        <InfoPanel kicker="01 · Connect" title="Find your technical community"><p>Connect with IEEE engineering knowledge, global societies and documented regional student activities.</p><TextLink href="/communities">Discover communities</TextLink></InfoPanel>
        <InfoPanel kicker="02 · Practice" title="Put knowledge to work"><p>Learn from technical discussions, engineering field visits and the branch’s photographic activity archive.</p><TextLink href="/events">Explore activities</TextLink></InfoPanel>
        <InfoPanel kicker="03 · Lead" title="Develop student leadership"><p>Understand the executive roles supporting programming, documentation and campus outreach.</p><TextLink href="/leadership">Meet the leadership structure</TextLink></InfoPanel>
      </div>
    </EditorialSection>
    <EditorialSection title="Website Design & Development" id="website-development" intro="The engineering behind this digital platform."><DeveloperProfileCard /></EditorialSection>
    <RelatedContent links={[{href:'/leadership',label:'Leadership',summary:'Executive roles and historical branch portraits.'},{href:'/gallery',label:'Gallery',summary:'Authentic photographs from the branch archive.'},{href:'/membership',label:'Membership',summary:'Campus participation and official IEEE enrollment.'}]} />
    <InstitutionalCta />
  </div>
}

export function LeadershipPage() {
  return <div className="interior-page" data-page-group="a">
    <EditorialSection title="Student leadership and service" id="executive-committee" intro={leadershipSection.subtitle}>
      <div className="home-leadership-grid">{leadershipSection.roles.map(officer => <ProfilePlaceholder key={officer.role} role={officer.role} name={officer.name} statusNote={officer.responsibility} historicalPortrait={officer.historicalPortrait} />)}</div>
    </EditorialSection>
    <EditorialSection title="A transparent leadership record" id="leadership-record">
      <div className="ds-grid-2"><InfoPanel title="Historical photographs"><p>Chairman, Webmaster and Media Lead photographs retain their original historical role assignments. They do not establish current-term office holders. Names and publication consent remain pending confirmation.</p></InfoPanel><InfoPanel title="Officer information"><p>Neutral placeholders remain for Vice Chairman, Secretary and Treasurer. Unverified photographs and stock illustrations are excluded. Current officer details will be published after confirmation.</p><TextLink href="/contact">Find contact information</TextLink></InfoPanel></div>
    </EditorialSection>
    <RelatedContent links={[{href:'/about',label:'About us',summary:'Our purpose and commitments.'},{href:'/events',label:'Activities',summary:'Documented student engineering activities.'},{href:'/communities',label:'Communities',summary:'Global and regional IEEE connections.'}]} />
  </div>
}

export function CommunitiesPage() {
  return <div className="interior-page" data-page-group="a">
    <EditorialSection title="Global IEEE technical communities" id="global-communities" intro="Explore global societies and programs. These listings do not imply a chartered Univ-Rwanda chapter or affinity group.">
      <div className="ds-grid-2">{communitiesSection.globalSocieties.map(society => <InfoPanel key={society.id} kicker={society.tierLabel} title={society.name}><p>{society.summary}</p><TextLink href={society.href} external>{society.ctaLabel}</TextLink></InfoPanel>)}</div>
    </EditorialSection>
    <EditorialSection title="Regional Ecosystem Collaborations" id="regional-communities" intro="Documented sessions and inter-university activities in the branch photo archive.">
      <TemporaryPhotograph photoKey={temporaryPhotoPlacements.communities} />
      <ContentPanel variant="muted"><ul className="interior-list">{communitiesSection.regionalCollaborations.map(entry => <li key={entry}>{entry}</li>)}</ul><TextLink href="/gallery">View documented photography</TextLink></ContentPanel>
    </EditorialSection>
    {/* Fixed wording could contradict a published, charter-verified chapter. */}
    {import.meta.env.VITE_PUBLIC_CONTENT_ENABLED !== 'true' && <EditorialSection title="Local chapter and affinity group status" id="local-status">
      <div className="ds-grid-2"><InfoPanel kicker="Local chapters" title="No confirmed local chapters listed"><p>A global society listing is not confirmation of a Student Branch Chapter. Local chapter listings require formal IEEE charter documentation.</p></InfoPanel><InfoPanel kicker="Local affinity groups" title="No confirmed local affinity groups listed"><p>Global affinity networks and humanitarian programs are distinct from a chartered Univ-Rwanda Student Branch group. Confirmed local status will be listed separately.</p></InfoPanel></div>
    </EditorialSection>}
    <InstitutionalCta title="Find your place in the IEEE community" />
  </div>
}

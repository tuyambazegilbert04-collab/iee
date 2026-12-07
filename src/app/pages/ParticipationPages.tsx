import { Button, TextLink } from '../../components/ui'
import { WORKING_BRANCH_IDENTITY as identity } from '../../types/governance'
import { ieeeLinks, joinUrl, resourcePath } from '../content'
import { membershipOpportunitiesSection } from '../homepageData'
import { FilterCollection } from './FilterCollection'
import { EditorialSection, InfoPanel, InstitutionalCta, RelatedContent } from './PageComponents'

const resourceDescriptions=[
  ['IEEE network','Explore IEEE’s global engineering organization and official information.'],
  ['Publications','Discover engineering literature and check publication access options.'],
  ['Standards','Explore technical standards, their scope and current access conditions.'],
  ['Publications','Read technology and engineering reporting from IEEE Spectrum.'],
  ['Student programs','Find official student programs, awards and participation information.'],
  ['Regional network','Explore official IEEE Region 8 information and activities.'],
] as const
const resources=ieeeLinks.map((link,index)=>({...link,id:resourcePath(link.href).split('#')[1],title:link.label,category:resourceDescriptions[index][0],summary:resourceDescriptions[index][1]}))

export function MembershipPage() {
  const membership=membershipOpportunitiesSection
  return <div className="interior-page" data-page-group="d">
    <EditorialSection title="Two connected ways to participate" id="participation" intro={membership.subtitle}>
      <div className="ds-grid-2"><InfoPanel title={membership.branchParticipation.heading} kicker="Campus participation"><p>{membership.branchParticipation.description}</p><ul className="interior-list">{membership.branchParticipation.points.map(point=><li key={point}>{point}</li>)}</ul><TextLink href="/events">Explore branch activities</TextLink></InfoPanel><InfoPanel title="Official IEEE Student Membership" kicker="Global IEEE enrollment" navy><p>IEEE handles membership eligibility, accounts, enrollment and dues directly. Review current requirements and benefits on the official website before applying.</p><Button href={joinUrl} external variant="pill-inverse">Join IEEE</Button><TextLink href={identity.canonicalBenefitsUrl} external variant="chevron-inverse">Explore official member benefits</TextLink></InfoPanel></div>
    </EditorialSection>
    <EditorialSection title="Your next steps" id="membership-steps"><ol className="interior-steps"><li><h3>Explore your interests</h3><p>Browse technical communities, documented activities and IEEE resources to identify what you want to learn.</p></li><li><h3>Review official membership information</h3><p>Confirm student eligibility and current dues directly with IEEE. This branch website does not create IEEE accounts or collect membership payments.</p></li><li><h3>Connect learning with participation</h3><p>Use the opportunities directory to explore global programs and check each organizer’s current entry requirements.</p></li></ol></EditorialSection>
    <RelatedContent links={[{href:'/communities',label:'Communities',summary:'Global societies and local charter status.'},{href:'/opportunities',label:'Opportunities',summary:'Official student programs and competitions.'},{href:'/resources',label:'Resources',summary:'Literature, standards and student resources.'}]} />
  </div>
}

export function ResourcesPage() {
  return <div className="interior-page" data-page-group="d">
    <EditorialSection title="Engineering knowledge, directly from IEEE" id="resource-directory" intro="A curated directory of official resources for technical learning, professional awareness and student participation. Check each service for current access and subscription conditions.">
      <FilterCollection items={resources}>{items=><div className="ds-grid-3">{items.map(resource=><article key={resource.id} id={resource.id}><InfoPanel title={resource.title} kicker={resource.category}><p>{resource.summary}</p><TextLink href={resource.href} external>Visit {resource.title}</TextLink></InfoPanel></article>)}</div>}</FilterCollection>
    </EditorialSection>
    <EditorialSection title="Use resources with a purpose" id="resource-guidance"><div className="ds-grid-2"><InfoPanel title="Start with a question"><p>Define your topic and collect search terms before reviewing publications or standards. Keep source references with your notes.</p><TextLink href="/research">Follow the research workflow</TextLink></InfoPanel><InfoPanel title="Check access and scope"><p>A resource listing does not guarantee full-text access or a subscription. Review the official service’s current options and document scope.</p><TextLink href="/membership">Explore membership information</TextLink></InfoPanel></div></EditorialSection>
  </div>
}

export function ContactPage() {
  return <div className="interior-page" data-page-group="d">
    <EditorialSection title="Find the right point of contact" id="contact-information" intro="Use official IEEE support for membership and account questions, and explore the branch archive for local activity information.">
      <div className="ds-grid-2"><InfoPanel title="University of Rwanda — College of Science and Technology" kicker="Campus"><p>{identity.universityLine}, Kigali, Rwanda.</p><p>A branch email address and named contact will be published once active ownership and officer details are confirmed. Online branch submissions are not currently available.</p><TextLink href="/leadership">View the leadership structure</TextLink></InfoPanel><InfoPanel title="IEEE Support Center" kicker="Official IEEE support" navy><p>For IEEE membership, account or subscription questions, use the official IEEE support portal. It is separate from local branch inquiries.</p><TextLink href="https://supportcenter.ieee.org/" external variant="chevron-inverse">Visit IEEE Support Center</TextLink></InfoPanel></div>
    </EditorialSection>
    <p><TextLink href="/privacy" variant="inline">Website privacy</TextLink> · <TextLink href="/terms" variant="inline">Website information and terms</TextLink></p>
    <EditorialSection title="Explore before you get in touch" id="contact-topics"><div className="ds-grid-3"><InfoPanel title="Participation"><p>Understand the difference between campus branch participation and official IEEE Student Membership.</p><TextLink href="/membership">Read membership information</TextLink></InfoPanel><InfoPanel title="Activities"><p>Browse documented symposiums, industrial visits and campus forums. Confirmed upcoming dates will be listed separately.</p><TextLink href="/events">Browse events</TextLink></InfoPanel><InfoPanel title="Technical interests"><p>Explore global IEEE societies and regional collaborations without assuming local charter status.</p><TextLink href="/communities">Find technical communities</TextLink></InfoPanel></div></EditorialSection>
  </div>
}

export function WebsiteNoticePage({privacy=false}:{privacy?:boolean}) {
  return <div className="interior-page">
    <EditorialSection title={privacy?'Using search and external services':'About this website’s information'} id="website-notice"><div className="ds-grid-2">
      <InfoPanel title={privacy?'Search and contact':'Institutional information'}><p>{privacy?'Search and filter text appears in the page URL. Avoid entering personal or sensitive information. The branch contact page does not accept online submissions.':'This website presents a curated branch activity archive and educational resources. Historical portraits do not establish current office holders, and global society listings do not establish local chapters.'}</p><TextLink href="/contact">Contact information</TextLink></InfoPanel>
      <InfoPanel title="Official IEEE policies"><p>External IEEE services have their own policies and access conditions. Review the official policy for the service you visit.</p><TextLink href={privacy?'https://www.ieee.org/security-privacy.html':'https://www.ieee.org/about/help/site-terms-conditions.html'} external>{privacy?'IEEE Privacy Policy':'IEEE Terms'}</TextLink></InfoPanel>
    </div></EditorialSection>
    <InstitutionalCta />
  </div>
}

import { TemporaryPhotograph } from '../TemporaryPhotograph'
import { temporaryPhotoPlacements } from '../temporaryPhotography'
import { EditorialCard, EmptyState, TextLink } from '../../components/ui'
import { innovationsSection, membershipOpportunitiesSection } from '../homepageData'
import { FilterCollection } from './FilterCollection'
import { EditorialSection, InfoPanel, InstitutionalCta, RelatedContent } from './PageComponents'

const programs=membershipOpportunitiesSection.opportunities.map((program,index)=>({...program,id:`program-${index}`,title:program.name}))

export function ProjectsPage() {
  return <div className="interior-page" data-page-group="c">
    <EditorialSection title="Student engineering, from question to evidence" id="project-records" intro="Technical interests are a starting point for practical work. The focus areas below describe learning and exposure, not completed student projects.">
      {import.meta.env.VITE_PUBLIC_CONTENT_ENABLED !== 'true' && <EmptyState title="No verified project records are published" description="Explore documented technical focus areas and the resources below for planning and evaluating an engineering project." />}
    </EditorialSection>
    <EditorialSection title="Technical focus areas" id="technical-focus" intro={innovationsSection.subtitle}><div className="ds-grid-3">{innovationsSection.items.map(item=><EditorialCard key={item.id} {...item} href={item.href === '/projects' ? '/research' : item.href} featured={false} />)}</div></EditorialSection>
    <EditorialSection title="A practical project framework" id="project-framework"><ol className="interior-steps">
      <li><h3>1. Define an observable problem</h3><p>Describe who is affected, what a useful solution would change and how you will measure that change.</p></li>
      <li><h3>2. Review evidence and constraints</h3><p>Look for technical literature, relevant standards and available resources before choosing a design.</p></li>
      <li><h3>3. Prototype, test and document</h3><p>Compare results with your original goals. Record limitations, safety considerations and what you would test next.</p></li>
    </ol></EditorialSection>
    <RelatedContent links={[{href:'/research',label:'Research',summary:'Find technical literature and standards.'},{href:'/opportunities',label:'Opportunities',summary:'Explore official global student programs.'},{href:'/resources',label:'Resources',summary:'IEEE digital tools for technical exploration.'}]} />
  </div>
}

export function ResearchPage() {
  return <div className="interior-page" data-page-group="c">
    <EditorialSection title="Build a foundation for engineering inquiry" id="research-tools" intro="Use technical literature and standards to sharpen a question, evaluate methods and understand engineering constraints.">
      <div className="ds-grid-2"><InfoPanel title="Discover technical literature" kicker="IEEE Xplore"><p>Find engineering publications relevant to your topic. Review abstracts, publication details and access options on the official service.</p><TextLink href="https://ieeexplore.ieee.org/" external>Explore IEEE Xplore</TextLink></InfoPanel><InfoPanel title="Understand technical requirements" kicker="IEEE Standards" navy><p>Explore technical standards relevant to your design context. Check current documents, scope and access conditions directly with IEEE Standards.</p><TextLink href="https://standards.ieee.org/" external variant="chevron-inverse">Explore IEEE Standards</TextLink></InfoPanel></div>
    </EditorialSection>
    <EditorialSection title="From reading to a research question" id="research-workflow"><ol className="interior-steps">
      <li><h3>Frame your question</h3><p>Define the system, context and outcome you want to understand. List keywords and alternative terms.</p></li>
      <li><h3>Compare sources</h3><p>Read methods and limitations alongside conclusions. Keep publication dates and source references with your notes.</p></li>
      <li><h3>Plan an evaluation</h3><p>Choose a comparison method, explain assumptions and document results so others can assess the evidence.</p></li>
    </ol></EditorialSection>
    <EditorialSection title="Learning in context" id="research-context"><TemporaryPhotograph photoKey={temporaryPhotoPlacements.research} /><InfoPanel title="Documented activity, not a research publication claim"><p>The branch archive records technical discussions, regional sessions and field observation. It does not establish a catalog of branch-authored papers, research grants or completed studies.</p><TextLink href="/news">Read activity photo reports</TextLink></InfoPanel></EditorialSection>
    <InstitutionalCta />
  </div>
}

export function OpportunitiesPage() {
  return <div className="interior-page" data-page-group="c">
    <EditorialSection title="Global programs. Individual pathways." id="student-programs" intro="Explore official IEEE programs for students. Verify current eligibility, deadlines, costs and access conditions on each program’s website; a listing is not a local event or guaranteed award.">
      <FilterCollection items={programs}>{items=><div className="ds-grid-3">{items.map(program=><InfoPanel key={program.id} title={program.name} kicker={program.category}><p>{program.summary}</p><TextLink href={program.href} external>Explore program</TextLink></InfoPanel>)}</div>}</FilterCollection>
    </EditorialSection>
    <EditorialSection title="Before you take part" id="participation-guide"><div className="ds-grid-2"><InfoPanel title="Check the official requirements"><p>Confirm the current rules, membership requirements, application process and program schedule directly with the organizer.</p><TextLink href="/membership">Understand membership</TextLink></InfoPanel><InfoPanel title="Connect with a technical interest"><p>Use literature, technical communities and documented activities to choose a program aligned with what you want to learn.</p><TextLink href="/communities">Explore technical communities</TextLink></InfoPanel></div></EditorialSection>
  </div>
}

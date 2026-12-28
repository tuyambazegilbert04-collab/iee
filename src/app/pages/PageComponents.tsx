import type { ReactNode } from 'react'
import { Button, CategoryLabel, ContentPanel, SectionHeading, TextLink } from '../../components/ui'

export function EditorialSection({ title, intro, children, id }: { title: string; intro?: string; children: ReactNode; id?: string }) {
  return <section id={id} className="interior-section" aria-labelledby={id ? `${id}-heading` : undefined}>
    <SectionHeading align="split" headingId={id ? `${id}-heading` : undefined} title={title} subtitle={intro} />
    {children}
  </section>
}

export function InfoPanel({ title, children, kicker, navy = false }: { title: string; children: ReactNode; kicker?: string; navy?: boolean }) {
  return <ContentPanel variant={navy ? 'navy' : 'bordered'} className="interior-panel">
    {kicker && <div><CategoryLabel tone={navy ? 'gold' : 'blue'}>{kicker}</CategoryLabel></div>}
    <h3>{title}</h3>{children}
  </ContentPanel>
}

export function RelatedContent({ links }: { links: readonly { href: string; label: string; summary: string }[] }) {
  return <EditorialSection title="Continue exploring" id="related-content">
    <div className="ds-grid-3">{links.map(link => <InfoPanel key={link.href} title={link.label}>
      <p>{link.summary}</p><TextLink href={link.href} variant="chevron-secondary">Explore {link.label.toLowerCase()}</TextLink>
    </InfoPanel>)}</div>
  </EditorialSection>
}

export function InstitutionalCta({ title = 'Connect knowledge with practice', description = 'Explore documented branch activities and find your route into the IEEE community.' }: { title?: string; description?: string }) {
  return <ContentPanel variant="navy" className="interior-cta">
    <div><h2>{title}</h2><p>{description}</p></div>
    <div className="branch-actions"><Button href="/membership" variant="pill-inverse">Explore membership</Button><Button href="/contact" variant="pill-inverse">Contact information</Button></div>
  </ContentPanel>
}

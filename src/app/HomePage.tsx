import { TemporaryPhotograph } from './TemporaryPhotograph'
import { temporaryPhotoPlacements } from './temporaryPhotography'
import { useState } from 'react'
import {
  ArchitecturalDivider,
  AudienceTabs,
  Button,
  CategoryLabel,
  Container,
  ContentPanel,
  EditorialCard,
  FeatureCard,
  ImageFrame,
  ProfilePlaceholder,
  Section,
  SectionHeading,
  TextLink,
} from '../components/ui'
import {
  communitiesSection,
  developerRecognitionSection,
  gallerySection,
  happeningSection,
  heroContent,
  innovationsSection,
  institutionalCtaSection,
  leadershipSection,
  membershipOpportunitiesSection,
  pathwaySection,
} from './homepageData'
import { DeveloperProfileCard } from './DeveloperProfileCard'

export function HomePage() {
  const [slideIndex, setSlideIndex] = useState(0)
  const slides = heroContent.slides
  const currentSlide = slides[slideIndex] ?? slides[0]
  const nextIndex = (slideIndex + 1) % slides.length
  const nextSlide = slides[nextIndex] ?? slides[0]

  return (
    <>
      {/* 1. Immersive Institutional Photographic Hero */}
      <Section
        surface="navy"
        spacing="none"
        chamfer
        chamferBackdrop="muted"
        aria-label="Featured branch highlight"
        className="home-hero"
      >
        <div className="home-hero__media">
          <img
            key={currentSlide.id}
            className="home-hero__image"
            src={currentSlide.image.src}
            alt={currentSlide.image.alt}
            width={currentSlide.image.width}
            height={currentSlide.image.height}
            fetchPriority={slideIndex === 0 ? 'high' : undefined}
            decoding="async"
            style={
              currentSlide.image.focalPoint
                ? { objectPosition: currentSlide.image.focalPoint }
                : undefined
            }
          />
        </div>

        <Container className="home-hero__content">
          <ContentPanel
            variant="hero-split"
            className="home-hero__panel"
            topSlot={<h1>{heroContent.heading}</h1>}
          >
            <p className="home-hero__lead">{heroContent.description}</p>
            <div className="branch-actions home-hero__actions">
              <TextLink href={heroContent.primaryCta.href} variant="chevron">
                {heroContent.primaryCta.label}
              </TextLink>
              <TextLink
                href={heroContent.secondaryCta.href}
                variant="chevron-secondary"
              >
                {heroContent.secondaryCta.label}
              </TextLink>
            </div>
          </ContentPanel>

          <div
            className="home-hero__controls"
            data-surface="navy"
            role="group"
            aria-label="Hero photograph selection"
          >
            <button
              type="button"
              className="home-hero__switch"
              aria-label={`Switch hero photograph to ${nextSlide.shortLabel} (currently showing photo ${slideIndex + 1} of ${slides.length}: ${currentSlide.caption})`}
              onClick={() => setSlideIndex(nextIndex)}
            >
              Photo {slideIndex + 1} / {slides.length} · Switch
            </button>
          </div>
        </Container>
      </Section>

      {/* 2. Happening Across Our Student Branch */}
      <Section
        id="happening"
        aria-labelledby="happening-heading"
        surface="muted"
        topDivider="overlap"
        chamfer
        chamferBackdrop="white"
      >
        <Container>
          <SectionHeading
            headingId="happening-heading"
            title={happeningSection.title}
            subtitle={happeningSection.subtitle}
          />

          <div className="ds-grid-3">
            {happeningSection.items.map((item) => (
              <FeatureCard
                key={item.id}
                category={item.category}
                title={item.title}
                href={item.href}
                meta={item.meta}
                image={item.image}
              />
            ))}
          </div>

          <div className="home-section-actions">
            <Button href="/events">View Event Archive</Button>
            <Button href="/news">Read Activity Reports</Button>
          </div>
        </Container>
      </Section>

      {/* 3. Find Your Path at IEEE */}
      <Section
        id="about-pathways"
        aria-labelledby="community-heading"
        surface="white"
        topDivider="overlap"
      >
        <Container>
          <SectionHeading
            headingId="community-heading"
            title={pathwaySection.title}
            subtitle={pathwaySection.subtitle}
          />

          <AudienceTabs
            prompt={pathwaySection.prompt}
            items={pathwaySection.items}
          />
        </Container>
      </Section>

      {/* 4. Latest Innovations */}
      <Section
        id="innovations"
        aria-labelledby="innovations-heading"
        surface="white"
        topDivider="inset"
      >
        <Container>
          <SectionHeading
            align="split"
            headingId="innovations-heading"
            title={innovationsSection.title}
            subtitle={innovationsSection.subtitle}
            action={
              <Button href={innovationsSection.ctaHref}>
                {innovationsSection.ctaLabel}
              </Button>
            }
          />

          <div className="ds-grid-innovations">
            {innovationsSection.items.map((item) => (
              <EditorialCard
                key={item.id}
                category={item.category}
                title={item.title}
                excerpt={item.excerpt}
                meta={item.meta}
                href={item.href}
                featured={item.featured}
                image={item.image}
              />
            ))}
          </div>
        </Container>
      </Section>

      {/* 5. Technical Communities */}
      <Section
        id="communities"
        aria-labelledby="communities-heading"
        surface="muted"
        topDivider="inset"
        chamfer
        chamferBackdrop="white"
      >
        <Container>
          <SectionHeading
            align="split"
            headingId="communities-heading"
            title={communitiesSection.title}
            subtitle={communitiesSection.subtitle}
            action={
              <Button href={communitiesSection.ctaHref}>
                {communitiesSection.ctaLabel}
              </Button>
            }
          />

          <div className="ds-grid-4 home-communities-grid">
            {communitiesSection.globalSocieties.map((society) => (
              <ContentPanel
                key={society.id}
                variant="bordered"
                className="home-community-card"
              >
                <div>
                  <CategoryLabel tone="blue">{society.tierLabel}</CategoryLabel>
                </div>
                <h3 className="home-card-heading">{society.name}</h3>
                <p className="home-card-copy">{society.summary}</p>
                <div className="home-card-footer">
                  <TextLink
                    href={society.href}
                    variant="chevron-secondary"
                    external={society.external}
                  >
                    {society.ctaLabel}
                  </TextLink>
                </div>
              </ContentPanel>
            ))}
          </div>

          <div className="ds-grid-2 home-ecosystem-split">
            <ContentPanel variant="bordered" className="home-ecosystem-card">
              <div>
                <CategoryLabel tone="navy">
                  Regional Ecosystem Collaborations
                </CategoryLabel>
              </div>
              <h3 className="home-card-heading">
                Documented IEEE Rwanda &amp; Inter-University Sessions
              </h3>
              <ul className="home-structured-list">
                {communitiesSection.regionalCollaborations.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
              <div className="home-card-footer">
                <TextLink href="/gallery" variant="chevron-secondary">
                  Inspect documented session photos
                </TextLink>
              </div>
            </ContentPanel>

            <ContentPanel variant="navy" className="home-ecosystem-card">
              <div>
                <CategoryLabel tone="gold">
                  {communitiesSection.governanceNotice.kicker}
                </CategoryLabel>
              </div>
              <h3 className="home-card-heading">
                {communitiesSection.governanceNotice.heading}
              </h3>
              <p className="home-card-copy">
                {communitiesSection.governanceNotice.body}
              </p>
              <div className="home-card-footer">
                <TextLink
                  href={communitiesSection.governanceNotice.ctaHref}
                  variant="chevron-inverse"
                >
                  {communitiesSection.governanceNotice.ctaLabel}
                </TextLink>
              </div>
            </ContentPanel>
          </div>
        </Container>
      </Section>

      {/* 6. Membership and Professional Opportunities */}
      <Section
        id="membership"
        aria-labelledby="membership-heading"
        surface="white"
        topDivider="overlap"
      >
        <Container>
          <SectionHeading
            headingId="membership-heading"
            title={membershipOpportunitiesSection.title}
            subtitle={membershipOpportunitiesSection.subtitle}
          />

          <div className="ds-grid-2 home-membership-split">
            <ContentPanel variant="bordered" className="home-membership-panel">
              <div>
                <CategoryLabel tone="blue">
                  {membershipOpportunitiesSection.branchParticipation.kicker}
                </CategoryLabel>
              </div>
              <h3 className="home-card-heading">
                {membershipOpportunitiesSection.branchParticipation.heading}
              </h3>
              <p className="home-card-copy">
                {membershipOpportunitiesSection.branchParticipation.description}
              </p>
              <ul className="home-structured-list">
                {membershipOpportunitiesSection.branchParticipation.points.map(
                  (point) => (
                    <li key={point}>{point}</li>
                  ),
                )}
              </ul>
              <div className="home-card-footer">
                <TextLink
                  href={
                    membershipOpportunitiesSection.branchParticipation.ctaHref
                  }
                  variant="chevron"
                >
                  {membershipOpportunitiesSection.branchParticipation.ctaLabel}
                </TextLink>
              </div>
            </ContentPanel>

            <ContentPanel variant="navy" className="home-membership-panel">
              <div>
                <CategoryLabel tone="gold">
                  {membershipOpportunitiesSection.globalMembership.kicker}
                </CategoryLabel>
              </div>
              <h3 className="home-card-heading">
                {membershipOpportunitiesSection.globalMembership.heading}
              </h3>
              <p className="home-card-copy">
                {membershipOpportunitiesSection.globalMembership.description}
              </p>
              <ul className="home-opportunity-list">
                {membershipOpportunitiesSection.opportunities.map((program) => (
                  <li key={program.href} className="home-opportunity-item">
                    <span className="home-opportunity-item__kicker">
                      {program.category}
                    </span>
                    <TextLink
                      href={program.href}
                      variant="chevron-inverse"
                      external
                    >
                      {program.name}
                    </TextLink>
                    <p>{program.summary}</p>
                  </li>
                ))}
              </ul>
              <div className="home-card-footer">
                <TextLink
                  href={membershipOpportunitiesSection.globalMembership.ctaHref}
                  variant="chevron-inverse"
                >
                  {membershipOpportunitiesSection.globalMembership.ctaLabel}
                </TextLink>
              </div>
            </ContentPanel>
          </div>

          <div className="home-pill-row">
            {membershipOpportunitiesSection.pillActions.map((action) => (
              <Button
                key={action.href}
                href={action.href}
                external={action.external}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </Container>
      </Section>

      {/* 7. Leadership */}
      <Section
        id="leadership"
        aria-labelledby="leadership-heading"
        surface="muted"
        topDivider="inset"
        chamfer
        chamferBackdrop="white"
      >
        <Container>
          <SectionHeading
            align="split"
            headingId="leadership-heading"
            title={leadershipSection.title}
            subtitle={leadershipSection.subtitle}
            action={
              <Button href={leadershipSection.ctaHref}>
                {leadershipSection.ctaLabel}
              </Button>
            }
          />

          <div className="home-leadership-grid">
            {leadershipSection.roles.map((officer) => (
              <ProfilePlaceholder
                key={officer.role}
                role={officer.role}
                name={officer.name}
                statusNote={officer.responsibility}
                historicalPortrait={officer.historicalPortrait}
              />
            ))}
          </div>
        </Container>
      </Section>

      {/* 7B. Website Design & Development (Distinct Developer Recognition) */}
      <Section
        id="developer-recognition"
        aria-labelledby="developer-heading"
        surface="white"
        spacing="compact"
        topDivider="overlap"
      >
        <Container>
          <SectionHeading
            kicker={developerRecognitionSection.kicker}
            headingId="developer-heading"
            title={developerRecognitionSection.title}
            className="home-developer-heading"
          />
          <DeveloperProfileCard />
        </Container>
      </Section>

      {/* 8. Community Gallery */}
      <Section
        id="gallery"
        aria-labelledby="gallery-heading"
        surface="white"
        topDivider="inset"
      >
        <Container>
          <SectionHeading
            align="split"
            headingId="gallery-heading"
            title={gallerySection.title}
            subtitle={gallerySection.subtitle}
            action={
              <Button href={gallerySection.ctaHref}>
                {gallerySection.ctaLabel}
              </Button>
            }
          />

          <div className="ds-grid-2 home-gallery-grid">
            {gallerySection.items.map((item) => (
              <article
                key={item.id}
                data-surface="white"
                className="home-gallery-card"
              >
                {item.id === 'gallery-campus-banner' ? <TemporaryPhotograph photoKey={temporaryPhotoPlacements.homeGallery} ratio="16/10" /> : <ImageFrame
                  src={item.image.src}
                  alt={item.image.alt}
                  width={item.image.width}
                  height={item.image.height}
                  ratio="16/10"
                  flush
                />}
                <div className="home-gallery-card__body">
                  <div>
                    <CategoryLabel tone="blue">{item.group}</CategoryLabel>
                  </div>
                  {item.id !== 'gallery-campus-banner' && <p className="home-gallery-card__caption">{item.caption}</p>}
                </div>
              </article>
            ))}
          </div>
        </Container>
      </Section>

      {/* 9. Institutional Call to Action */}
      <Section
        id="cta"
        aria-labelledby="cta-heading"
        surface="white"
        topDivider="inset"
        spacing="compact"
      >
        <Container>
          <ContentPanel variant="navy" className="home-cta-banner">
            <div className="home-cta-banner__copy">
              <h2 id="cta-heading" className="home-cta-banner__title">
                {institutionalCtaSection.heading}
              </h2>
              <p className="home-cta-banner__desc">
                {institutionalCtaSection.description}
              </p>
            </div>
            <div className="home-cta-banner__actions">
              <Button
                href={institutionalCtaSection.primaryCta.href}
                variant="pill-inverse"
              >
                {institutionalCtaSection.primaryCta.label}
              </Button>
              <Button
                href={institutionalCtaSection.secondaryCta.href}
                variant="pill-inverse"
              >
                {institutionalCtaSection.secondaryCta.label}
              </Button>
            </div>
          </ContentPanel>
        </Container>
      </Section>

      {/* Vertical Cyan Line Meeting Shared Global Footer Horizontal Rule */}
      <ArchitecturalDivider variant="vertical" className="home-footer-bridge" />
    </>
  )
}

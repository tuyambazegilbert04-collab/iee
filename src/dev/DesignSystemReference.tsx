import { useState } from 'react'
import { CalendarDays, Menu, Pause, Play, Search } from 'lucide-react'
import industrialVisitHero from '../GALLERY/INDUSTRIAL VISIT1.jpg'
import industrialVisitApron from '../GALLERY/INDUSTRIALVISIT2.jpg'
import industrialVisitBay from '../GALLERY/INDUSTRIALVISIT3.jpg'
import comSocSession from '../GALLERY/START1.jpg'
import campusSign from '../GALLERY/START3.jpg'
import branchForum from '../GALLERY/START4.jpg'
import techXGroup from '../GALLERY/TECHX1.jpg'
import techXSpeaker from '../GALLERY/TECHX4.jpg'
import {
  ArchitecturalDivider,
  AudienceTabs,
  Breadcrumb,
  Button,
  CategoryLabel,
  Container,
  ContentPanel,
  EditorialCard,
  EmptyState,
  ErrorState,
  FeatureCard,
  IconButton,
  ImageFrame,
  LoadingState,
  ProfilePlaceholder,
  Section,
  SectionHeading,
  SkipLink,
  TextLink,
} from '../components/ui'
import type { AudienceTabItem } from '../types/design-system'
import { WORKING_BRANCH_IDENTITY } from '../types/governance'
import '../styles/design-system.css'
import './dev-reference.css'

const COLOR_SWATCHES = [
  {
    name: 'IEEE Master Brand Blue',
    token: '--ieee-blue',
    hex: '#00629B',
    provenance: '[BRAND-RULE]',
    contrast: '6.52:1 on #FFFFFF (AA)',
  },
  {
    name: 'Deep Indigo Navy',
    token: '--ieee-navy',
    hex: '#131157',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '16.86:1 on #FFFFFF (AAA)',
  },
  {
    name: 'Action Blue',
    token: '--ieee-action-blue',
    hex: '#22509E',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '7.75:1 on #FFFFFF (AAA)',
  },
  {
    name: 'Overlay Card Blue',
    token: '--ieee-overlay-blue-solid',
    hex: '#1D4D8F',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '8.37:1 w/ #FFFFFF · 6.30:1 w/ #FAE043',
  },
  {
    name: 'Architectural Cyan',
    token: '--ieee-cyan',
    hex: '#2AB5E8',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: 'Decorative 1px hairlines only',
  },
  {
    name: 'Highlight Gold',
    token: '--ieee-gold',
    hex: '#FAE043',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '6.30:1 on #1D4D8F · 13.41:1 on #131157',
  },
  {
    name: 'Pure White',
    token: '--surface-white',
    hex: '#FFFFFF',
    provenance: '[BRAND-RULE]',
    contrast: '15.91:1 w/ #222222 body',
  },
  {
    name: 'Section Cool Gray',
    token: '--surface-muted',
    hex: '#F4F4F5',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '14.47:1 w/ #222222 body',
  },
  {
    name: 'Editorial Cream',
    token: '--surface-cream',
    hex: '#FEEECC',
    provenance: '[APPROVED-SPECIMEN]',
    contrast: '18.32:1 w/ #000000 display',
  },
] as const

const SPACING_TOKENS = [
  { token: '--space-1', px: '4px' },
  { token: '--space-2', px: '8px' },
  { token: '--space-3', px: '12px' },
  { token: '--space-4', px: '16px' },
  { token: '--space-5', px: '20px' },
  { token: '--space-6', px: '24px' },
  { token: '--space-7', px: '28px' },
  { token: '--space-8', px: '32px' },
  { token: '--space-10', px: '40px' },
  { token: '--space-12', px: '48px' },
  { token: '--space-14', px: '56px' },
  { token: '--space-16', px: '64px' },
  { token: '--space-20', px: '80px' },
] as const

const AUDIENCE_ITEMS: readonly AudienceTabItem[] = [
  {
    id: 'students',
    label: 'Undergraduate & Graduate Students',
    heading: 'Practical Engineering Beyond the Classroom',
    description:
      'Connect UR-CST coursework with technical workshops, industrial engineering visits, peer mentorship, and IEEE Region 8 student activities.',
    highlights: [
      'Hands-on technical sessions and collaborative forums',
      'Direct exposure to production engineering operations in Rwanda',
    ],
    ctaLabel: 'Explore student participation',
    ctaHref: '#cards',
  },
  {
    id: 'researchers',
    label: 'Student Researchers & Authors',
    heading: 'Technical Literature & Standards Literacy',
    description:
      'Build familiarity with IEEE Xplore publications, engineering standards, and structured technical communication across computing, power, and communications.',
    ctaLabel: 'Explore IEEE Xplore Digital Library',
    ctaHref: 'https://ieeexplore.ieee.org/',
    external: true,
  },
  {
    id: 'volunteers',
    label: 'Student Leaders & Volunteers',
    heading: 'Institutional Leadership & Community Organization',
    description:
      'Develop organizational, technical-program, and community leadership skills within a recognized student engineering structure.',
    ctaLabel: 'Review leadership presentation standards',
    ctaHref: '#leadership',
  },
  {
    id: 'prospective',
    label: 'Prospective IEEE Student Members',
    heading: 'Local Branch Community & Global IEEE Membership',
    description:
      'Participate locally in campus activities while completing official IEEE Student Membership enrollment directly through ieee.org.',
    ctaLabel: 'Visit official IEEE membership portal',
    ctaHref: WORKING_BRANCH_IDENTITY.canonicalJoinUrl,
    external: true,
  },
]

export default function DesignSystemReference() {
  const [menuExpanded, setMenuExpanded] = useState(false)
  const [mediaPaused, setMediaPaused] = useState(true)
  const [asyncDemoMode, setAsyncDemoMode] = useState<
    'cards-loading' | 'panel-loading' | 'empty' | 'error'
  >('empty')
  const [retryCount, setRetryCount] = useState(0)

  return (
    <div className="ds-root">
      <SkipLink targetId="ds-ref-main" />

      <header data-surface="navy" className="dev-ref-banner">
        <Container>
          <div className="dev-ref-banner__inner">
            <div>
              <span className="dev-ref-badge">
                DEV-ONLY COMPONENT REFERENCE · EXCLUDED FROM PROD BUILD
              </span>
              <p style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
                {WORKING_BRANCH_IDENTITY.fullName} — Live production primitives (
                <code>src/components/ui/</code>) locked to Master Visual Specimen v1.0.
              </p>
            </div>
            <TextLink href="/" variant="chevron-inverse">
              Return to Baseline App
            </TextLink>
          </div>

          <nav aria-label="Component reference sections">
            <ul className="dev-ref-toc">
              <li><a href="#palette">01. Color Palette</a></li>
              <li><a href="#typography">02. Typography</a></li>
              <li><a href="#spacing">03. Spacing &amp; Grids</a></li>
              <li><a href="#actions">04. Buttons, Links &amp; Focus</a></li>
              <li><a href="#motifs">05. Architectural Motifs</a></li>
              <li><a href="#cards">06. Editorial &amp; Feature Cards</a></li>
              <li><a href="#tabs">07. Audience Tabs</a></li>
              <li><a href="#states">08. Async States</a></li>
              <li><a href="#leadership">09. Leadership Placeholders</a></li>
            </ul>
          </nav>
        </Container>
      </header>

      <main id="ds-ref-main" tabIndex={-1}>
        <Section id="surface-regression" surface="navy" chamfer chamferBackdrop="white" topDivider="overlap">
          <Container>
            <h2>Plain heading on navy</h2>
            <TextLink href="#spacing">Link on navy</TextLink>
            <ContentPanel variant="muted">
              <h3>Plain heading on a nested light surface</h3>
              <Button>Focus on light</Button>
              <ContentPanel variant="navy">
                <h3>Plain heading on nested navy</h3>
                <Button>Focus on navy</Button>
              </ContentPanel>
            </ContentPanel>
          </Container>
        </Section>
        <Section id="compact-regression" spacing="compact" surface="muted">
          <Container>Compact section</Container>
        </Section>
        <Section id="none-regression" spacing="none">
          <Container>No section padding</Container>
        </Section>


        {/* 01. COLOR PALETTE */}
        <Section id="palette" surface="white" aria-labelledby="heading-palette">
          <Container>
            <Breadcrumb
              items={[
                { label: 'Dev Tools', href: '/?dev=design-system' },
                { label: 'Phase 1 Design System Reference' },
              ]}
              style={{ marginBottom: 'var(--space-6)' }}
            />
            <SectionHeading
              align="split"
              level="h1"
              headingId="heading-palette"
              kicker="01 · Centralized Color Tokens"
              title="Approved IEEE Brand & Editorial Palette"
              subtitle="All colors resolve directly from src/styles/tokens.css with verified WCAG 2.2 luminance contrast pairs."
            />

            <div className="dev-swatch-grid">
              {COLOR_SWATCHES.map((swatch) => (
                <div key={swatch.token} className="dev-swatch">
                  <div
                    className="dev-swatch__chip"
                    style={{ backgroundColor: `var(${swatch.token})` }}
                  />
                  <div className="dev-swatch__body">
                    <span className="dev-swatch__token">{swatch.token}</span>
                    <strong>
                      {swatch.name} · {swatch.hex}
                    </strong>
                    <span>{swatch.provenance}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {swatch.contrast}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </Section>

        {/* 02. TYPOGRAPHY HIERARCHY */}
        <Section
          id="typography"
          surface="muted"
          chamfer
          chamferBackdrop="white"
          topDivider="inset"
          aria-labelledby="heading-typography"
        >
          <Container>
            <SectionHeading
              headingId="heading-typography"
              kicker="02 · Open Sans Type Hierarchy"
              title="Lightweight Editorial Display & Structured UI Labels"
              subtitle="Reproduces the approved Open Sans 300 / 400 / 600 / 700 hierarchy from Master Visual Specimen v1.0."
            />

            <ContentPanel variant="bordered">
              <div className="dev-type-specimen">
                <div className="dev-type-row">
                  <CategoryLabel tone="blue">--text-hero · 300 Light</CategoryLabel>
                  <p
                    style={{
                      fontSize: 'var(--text-hero)',
                      fontWeight: 'var(--font-weight-light)',
                      lineHeight: 'var(--leading-tight)',
                      letterSpacing: 'var(--tracking-display)',
                      color: 'var(--text-display)',
                    }}
                  >
                    Advancing Technology. Empowering Students.
                  </p>
                </div>

                <div className="dev-type-row">
                  <CategoryLabel tone="blue">--text-h2 · 300 Light</CategoryLabel>
                  <p
                    style={{
                      fontSize: 'var(--text-h2)',
                      fontWeight: 'var(--font-weight-light)',
                      lineHeight: 'var(--leading-heading)',
                      letterSpacing: 'var(--tracking-display)',
                      color: 'var(--text-display)',
                    }}
                  >
                    Happening Across Our Student Branch
                  </p>
                </div>

                <div className="dev-type-row">
                  <CategoryLabel tone="blue">--text-prompt · 300 Light Italic</CategoryLabel>
                  <p
                    style={{
                      fontSize: 'var(--text-prompt)',
                      fontWeight: 'var(--font-weight-light)',
                      fontStyle: 'italic',
                    }}
                  >
                    Find your path at IEEE UR-CST
                  </p>
                </div>

                <div className="dev-type-row">
                  <CategoryLabel tone="blue">--text-body · 400 Regular (16px / 1.62)</CategoryLabel>
                  <p style={{ maxWidth: 'var(--container-narrow)' }}>
                    Connecting University of Rwanda — College of Science and Technology
                    students to global engineering knowledge, technical communities, and
                    hands-on practice while maintaining strict institutional accuracy.
                  </p>
                </div>

                <div className="dev-cluster">
                  <CategoryLabel tone="black">Black Kicker</CategoryLabel>
                  <CategoryLabel tone="blue">IEEE Blue Kicker</CategoryLabel>
                  <CategoryLabel tone="navy">Deep Navy Kicker</CategoryLabel>
                  <span
                    style={{
                      backgroundColor: 'var(--ieee-navy)',
                      padding: 'var(--space-1) var(--space-3)',
                      borderRadius: 'var(--radius-xs)',
                    }}
                  >
                    <CategoryLabel tone="gold">Gold Kicker on Navy</CategoryLabel>
                  </span>
                </div>
              </div>
            </ContentPanel>
          </Container>
        </Section>

        {/* 03. SPACING & GRIDS */}
        <Section
          id="spacing"
          surface="white"
          topDivider="overlap"
          aria-labelledby="heading-spacing"
        >
          <Container>
            <SectionHeading
              headingId="heading-spacing"
              kicker="03 · Spacing & Responsive Grids"
              title="4px Spacing Scale & Reflow-Safe Layout Grids"
              subtitle="Resize viewport from 1920px down to 320px (or 200% zoom) to verify 4-col, 3-col, 2-col, and 1.5fr:1fr:1fr grid reflow."
            />

            <ContentPanel variant="bordered" style={{ marginBottom: 'var(--space-10)' }}>
              <div className="dev-space-list">
                {SPACING_TOKENS.map((item) => (
                  <div key={item.token} className="dev-space-row">
                    <span>{item.token}</span>
                    <span>{item.px}</span>
                    <div>
                      <div
                        className="dev-space-bar"
                        style={{ width: `var(${item.token})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </ContentPanel>

            <div className="ds-grid-4" style={{ marginBottom: 'var(--space-6)' }}>
              <div className="dev-grid-cell">.ds-grid-4 · Col 1</div>
              <div className="dev-grid-cell">.ds-grid-4 · Col 2</div>
              <div className="dev-grid-cell">.ds-grid-4 · Col 3</div>
              <div className="dev-grid-cell">.ds-grid-4 · Col 4</div>
            </div>

            <div className="ds-grid-innovations">
              <div className="dev-grid-cell">.ds-grid-innovations · Lead 1.5fr</div>
              <div className="dev-grid-cell">.ds-grid-innovations · 1fr</div>
              <div className="dev-grid-cell">.ds-grid-innovations · 1fr</div>
            </div>
          </Container>
        </Section>

        {/* 04. BUTTONS, LINKS, HOVER & FOCUS STATES */}
        <Section id="actions" surface="muted" topDivider="inset" aria-labelledby="heading-actions">
          <Container>
            <SectionHeading
              headingId="heading-actions"
              kicker="04 · Interactive Controls & Focus Indicators"
              title="Outlined Pill Buttons, Icon Triggers & Chevron Links"
              subtitle="Use Tab and Shift+Tab to inspect 2px #00629B focus rings on light surfaces and 2px #63D2FA focus rings on dark navy surfaces."
            />

            <div className="ds-grid-2">
              <ContentPanel variant="bordered">
                <CategoryLabel tone="blue">Light Surface Controls</CategoryLabel>
                <div className="dev-cluster" style={{ marginTop: 'var(--space-4)' }}>
                  <Button variant="pill-outline">Explore Benefits</Button>
                  <Button variant="pill-solid">Primary Action</Button>
                  <Button variant="pill-outline" size="compact">
                    Compact Pill
                  </Button>
                  <Button variant="pill-outline" disabled>
                    Disabled
                  </Button>
                  <Button
                    variant="pill-outline"
                    href={WORKING_BRANCH_IDENTITY.canonicalJoinUrl}
                    external
                  >
                    Join on IEEE.org
                  </Button>
                </div>

                <div className="dev-cluster" style={{ marginTop: 'var(--space-6)' }}>
                  <IconButton ariaLabel="Open search panel">
                    <Search size={20} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    ariaLabel="Toggle navigation drawer"
                    expanded={menuExpanded}
                    onClick={() => setMenuExpanded((prev) => !prev)}
                  >
                    <Menu size={22} aria-hidden="true" />
                  </IconButton>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    aria-expanded=&quot;{String(menuExpanded)}&quot;
                  </span>
                </div>

                <div className="dev-cluster" style={{ marginTop: 'var(--space-6)' }}>
                  <TextLink href="#cards" variant="chevron">
                    Join Our Community
                  </TextLink>
                  <TextLink href="#tabs" variant="chevron-secondary">
                    Discover Activities
                  </TextLink>
                  <TextLink
                    href="https://www.ieee.org/"
                    variant="inline"
                    external
                  >
                    Official IEEE.org Portal
                  </TextLink>
                </div>
              </ContentPanel>

              <ContentPanel variant="navy">
                <CategoryLabel tone="gold">Dark Navy Surface (.dark-surface)</CategoryLabel>
                <Breadcrumb
                  inverse
                  items={[
                    { label: 'Home', href: '#palette' },
                    { label: 'Activities', href: '#cards' },
                    { label: 'Inverse Breadcrumb' },
                  ]}
                  style={{ marginTop: 'var(--space-3)' }}
                />
                <div className="dev-cluster" style={{ marginTop: 'var(--space-5)' }}>
                  <Button variant="pill-inverse">Collaborate With Us</Button>
                  <IconButton
                    tone="inverse"
                    ariaLabel="Search on dark header"
                  >
                    <Search size={20} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    tone="overlay"
                    pressed={!mediaPaused}
                    ariaLabel={mediaPaused ? 'Play hero slideshow' : 'Pause hero slideshow'}
                    onClick={() => setMediaPaused((prev) => !prev)}
                  >
                    {mediaPaused ? (
                      <Play size={18} aria-hidden="true" />
                    ) : (
                      <Pause size={18} aria-hidden="true" />
                    )}
                  </IconButton>
                </div>
                <div className="dev-cluster" style={{ marginTop: 'var(--space-5)' }}>
                  <TextLink href="#tabs" variant="chevron-inverse">
                    Explore Student Pathways
                  </TextLink>
                </div>
              </ContentPanel>
            </div>
          </Container>
        </Section>

        {/* 05. ARCHITECTURAL MOTIFS & HERO SPLIT PANEL */}
        <Section
          id="motifs"
          surface="white"
          topDivider="inset"
          aria-labelledby="heading-motifs"
        >
          <Container>
            <SectionHeading
              headingId="heading-motifs"
              kicker="05 · Architectural Motifs & Split Panels"
              title="Hero Split Panel, ImageFrame & Cyan Dividers"
              subtitle="Demonstrates the two-tier #131157 + #FFFFFF hero split panel, aspect-ratio locked ImageFrame, and 1px #2AB5E8 dividers."
            />

            <div className="ds-grid-2" style={{ alignItems: 'center' }}>
              <ContentPanel
                variant="hero-split"
                topSlot={<h2>Advancing Technology. Empowering Students.</h2>}
              >
                <p>
                  Connecting University of Rwanda — College of Science and Technology
                  students to global engineering knowledge, professional communities,
                  and hands-on technical practice.
                </p>
                <div className="dev-cluster">
                  <TextLink href="#tabs" variant="chevron">
                    Join Our Community
                  </TextLink>
                  <TextLink href="#cards" variant="chevron-secondary">
                    Discover Our Activities
                  </TextLink>
                </div>
              </ContentPanel>

              <ImageFrame
                src={campusSign}
                alt="University of Rwanda College of Sciences and Technology campus monument sign."
                width={1536}
                height={2048}
                ratio="16/10"
                focalPoint="center 38%"
                caption="ImageFrame (16/10) — Authentic UR-CST campus monument photograph (START3.jpg)."
              />
            </div>

            <div style={{ marginTop: 'var(--space-10)' }}>
              <CategoryLabel tone="blue">Horizontal Cyan Hairline Motif</CategoryLabel>
              <ArchitecturalDivider
                variant="horizontal"
                style={{ marginTop: 'var(--space-3)' }}
              />
            </div>
          </Container>
        </Section>

        {/* 06. FEATURE CARDS & ASYMMETRIC EDITORIAL CARDS */}
        <Section
          id="cards"
          surface="muted"
          chamfer
          chamferBackdrop="white"
          topDivider="inset"
          aria-labelledby="heading-feature-cards"
        >
          <Container>
            <SectionHeading
              headingId="heading-feature-cards"
              title="Happening Across Our Student Branch"
              subtitle="Equal 3-column FeatureCard grid on Section Cool Gray (#F4F4F5) with bottom-right 45° chamfer."
            />

            <div className="ds-grid-3">
              <FeatureCard
                category="Symposium · Documented Activity"
                title="IEEE Computer Society SYP TechX Rwanda: Career Growth in a Digital Age"
                href="#cards"
                meta="Kigali, Rwanda · Regional Student & YP Symposium"
                image={{
                  src: techXGroup,
                  alt: 'Participants and speakers gathered beneath the IEEE Computer Society SYP TechX Rwanda 2026 banner.',
                  width: 800,
                  height: 500,
                }}
              />
              <FeatureCard
                category="Industrial Visit · Documented Activity"
                title="Autonomous Logistics & Flight Operations Visit at Zipline Muhanga"
                href="#cards"
                meta="Muhanga, Rwanda · Engineering Field Exposure"
                image={{
                  src: industrialVisitApron,
                  alt: 'Students in IEEE shirts discussing autonomous flight operations at Zipline Muhanga.',
                  width: 800,
                  height: 607,
                }}
              />
              <FeatureCard
                category="Campus Forum · Documented Activity"
                title="Inter-University Student Leadership & Engineering Dialogue"
                href="#cards"
                meta="UR-CST · Student Branch Forum"
                image={{
                  src: branchForum,
                  alt: 'Student presenter addressing an engineering panel alongside the University of Rwanda IEEE Student Branch banner.',
                  width: 800,
                  height: 600,
                }}
              />
            </div>
          </Container>
        </Section>

        <Section
          surface="white"
          topDivider="overlap"
          aria-labelledby="heading-editorial-cards"
        >
          <Container>
            <SectionHeading
              align="split"
              headingId="heading-editorial-cards"
              title="Technical Focus & Branch Highlights"
              action={
                <Button variant="pill-outline" href="#cards">
                  Explore Innovation
                </Button>
              }
            />

            <div className="ds-grid-innovations">
              <EditorialCard
                featured
                category="Computing & AI Systems"
                title="Building Practical Engineering Competence Through Peer Technical Forums"
                excerpt="Peer-led workshops and technical talks bridging classroom algorithms with applied computing challenges."
                meta="Documented Branch Activity · Kigali, Rwanda"
                href="#cards"
                image={{
                  src: techXSpeaker,
                  alt: 'Student speaker presenting at microphone with an IEEE desk flag in the foreground.',
                  width: 800,
                  height: 640,
                }}
              />
              <EditorialCard
                category="Communications & IoT"
                title="Connecting Students With Regional Communications Society Sessions"
                meta="IEEE Rwanda Ecosystem Collaboration"
                href="#cards"
                image={{
                  src: comSocSession,
                  alt: 'Student speaker presenting in front of an IEEE Communications Society Rwanda banner.',
                  width: 799,
                  height: 534,
                }}
              />
              <EditorialCard
                category="Embedded & Aerial Systems"
                title="Observing Production Hardware and Safety Operations in the Field"
                meta="Zipline Muhanga Visit · Engineering Archive"
                href="#cards"
                image={{
                  src: industrialVisitBay,
                  alt: 'Three student branch participants inside an engineering bay during the Zipline visit.',
                  width: 800,
                  height: 534,
                }}
              />
            </div>
          </Container>
        </Section>

        {/* 07. INTERACTIVE AUDIENCE TABS */}
        <Section
          id="tabs"
          surface="white"
          topDivider="inset"
          aria-labelledby="heading-tabs"
        >
          <Container>
            <SectionHeading
              headingId="heading-tabs"
              title="Bridging Academic Theory and Global Engineering Practice"
              subtitle="Keyboard-accessible WAI-ARIA tablist (ArrowUp / ArrowDown / Home / End) paired with the 45° cyan rule and #131157 panel."
            />
            <AudienceTabs items={AUDIENCE_ITEMS} />
          </Container>
        </Section>

        {/* 08. LOADING, EMPTY & ERROR STATES */}
        <Section
          id="states"
          surface="muted"
          topDivider="inset"
          aria-labelledby="heading-states"
        >
          <Container>
            <SectionHeading
              headingId="heading-states"
              kicker="08 · Explicit Async Resource States (IR-05)"
              title="Loading, Empty & Error Primitives"
              subtitle="Ensures configured empty database queries render an honest EmptyState rather than resurrecting stale static fixtures."
            />

            <div
              className="dev-cluster"
              style={{ justifyContent: 'center', marginBottom: 'var(--space-8)' }}
            >
              <Button
                variant={asyncDemoMode === 'empty' ? 'pill-solid' : 'pill-outline'}
                size="compact"
                onClick={() => setAsyncDemoMode('empty')}
              >
                Empty State
              </Button>
              <Button
                variant={
                  asyncDemoMode === 'cards-loading' ? 'pill-solid' : 'pill-outline'
                }
                size="compact"
                onClick={() => setAsyncDemoMode('cards-loading')}
              >
                Cards Loading
              </Button>
              <Button
                variant={
                  asyncDemoMode === 'panel-loading' ? 'pill-solid' : 'pill-outline'
                }
                size="compact"
                onClick={() => setAsyncDemoMode('panel-loading')}
              >
                Panel &amp; Inline Loading
              </Button>
              <Button
                variant={asyncDemoMode === 'error' ? 'pill-solid' : 'pill-outline'}
                size="compact"
                onClick={() => setAsyncDemoMode('error')}
              >
                Error State
              </Button>
            </div>

            {asyncDemoMode === 'empty' && (
              <EmptyState
                icon={<CalendarDays size={32} />}
                title="No upcoming events are currently scheduled"
                description="When new workshops, technical talks, or IEEE Region 8 student activities are confirmed by Branch leadership, they will be published here."
                action={
                  <Button variant="pill-outline" href="#cards">
                    Browse Past Activity Archive
                  </Button>
                }
              />
            )}

            {asyncDemoMode === 'cards-loading' && (
              <LoadingState
                variant="cards"
                count={3}
                label="Loading published branch events..."
              />
            )}

            {asyncDemoMode === 'panel-loading' && (
              <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
                <div>
                  <LoadingState
                    variant="inline"
                    label="Checking publication status..."
                  />
                </div>
                <LoadingState
                  variant="panel"
                  label="Loading announcement details..."
                />
              </div>
            )}

            {asyncDemoMode === 'error' && (
              <ErrorState
                title="Unable to reach event directory"
                message={`The live event service did not respond (retry attempts: ${retryCount}). Please try again or review our static branch archive.`}
                onRetry={() => setRetryCount((count) => count + 1)}
                secondaryAction={
                  <TextLink href="#cards" variant="inline">
                    View documented branch highlights
                  </TextLink>
                }
              />
            )}
          </Container>
        </Section>

        {/* 09. LEADERSHIP PLACEHOLDERS */}
        <Section
          id="leadership"
          surface="white"
          topDivider="inset"
          aria-labelledby="heading-leadership"
        >
          <Container>
            <SectionHeading
              headingId="heading-leadership"
              kicker="09 · Executive Committee Governance (IR-03)"
              title="Verified Portrait & Dignified Neutral Placeholder Pattern"
              subtitle="Replaces unapproved robot and watermarked stock files with uniform institutional placeholders whenever portraits or officer consents are pending."
            />

            <div className="ds-grid-3">
              <ProfilePlaceholder
                role="Chairman"
                statusNote="Name and portrait consent pending"
              />
              <ProfilePlaceholder
                role="Secretary"
                statusNote="Neutral placeholder active (quarantined robot graphic excluded)"
              />
              <ProfilePlaceholder
                role="Treasurer"
                statusNote="Neutral placeholder active (quarantined watermarked graphic excluded)"
              />
            </div>

            <div style={{ marginTop: 'var(--space-12)' }}>
              <ImageFrame
                src={industrialVisitHero}
                alt="University of Rwanda IEEE Student Branch members at Zipline Muhanga Flight Operations."
                width={2048}
                height={1366}
                ratio="16/9"
                focalPoint="center 35%"
                caption="Full-width 16/9 ImageFrame specimen — Zipline Muhanga industrial engineering visit (INDUSTRIAL VISIT1.jpg)."
              />
            </div>
          </Container>
        </Section>
      </main>
    </div>
  )
}

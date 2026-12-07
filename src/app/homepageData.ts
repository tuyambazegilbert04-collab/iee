import type {
  AudienceTabItem,
  CardImageSpec,
} from '../types/design-system'
import {
  WORKING_BRANCH_IDENTITY,
  type CommunityAffiliationTier,
  type EventScope,
} from '../types/governance'
import industrialVisit1 from '../GALLERY/INDUSTRIAL VISIT1.jpg'
import industrialVisit2 from '../GALLERY/INDUSTRIALVISIT2.jpg'
import industrialVisit3 from '../GALLERY/INDUSTRIALVISIT3.jpg'
import start1 from '../GALLERY/START1.jpg'
import start2 from '../GALLERY/START 2.jpg'
import start4 from '../GALLERY/START4.jpg'
import start5 from '../GALLERY/START5.jpg'
import techx1 from '../GALLERY/TECHX1.jpg'
import techx2 from '../GALLERY/TECHX2.jpg'
import techx3 from '../GALLERY/TECHX3.jpg'
import techx4 from '../GALLERY/TECHX4.jpg'
import chairmanPortrait from '../team profile/chairman.png'
import mediaLeadPortrait from '../team profile/media lead.jpeg'
import webmasterPortrait from '../team profile/webmaster.jpeg'

export interface HeroSlideSpec {
  readonly id: string
  readonly shortLabel: string
  readonly caption: string
  readonly image: CardImageSpec
}

export const heroContent = {
  heading: 'Advancing Technology. Empowering Students.',
  description:
    'Connecting University of Rwanda — College of Science and Technology students to global engineering knowledge, professional communities, and hands-on technical practice.',
  primaryCta: {
    label: 'Join Our Community',
    href: '/membership',
  },
  secondaryCta: {
    label: 'Discover Our Activities',
    href: '/events',
  },
  slides: [
    {
      id: 'zipline-visit',
      shortLabel: 'Zipline Muhanga field visit',
      caption: 'Zipline Muhanga Flight Operations · Documented Field Visit',
      image: {
        src: industrialVisit1,
        width: 2048,
        height: 1366,
        focalPoint: 'center 35%',
        priority: true,
        alt: 'University of Rwanda IEEE Student Branch participants gathered at the Zipline Muhanga Flight Operations facility during an engineering field visit.',
      },
    },
    {
      id: 'techx-symposium',
      shortLabel: 'TechX Rwanda symposium',
      caption: 'IEEE Computer Society SYP TechX Rwanda · Kigali Symposium',
      image: {
        src: techx1,
        width: 800,
        height: 500,
        focalPoint: 'center 38%',
        alt: 'Participants and speakers gathered beneath the IEEE Computer Society SYP TechX Rwanda symposium banner.',
      },
    },
  ] satisfies readonly HeroSlideSpec[],
} as const

export interface HappeningActivitySpec {
  readonly id: string
  readonly category: string
  readonly scope: EventScope
  readonly title: string
  readonly href: string
  readonly meta: string
  readonly image: CardImageSpec
}

export const happeningSection = {
  title: 'Happening Across Our Student Branch',
  subtitle:
    'Verified technical symposiums, industrial field visits, and campus engineering sessions documented across our Student Branch archive.',
  items: [
    {
      id: 'techx',
      category: 'Symposium · Documented Activity',
      scope: 'IEEE Region 8',
      title:
        'IEEE Computer Society SYP TechX Rwanda: Career Growth in a Digital Age',
      href: '/events#techx',
      meta: 'IEEE Region 8 · Kigali, Rwanda',
      image: {
        src: techx1,
        width: 800,
        height: 500,
        alt: 'Participants and speakers gathered beneath the IEEE Computer Society SYP TechX Rwanda banner.',
      },
    },
    {
      id: 'zipline',
      category: 'Industrial Visit · Documented Activity',
      scope: 'UR-CST SB',
      title:
        'Autonomous Logistics & Flight Operations Visit at Zipline Muhanga',
      href: '/events#zipline',
      meta: 'UR-CST SB · Muhanga, Rwanda',
      image: {
        src: industrialVisit2,
        width: 800,
        height: 607,
        alt: 'Students in IEEE shirts discussing autonomous flight operations at Zipline Muhanga.',
      },
    },
    {
      id: 'campus-forums',
      category: 'Campus Forum · Documented Activity',
      scope: 'UR-CST SB',
      title: 'Inter-University Student Leadership & Engineering Dialogue',
      href: '/events#campus-forums',
      meta: 'UR-CST SB · Campus & Joint Forums',
      image: {
        src: start4,
        width: 800,
        height: 600,
        alt: 'Student presenter addressing an engineering panel alongside the University of Rwanda IEEE Student Branch banner.',
      },
    },
  ] satisfies readonly HappeningActivitySpec[],
} as const

export const pathwaySection = {
  title: 'Bridging Academic Theory and Global Engineering Practice',
  subtitle:
    'Select an engagement pathway to see how University of Rwanda coursework connects with IEEE technical resources, societies, and practical engineering.',
  prompt: 'Find your path at IEEE UR-CST',
  items: [
    {
      id: 'students',
      label: 'Students & Aspiring Engineers',
      description:
        'Move from classroom foundations at UR-CST into hands-on technical workshops, industrial site visits, peer mentorship, and IEEE Region 8 student programming while completing your degree.',
      highlights: [
        'Open campus engineering sessions and documented industrial field visits',
        'Direct pathway to official IEEE Student Membership on ieee.org',
      ],
      ctaLabel: 'Explore student participation',
      ctaHref: '/membership',
    },
    {
      id: 'researchers',
      label: 'Student Researchers & Innovators',
      description:
        'Engage with IEEE technical literature, standards literacy, and practical prototyping across connectivity, power systems, embedded hardware, and computing disciplines.',
      highlights: [
        'Research discovery through IEEE Xplore and IEEE Standards',
        'Peer technical discussions and project planning guidance',
      ],
      ctaLabel: 'Explore projects & research focus',
      ctaHref: '/research',
    },
    {
      id: 'communities',
      label: 'Technical Communities & Chapters',
      description:
        'Collaborate with global IEEE Technical Societies and regional IEEE Rwanda ecosystem groups—clearly distinguishing global societies from documented regional collaborations and local charter status.',
      highlights: [
        'Global IEEE Computer, Communications, and Power & Energy Societies',
        'Documented IEEE Rwanda Subsection and inter-university forums',
      ],
      ctaLabel: 'View technical communities',
      ctaHref: '/communities',
    },
    {
      id: 'partners',
      label: 'Faculty & Industry Collaborators',
      description:
        'Coordinate with student leaders on technical talks, laboratory mentorship, and engineering site visits that link Rwanda’s technology sector with university talent.',
      highlights: [
        'Campus technical seminars and engineering career panels',
        'Structured industrial exposure across energy, connectivity, and digital systems',
      ],
      ctaLabel: 'Coordinate with the Student Branch',
      ctaHref: '/contact',
    },
  ] satisfies readonly AudienceTabItem[],
} as const

export interface InnovationHighlightSpec {
  readonly id: string
  readonly category: string
  readonly title: string
  readonly excerpt: string
  readonly meta: string
  readonly href: string
  readonly featured?: boolean
  readonly image: CardImageSpec
}

export const innovationsSection = {
  title: 'Latest Innovations & Technical Focus',
  subtitle:
    'Core engineering domains explored by UR-CST students through peer technical forums, regional society sessions, and field observation.',
  ctaLabel: 'Explore Student Projects',
  ctaHref: '/projects',
  items: [
    {
      id: 'computing-ai',
      category: 'Computing & AI Systems',
      title:
        'Building Practical Engineering Competence Through Peer Technical Forums',
      excerpt:
        'Connecting software architecture, data systems, and emerging computing discussions with career readiness across IEEE Computer Society symposiums.',
      meta: 'Documented Branch Activity · Kigali, Rwanda',
      href: '/projects',
      featured: true,
      image: {
        src: techx4,
        width: 800,
        height: 640,
        alt: 'Student speaker presenting at a microphone with an IEEE desk flag in the foreground.',
      },
    },
    {
      id: 'communications-iot',
      category: 'Communications & IoT',
      title:
        'Connecting Students With Regional Communications Society Sessions',
      excerpt:
        'Exploring networked systems, wireless infrastructure, and connected sensor design alongside regional IEEE ComSoc practitioners.',
      meta: 'IEEE Rwanda Ecosystem Collaboration',
      href: '/research',
      image: {
        src: start1,
        width: 799,
        height: 534,
        alt: 'Student speaker presenting in front of an IEEE Communications Society Rwanda banner.',
      },
    },
    {
      id: 'embedded-aerial',
      category: 'Embedded & Aerial Systems',
      title: 'Observing Production Hardware and Safety Operations in the Field',
      excerpt:
        'Examining real-world flight operations, maintenance workflows, and safety-critical engineering during industrial visits.',
      meta: 'Industrial Engineering Exposure · Muhanga',
      href: '/events#zipline',
      image: {
        src: industrialVisit3,
        width: 800,
        height: 534,
        alt: 'Three student branch participants inside an engineering bay during the Zipline Muhanga visit.',
      },
    },
  ] satisfies readonly InnovationHighlightSpec[],
} as const

export interface TechnicalCommunitySpec {
  readonly id: string
  readonly tier: CommunityAffiliationTier
  readonly tierLabel: string
  readonly name: string
  readonly summary: string
  readonly href: string
  readonly ctaLabel: string
  readonly external: boolean
}

export const communitiesSection = {
  title: 'Technical Communities & IEEE Ecosystem',
  subtitle:
    'Access global IEEE Technical Societies and regional Rwanda engineering forums, classified transparently by institutional affiliation tier.',
  ctaLabel: 'Explore Technical Communities',
  ctaHref: '/communities',
  globalSocieties: [
    {
      id: 'computer-society',
      tier: 'global-ieee-society',
      tierLabel: 'Global IEEE Community',
      name: 'IEEE Computer Society',
      summary:
        'Global society advancing computer science, software engineering, digital systems, and student computing leadership.',
      href: 'https://www.computer.org/',
      ctaLabel: 'Explore Society',
      external: true,
    },
    {
      id: 'comsoc',
      tier: 'global-ieee-society',
      tierLabel: 'Global IEEE Community',
      name: 'IEEE Communications Society',
      summary:
        'International community focused on telecommunications, networking protocols, wireless connectivity, and IoT standards.',
      href: 'https://www.comsoc.org/',
      ctaLabel: 'Explore ComSoc',
      external: true,
    },
    {
      id: 'pes',
      tier: 'global-ieee-society',
      tierLabel: 'Global IEEE Community',
      name: 'IEEE Power & Energy Society',
      summary:
        'Global forum for electric power infrastructure, renewable grid integration, and energy systems engineering.',
      href: 'https://www.ieee-pes.org/',
      ctaLabel: 'Explore PES',
      external: true,
    },
    {
      id: 'sight',
      tier: 'global-ieee-society',
      tierLabel: 'Global IEEE Program',
      name: 'IEEE SIGHT Humanitarian Technology',
      summary:
        'Global network supporting multidisciplinary groups applying technology responsibly with local communities.',
      href: 'https://sight.ieee.org/',
      ctaLabel: 'Explore SIGHT',
      external: true,
    },
  ] satisfies readonly TechnicalCommunitySpec[],
  regionalCollaborations: [
    'IEEE Rwanda Subsection technical and professional gatherings',
    'IEEE Computer Society SYP TechX Rwanda symposium participation',
    'IEEE Communications Society Rwanda technical sessions',
    'Joint inter-university student forums with CMU-Africa IEEE Student Branch',
  ] as const,
  governanceNotice: {
    kicker: 'Local Charter Verification Policy',
    heading: 'Transparent Student Branch Chapter & Affinity Group Status',
    body: 'Dedicated UR-CST Student Branch Chapters and Affinity Groups are listed separately only once formal IEEE charter documentation is confirmed. Students can join global IEEE Societies immediately and take part in documented regional activities.',
    ctaLabel: 'Review community tiers',
    ctaHref: '/communities',
  },
} as const

export interface OpportunityProgramSpec {
  readonly name: string
  readonly category: string
  readonly summary: string
  readonly href: string
}

export const membershipOpportunitiesSection = {
  title: 'Together, We Make Progress Possible',
  subtitle:
    'Local UR-CST Student Branch activities welcome interested campus students, while official IEEE Student Membership enrollment, dues, and global member benefits are completed directly on ieee.org.',
  branchParticipation: {
    kicker: 'Campus Participation · UR-CST',
    heading: 'Engage With the Student Branch on Campus',
    description:
      'Participate in campus engineering talks, documented field visits, peer technical study sessions, and collaborative student forums at the College of Science and Technology.',
    points: [
      'Open peer learning across computing, connectivity, power, and embedded systems',
      'Preparation for regional IEEE Region 8 symposiums and inter-university forums',
      'Pathway into executive committee service and technical event coordination',
    ],
    ctaLabel: 'Learn how membership works',
    ctaHref: '/membership',
  },
  globalMembership: {
    kicker: 'Global IEEE Student Membership',
    heading: 'Unlock Official IEEE Resources & Career Pathways',
    description:
      'Official IEEE Student Membership connects university students to international technical societies, digital libraries, competitions, and humanitarian engineering programs.',
    ctaLabel: 'Explore student opportunities',
    ctaHref: '/opportunities',
  },
  opportunities: [
    {
      name: 'IEEEXtreme Programming Competition',
      category: 'Global Competition',
      summary:
        'Annual 24-hour global challenge where IEEE student teams solve algorithmic and software engineering problems.',
      href: 'https://ieeextreme.org/',
    },
    {
      name: 'IEEE Student Programs & Awards',
      category: 'Scholarships & Recognition',
      summary:
        'Official IEEE student awards, paper contests, travel grants, and branch development programs.',
      href: 'https://students.ieee.org/',
    },
    {
      name: 'IEEE Women in Engineering (WIE)',
      category: 'Global Affinity Network',
      summary:
        'International network dedicated to promoting women engineers, scientists, and inclusive technical leadership.',
      href: 'https://wie.ieee.org/',
    },
  ] satisfies readonly OpportunityProgramSpec[],
  pillActions: [
    {
      label: 'Join IEEE on IEEE.org',
      href: WORKING_BRANCH_IDENTITY.canonicalJoinUrl,
      external: true,
    },
    {
      label: 'Explore Member Benefits',
      href: WORKING_BRANCH_IDENTITY.canonicalBenefitsUrl,
      external: true,
    },
    {
      label: 'IEEE Digital Resources',
      href: '/resources',
      external: false,
    },
  ] as const,
} as const

export interface ExecutiveRoleSpec {
  readonly role: string
  readonly name?: string
  readonly responsibility: string
  readonly historicalPortrait?: CardImageSpec & { readonly authorization: 'owner-authorized-historical' }
}

const executiveRoles: readonly ExecutiveRoleSpec[] = [
  {
    role: 'Chairman',
    responsibility: 'Executive coordination & institutional representation',
    historicalPortrait: {
      src: chairmanPortrait,
      width: 328,
      height: 349,
      focalPoint: 'center 20%',
      alt: 'Historical branch portrait originally assigned to the Chairman role',
      authorization: 'owner-authorized-historical',
    },
  },
  {
    role: 'Vice Chairman',
    responsibility: 'Program continuity & inter-society collaboration',
  },
  {
    role: 'Secretary',
    responsibility: 'Branch records, notices & governance documentation',
  },
  {
    role: 'Treasurer',
    responsibility: 'Financial stewardship & activity resource planning',
  },
  {
    role: 'Webmaster',
    responsibility: 'Digital platform architecture & technical publishing',
    historicalPortrait: {
      src: webmasterPortrait,
      width: 389,
      height: 554,
      focalPoint: 'center 18%',
      alt: 'Historical branch portrait originally assigned to the Webmaster role',
      authorization: 'owner-authorized-historical',
    },
  },
  {
    role: 'Media Lead',
    responsibility: 'Event photography, visual archive & campus outreach',
    historicalPortrait: {
      src: mediaLeadPortrait,
      width: 553,
      height: 762,
      focalPoint: 'center 10%',
      alt: 'Historical branch portrait originally assigned to the Media Lead role',
      authorization: 'owner-authorized-historical',
    },
  },
]

export const leadershipSection = {
  title: 'Student Branch Executive Leadership',
  subtitle:
    'Student officers coordinate technical programming, campus outreach, documentation, and institutional governance. Original portraits are shown in their historical branch roles. Current-term identities and publication consent remain pending confirmation; unverified photographs retain neutral placeholders.',
  ctaLabel: 'View Leadership Structure',
  ctaHref: '/leadership',
  roles: executiveRoles,
} as const

export const developerRecognitionSection = {
  kicker: 'Digital Platform Architecture & Engineering',
  title: 'Website Design & Development',
} as const

export interface GalleryHighlightSpec {
  readonly id: string
  readonly group: string
  readonly caption: string
  readonly image: CardImageSpec
}

export const gallerySection = {
  title: 'Community Gallery',
  subtitle:
    'Authentic Student Branch photography from regional technical symposiums, engineering field operations, and inter-university campus forums.',
  ctaLabel: 'Browse Full 12-Photo Archive',
  ctaHref: '/gallery',
  items: [
    {
      id: 'gallery-techx-group',
      group: 'TechX Rwanda Symposium',
      caption:
        'Joint student and Young Professionals gathering displaying IEEE UR Student Branch, CMU-Africa IEEE SB, and IEEE Rwanda banners.',
      image: {
        src: techx2,
        width: 800,
        height: 640,
        alt: 'Group photograph at IEEE Computer Society SYP TechX Rwanda showing IEEE UR Student Branch and partner IEEE organization logos.',
      },
    },
    {
      id: 'gallery-techx-session',
      group: 'TechX Rwanda Symposium',
      caption:
        'Technical career growth discussion and peer exchange among student engineers in Kigali.',
      image: {
        src: techx3,
        width: 800,
        height: 640,
        alt: 'Attendees seated during an IEEE Computer Society SYP TechX Rwanda session.',
      },
    },
    {
      id: 'gallery-joint-forum',
      group: 'Inter-University Forums',
      caption:
        'Collaborative student technical session alongside IEEE Technical Societies banners.',
      image: {
        src: start2,
        width: 800,
        height: 600,
        alt: 'Participants gathered during a joint student engineering session with IEEE society banners visible.',
      },
    },
    {
      id: 'gallery-campus-banner',
      group: 'Campus Engineering Sessions',
      caption:
        'Campus discussion hosted beside the University of Rwanda IEEE Student Branch roll-up banner.',
      image: {
        src: start5,
        width: 800,
        height: 450,
        alt: 'Student participants in a campus seminar room beside the University of Rwanda IEEE Student Branch banner.',
      },
    },
  ] satisfies readonly GalleryHighlightSpec[],
} as const

export const institutionalCtaSection = {
  heading: 'Collaborate With IEEE UR-CST Student Branch',
  description:
    'Connect with student leaders, propose a technical workshop, or inquire about campus engineering activities at the University of Rwanda — College of Science and Technology.',
  primaryCta: {
    label: 'Get in Touch',
    href: '/contact',
  },
  secondaryCta: {
    label: 'About IEEE UR-CST',
    href: '/about',
  },
} as const

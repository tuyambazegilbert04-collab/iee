import { WORKING_BRANCH_IDENTITY } from '../types/governance'

export const ieeeLinks = [
  { label: 'IEEE.org', href: 'https://www.ieee.org/' },
  { label: 'IEEE Xplore', href: 'https://ieeexplore.ieee.org/' },
  { label: 'IEEE Standards', href: 'https://standards.ieee.org/' },
  { label: 'IEEE Spectrum', href: 'https://spectrum.ieee.org/' },
  { label: 'IEEE Students', href: 'https://students.ieee.org/' },
  { label: 'IEEE Region 8', href: 'https://ieeer8.org/' },
] as const

export const joinUrl = WORKING_BRANCH_IDENTITY.canonicalJoinUrl

export const navigation = [
  {
    label: 'About IEEE Univ-Rwanda',
    id: 'about',
    pages: [
      {
        path: '/about',
        title: 'About us',
        summary:
          'The Student Branch’s purpose, mission and vision at the University of Rwanda.',
      },
      {
        path: '/leadership',
        title: 'Leadership',
        summary: 'Executive committee roles and student leadership.',
      },
      {
        path: '/communities',
        title: 'Technical communities',
        summary: 'Global IEEE societies and technical communities.',
      },
    ],
  },
  {
    label: 'Activities',
    id: 'activities',
    pages: [
      {
        path: '/events',
        title: 'Events',
        summary:
          'Upcoming events and documented past activities, including TechX Rwanda and the Zipline Muhanga visit.',
      },
      {
        path: '/news',
        title: 'News and updates',
        summary: 'Photo reports from branch activities and IEEE meetings.',
      },
      {
        path: '/gallery',
        title: 'Gallery',
        summary:
          'Branch photography from TechX Rwanda, industrial visits and campus forums.',
      },
    ],
  },
  {
    label: 'Innovation',
    id: 'innovation',
    pages: [
      {
        path: '/projects',
        title: 'Student projects',
        summary:
          'IEEE resources for student engineering and humanitarian technology projects.',
      },
      {
        path: '/research',
        title: 'Research',
        summary: 'Find engineering publications and technical standards.',
      },
      {
        path: '/opportunities',
        title: 'Opportunities',
        summary:
          'IEEE student competitions and professional development resources.',
      },
    ],
  },
  {
    label: 'Get involved',
    id: 'involved',
    pages: [
      {
        path: '/membership',
        title: 'Membership',
        summary:
          'Explore IEEE student membership and connect with branch activities.',
      },
      {
        path: '/resources',
        title: 'Resources',
        summary:
          'Official IEEE publications, technical standards and student resources.',
      },
      {
        path: '/contact',
        title: 'Contact us',
        summary: 'Branch campus information and official IEEE support.',
      },
    ],
  },
] as const

export const pages = navigation.flatMap(
  (group) => [...group.pages] as readonly PublicPage[],
)
export type PublicPage = (typeof navigation)[number]['pages'][number]

const legacyRoutes = new Map([
  ['#home', '/'],
  ['#about', '/about'],
  ['#team', '/leadership'],
  ['#events', '/events'],
  ['#updates', '/news'],
  ['#contact', '/contact'],
])

export function resolveLegacyLocation(
  pathname: string,
  hash: string,
  search: string,
) {
  const path = pathname === '/' ? legacyRoutes.get(hash) : undefined
  return path ? path + search : undefined
}

const activities = [
  {
    id: 'techx',
    title: 'TechX Rwanda',
    summary:
      'IEEE Computer Society SYP symposium on career growth in a digital age.',
  },
  {
    id: 'zipline',
    title: 'Zipline Muhanga industrial visit',
    summary:
      'Student visit to Zipline flight operations and maintenance facilities.',
  },
  {
    id: 'campus-forums',
    title: 'Campus and joint student forums',
    summary:
      'Campus technical presentations and discussions with other IEEE student communities.',
  },
] as const

export { activities }

export function resourcePath(href: string) {
  return `/resources#${new URL(href).hostname}`
}

const index = [
  {
    path: '/',
    title: WORKING_BRANCH_IDENTITY.shortName,
    summary:
      'Advancing Technology. Empowering Students at the University of Rwanda College of Science and Technology Student Branch.',
  },
  ...pages,
  { path: '/privacy', title: 'Website privacy', summary: 'Search, contact and external-service information.' },
  { path: '/terms', title: 'Website information and terms', summary: 'Information scope and official IEEE terms.' },
  ...activities.flatMap((activity) => [
    { ...activity, path: `/events#${activity.id}` },
    {
      ...activity,
      title: activity.title + ' photo report',
      path: `/news#${activity.id}`,
    },
  ]),
  {
    path: '/communities',
    title: 'IEEE Computer Society, ComSoc, PES and SIGHT',
    summary:
      'Global IEEE Technical Societies and documented IEEE Rwanda ecosystem collaborations.',
  },
  {
    path: '/opportunities',
    title: 'IEEEXtreme, IEEE Women in Engineering and Student Awards',
    summary:
      'Global IEEE student programming competitions, humanitarian initiatives and professional opportunities.',
  },
  ...ieeeLinks.map((link) => ({
    path: resourcePath(link.href),
    title: link.label,
    summary: 'Official IEEE resource',
  })),
]

export function searchContent(query: string) {
  const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  if (!terms.length) return []
  return index.filter((entry) => {
    const text = `${entry.title} ${entry.summary}`.toLowerCase()
    return terms.every((term) => text.includes(term))
  })
}

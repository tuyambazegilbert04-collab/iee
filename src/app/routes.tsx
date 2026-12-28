import { WebsiteNoticePage } from './pages/ParticipationPages'
import { ErrorState, TextLink } from '../components/ui'
import type { RouteObject } from 'react-router'
import { AppLayout } from './AppLayout'
import { PublicPageContent, SearchPage } from './PublicPages'
import { pages } from './content'
import { Home, Page, PageMeta } from './RoutePages'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'

const home = {
  title: identity.shortName,
  summary:
    'Explore student engineering activities and resources at the University of Rwanda.',
}
const search = {
  title: 'Search',
  summary: 'Search branch pages, activities and IEEE resources.',
}
const notFound = {
  title: 'Page not found',
  summary: 'This address does not match a page on the Student Branch site.',
}
const error = {
  title: 'Page unavailable',
  summary: 'This page could not be displayed.',
}

const routeError = (
  <Page info={error}>
    <ErrorState message="Try the homepage or choose another section from the navigation." secondaryAction={<TextLink href="/">Return to the homepage</TextLink>} />
  </Page>
)

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: (
      <main className="ds-root">
        <PageMeta {...error} />
        <h1>{error.title}</h1>
        <p>
          <a href="/">Return to the homepage</a>
        </p>
      </main>
    ),
    children: [
      {
        errorElement: routeError,
        children: [
          { index: true, element: <Home info={home} /> },
          ...pages.map((page) => ({
            path: page.path,
            element: (
              <Page info={page}>
                <PublicPageContent path={page.path} />
              </Page>
            ),
          })),
          { path: '/privacy', element: <Page info={{title:'Website privacy',summary:'Search, contact and external-service information.'}}><WebsiteNoticePage privacy /></Page> },
          { path: '/terms', element: <Page info={{title:'Website information',summary:'Information scope and official IEEE terms.'}}><WebsiteNoticePage /></Page> },
          {
            path: '/search',
            element: (
              <Page info={search}>
                <SearchPage />
              </Page>
            ),
          },
          {
            path: '*',
            element: (
              <Page info={notFound}>
                <p>This address does not match a public page. Search the site or return to the homepage.</p>
                <TextLink href="/">Return to the homepage</TextLink>
                <SearchPage />
              </Page>
            ),
          },
        ],
      },
    ],
  },
]

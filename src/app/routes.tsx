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
    <p>
      <a href="/">Return to the homepage</a>
    </p>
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
                <SearchPage />
              </Page>
            ),
          },
        ],
      },
    ],
  },
]

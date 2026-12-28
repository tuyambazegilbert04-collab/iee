import { WebsiteNoticePage } from './pages/ParticipationPages'
import { lazy, Suspense } from 'react'
import { ErrorState, LoadingState, TextLink } from '../components/ui'
import type { RouteObject } from 'react-router'
import { AppLayout } from './AppLayout'
import { PublicPageContent, SearchPage } from './PublicPages'
import { pages } from './content'
import { Home, Page, PageMeta } from './RoutePages'
import { WORKING_BRANCH_IDENTITY as identity } from '../types/governance'

// Published database records join the pages only when a build opts in; otherwise none of this code is included.
const live = import.meta.env.VITE_PUBLIC_CONTENT_ENABLED === 'true'
  ? {
      Content: lazy(() => import('./PublishedContent').then(module => ({ default: module.PublishedContent }))),
      Detail: lazy(() => import('./PublishedContent').then(module => ({ default: module.PublishedDetail }))),
    }
  : null
const loading = <LoadingState label="Loading published content" />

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
                {live && <Suspense fallback={null}><live.Content path={page.path} /></Suspense>}
                <PublicPageContent path={page.path} />
              </Page>
            ),
          })),
          ...(live ? (['news', 'projects', 'research', 'events'] as const).map((kind) => ({
            path: `/${kind}/:slug`,
            element: <Suspense fallback={loading}><live.Detail key={kind} kind={kind} /></Suspense>,
          })) : []),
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

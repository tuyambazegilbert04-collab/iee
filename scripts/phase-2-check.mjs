import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, matchRoutes, RouterProvider } from 'react-router'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
})
try {
  const { routes } = await server.ssrLoadModule('/src/app/routes.tsx')
  const { navigation, pages, resolveLegacyLocation, searchContent } =
    await server.ssrLoadModule('/src/app/content.ts')
  assert.equal(navigation.length, 4)
  assert.equal(new Set(pages.map((page) => page.path)).size, 12)
  for (const [hash, path] of Object.entries({
    home: '/',
    about: '/about',
    team: '/leadership',
    events: '/events',
    updates: '/news',
    contact: '/contact',
  })) {
    assert.equal(
      resolveLegacyLocation('/', '#' + hash, '?source=old'),
      path + '?source=old',
    )
  }
  assert.equal(resolveLegacyLocation('/events', '#news', ''), undefined)
  assert.equal(resolveLegacyLocation('/', '#main-content', ''), undefined)
  console.log('PASS legacy migration and route catalog')

  for (const page of [
    '/',
    ...pages.map((page) => page.path),
    '/search',
    '/missing-page',
  ]) {
    const router = createMemoryRouter(routes, { initialEntries: [page] })
    try {
      const html = renderToStaticMarkup(
        createElement(RouterProvider, { router }),
      )
      assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, page)
      assert.match(html, /<main id="main-content"/, page)
      assert.match(html, /href="#main-content"/, page)
      const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ''
      assert.match(footer, /Designed &amp; developed by/, page)
      assert.match(
        footer,
        /href="https:\/\/tuyambaze-gilbert\.vercel\.app\/" target="_blank" rel="noopener noreferrer"[^>]*><span>Gilbert Tuyambaze<\/span>/,
        page,
      )
      assert.doesNotMatch(
        html,
        /logo\.PNG|treasurer[^"'<>]*\.jpeg|secretary[^"'<>]*\.jpeg/i,
        page,
      )
      if (page === '/missing-page') assert.match(html, /Page not found/)
    } finally {
      router.dispose()
    }
  }
  console.log('PASS rendered shell and direct page routes')

  assert.equal(searchContent('   ').length, 0)
  assert.equal(searchContent('not-a-real-topic').length, 0)
  assert.ok(
    searchContent('TECHX').some((entry) => entry.path === '/events#techx'),
  )
  assert.ok(
    searchContent('zipline muhanga').some(
      (entry) => entry.path === '/news#zipline',
    ),
  )
  assert.ok(
    searchContent('student project').some(
      (entry) => entry.path === '/projects',
    ),
  )
  assert.ok(
    searchContent('ieee standards').some((entry) =>
      entry.path.startsWith('/resources#'),
    ),
  )
  for (const entry of searchContent('IEEE')) {
    assert.notEqual(
      matchRoutes(routes, entry.path)?.at(-1)?.route.path,
      '*',
      entry.path,
    )
  }
  console.log('PASS search normalization, results, and destinations')

  const router = createMemoryRouter(routes, { initialEntries: ['/events'] })
  try {
    await router.navigate('/news')
    await router.navigate(-1)
    assert.equal(router.state.location.pathname, '/events')
    await router.navigate(1)
    assert.equal(router.state.location.pathname, '/news')
  } finally {
    router.dispose()
  }
  console.log('PASS router history')
} finally {
  await server.close()
}

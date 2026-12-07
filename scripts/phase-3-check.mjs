import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, matchRoutes, RouterProvider } from 'react-router'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
})

try {
  const { routes } = await server.ssrLoadModule('/src/app/routes.tsx')
  const homepageData = await server.ssrLoadModule('/src/app/homepageData.ts')

  const router = createMemoryRouter(routes, { initialEntries: ['/'] })
  let html = ''
  try {
    html = renderToStaticMarkup(createElement(RouterProvider, { router }))
  } finally {
    router.dispose()
  }

  // 1. Single H1 and all 10 approved sections in natural DOM sequence
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, 'Expected exactly 1 H1')
  assert.match(
    html,
    /<h1[^>]*>Advancing Technology\. Empowering Students\.<\/h1>/,
  )

  const orderedLandmarks = [
    'class="ds-section ds-section--spacing-none ds-section--backdrop-muted home-hero"',
    'id="happening"',
    'id="about-pathways"',
    'id="innovations"',
    'id="communities"',
    'id="membership"',
    'id="leadership"',
    'id="gallery"',
    'id="cta"',
    '<footer class="branch-footer"',
  ]

  let cursor = -1
  for (const marker of orderedLandmarks) {
    const pos = html.indexOf(marker)
    assert.ok(pos > cursor, `Expected marker in DOM order: ${marker}`)
    cursor = pos
  }
  console.log('PASS 10 homepage sections render in natural DOM order')

  // 2. Content Governance & Quarantine enforcement (IR-02, IR-03, IR-12)
  assert.doesNotMatch(
    html,
    /logo\.PNG|secretary\.jpeg|treasurer.*jpeg|vice(?:%20| )chairman\.png|chairman\.png|webmaster\.jpeg|media(?:%20| )lead\.jpeg/i,
    'Quarantined or unconsented portraits/seal must not render on homepage',
  )
  assert.doesNotMatch(
    html,
    /Registration open|Save the date|Build your first IoT prototype|ShowMGAMarkeatbilityOptIn|event-template/i,
    'Stale 2026 event fixtures, authoring templates, and legacy join query strings must not render',
  )
  assert.match(
    html,
    /href="https:\/\/www\.ieee\.org\/membership\/join" target="_blank" rel="noopener noreferrer"/,
  )
  for (const society of homepageData.communitiesSection.globalSocieties) {
    assert.equal(society.tier, 'global-ieee-society')
  }
  assert.equal(homepageData.leadershipSection.roles.length, 6)
  assert.equal(
    (html.match(/Official Portrait Pending/g) ?? []).length,
    6,
    'All 6 Executive Committee roles must use dignified neutral placeholders until consent is confirmed',
  )
  console.log('PASS content governance, portrait quarantine, and community tiers')

  // 3. WAI-ARIA AudienceTabs, explicit image dimensions, and valid internal destinations
  const tabs = [
    ...html.matchAll(
      /role="tab" id="([^"]+)" aria-selected="(true|false)" aria-controls="([^"]+)"/g,
    ),
  ]
  assert.equal(tabs.length, 4, 'Expected 4 audience pathway tabs')
  assert.equal(tabs.filter((t) => t[2] === 'true').length, 1)

  const imgTags = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0])
  assert.ok(imgTags.length >= 11, `Expected >= 11 authentic branch photos, got ${imgTags.length}`)
  for (const tag of imgTags) {
    assert.match(tag, /\bwidth="\d+"/, `Missing width on ${tag}`)
    assert.match(tag, /\bheight="\d+"/, `Missing height on ${tag}`)
    assert.match(tag, /\balt="[^"]+"/, `Missing descriptive alt text on ${tag}`)
  }

  const internalHrefs = [
    ...new Set(
      [...html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)].map(
        (match) => match[1],
      ),
    ),
  ]
  assert.ok(internalHrefs.length >= 14)
  for (const href of internalHrefs) {
    const matched = matchRoutes(routes, href.split('#')[0])
    assert.ok(matched && matched.at(-1)?.route.path !== '*', `Broken internal link: ${href}`)
  }

  // 4. Developer attribution in shared footer & immutable specimen v1.0 check
  const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ''
  assert.match(footer, /Designed &amp; developed by/)
  assert.match(
    footer,
    /href="https:\/\/tuyambaze-gilbert\.vercel\.app\/" target="_blank" rel="noopener noreferrer"[^>]*><span>Gilbert Tuyambaze<\/span>/,
  )

  const specimenDiff = execFileSync(
    'git',
    ['diff', 'visual-specimen-v1.0', '--', 'specimen/index.html', 'specimen/specimen.css'],
    { encoding: 'utf8' },
  )
  assert.equal(specimenDiff, '', 'specimen/ baseline must remain unmodified')
  console.log('PASS ARIA tabs, image dimensions, internal routes, attribution, and specimen lock')
} finally {
  await server.close()
}

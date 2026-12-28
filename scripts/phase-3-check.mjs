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

  function renderRoute(initialEntry) {
    const router = createMemoryRouter(routes, {
      initialEntries: [initialEntry],
    })
    try {
      return renderToStaticMarkup(createElement(RouterProvider, { router }))
    } finally {
      router.dispose()
    }
  }

  const html = renderRoute('/')

  // 1. Single H1 and all homepage sections (including distinct developer recognition) in natural DOM sequence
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
    'id="developer-recognition"',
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
  console.log(
    'PASS homepage sections (including distinct Website Design & Development section after Leadership) render in natural DOM order',
  )

  // 2. Content Governance, Restored Leadership Portraits (P3-V01), and Quarantine Enforcement
  assert.doesNotMatch(
    html,
    /logo\.PNG|secretary\.jpeg|treasurer[^"'<>]*\.jpeg|vice(?:%20| )chairman\.png/i,
    'Quarantined robot/watermarked portraits, unverified vice-chairman portrait, and unverified seal must not render',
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

  // Verify restored historical student officer portraits (Chairman, Webmaster, Media Lead) + 3 neutral placeholders
  assert.equal(homepageData.leadershipSection.roles.length, 6)
  assert.deepEqual(
    homepageData.leadershipSection.roles.filter((role) => role.historicalPortrait).map((role) => role.role),
    ['Chairman', 'Webmaster', 'Media Lead'],
  )
  for (const role of homepageData.leadershipSection.roles) {
    assert.equal(role.name, undefined, 'Unverified officer names must remain absent')
    if (role.historicalPortrait) assert.equal(role.historicalPortrait.authorization, 'owner-authorized-historical')
  }
  const leadershipHtml =
    html.match(/<section[^>]*id="leadership"[\s\S]*?<\/section>/)?.[0] ?? ''
  assert.match(leadershipHtml, /chairman\.png/i)
  assert.match(leadershipHtml, /webmaster\.jpeg/i)
  assert.match(leadershipHtml, /media(?:%20| )lead\.jpeg/i)
  assert.equal(
    (leadershipHtml.match(/<img\b/g) ?? []).length,
    3,
    'Expected 3 restored historical student officer portraits in Leadership',
  )
  assert.equal(
    (leadershipHtml.match(/Official Portrait Pending/g) ?? []).length,
    3,
    'Expected 3 dignified neutral placeholders for Vice Chairman, Secretary, and Treasurer',
  )
  assert.doesNotMatch(
    leadershipHtml,
    /Gilbert Tuyambaze/i,
    'Developer profile must remain distinct from the Executive Committee',
  )

  // Verify rendered 4-tier community governance wording (P3-E02)
  for (const society of homepageData.communitiesSection.globalSocieties) {
    assert.equal(society.tier, 'global-ieee-society')
  }
  const communitiesHtml =
    html.match(/<section[^>]*id="communities"[\s\S]*?<\/section>/)?.[0] ?? ''
  for (const expectedLabel of [
    'Global IEEE Community',
    'Global IEEE Program',
    'Regional Ecosystem Collaborations',
    'Local Charter Verification Policy',
    'Transparent Student Branch Chapter &amp; Affinity Group Status',
  ]) {
    assert.ok(
      communitiesHtml.includes(expectedLabel),
      `Missing rendered governance label: ${expectedLabel}`,
    )
  }
  console.log(
    'PASS content governance, restored historical officer portraits, quarantine rules, and rendered community tier labels',
  )

  // 3. Reusable DeveloperProfileCard single-anchor contract (P3-V02) & preserved footer attribution
  const devSectionHtml =
    html.match(
      /<section[^>]*id="developer-recognition"[\s\S]*?<\/section>/,
    )?.[0] ?? ''
  assert.match(devSectionHtml, /Website Design &amp; Development/)
  const devCardHtml =
    devSectionHtml.match(/<article[^>]*developer-card[\s\S]*?<\/article>/)?.[0] ??
    ''
  assert.equal(
    (devCardHtml.match(/<a\b/g) ?? []).length,
    1,
    'DeveloperProfileCard must use a single semantic anchor with zero nested links',
  )
  assert.equal(
    (devCardHtml.match(/<button\b/g) ?? []).length,
    0,
    'DeveloperProfileCard must not nest buttons inside the card anchor',
  )
  assert.match(
    devCardHtml,
    /href="https:\/\/tuyambaze-gilbert\.vercel\.app\/" target="_blank" rel="noopener noreferrer"/,
  )
  for (const text of [
    'Gilbert Tuyambaze',
    'Lead Developer &amp; Web Architect',
    'Applied Physics student and software developer',
    'redesign, software architecture and technical delivery',
    'Explore Portfolio',
    '(opens in a new tab)',
  ]) {
    assert.ok(devCardHtml.includes(text), `Developer card missing: ${text}`)
  }

  assert.match(devCardHtml, /gilbert-tuyambaze-light/)
  assert.match(devCardHtml, /alt="Gilbert Tuyambaze, Lead Developer &amp; Web Architect"/)
  const { DeveloperProfileCard } = await server.ssrLoadModule('/src/app/DeveloperProfileCard.tsx')
  const { developer } = await server.ssrLoadModule('/src/app/developer.ts')
  const fallbackCard = renderToStaticMarkup(createElement(DeveloperProfileCard, { profile: { ...developer, portrait: undefined } }))
  assert.match(fallbackCard, /developer-card__monogram/)
  assert.match(fallbackCard, /GT/)
  assert.doesNotMatch(fallbackCard, /<img\b/)

  const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? ''
  assert.match(footer, /Designed &amp; developed by/)
  assert.match(
    footer,
    /href="https:\/\/tuyambaze-gilbert\.vercel\.app\/" target="_blank" rel="noopener noreferrer"[^>]*><span>Gilbert Tuyambaze<\/span>/,
  )
  console.log(
    'PASS single-anchor DeveloperProfileCard and preserved global footer attribution',
  )

  // 4. Reciprocal WAI-ARIA AudienceTabs, explicit image dimensions, and route + fragment target resolution (P3-E02)
  const tabs = [
    ...html.matchAll(
      /role="tab" id="([^"]+)" aria-selected="(true|false)" aria-controls="([^"]+)"/g,
    ),
  ]
  assert.equal(tabs.length, 4, 'Expected 4 audience pathway tabs')
  assert.equal(tabs.filter((t) => t[2] === 'true').length, 1)
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 4)
  for (const [, tabId, selected, panelId] of tabs) {
    assert.ok(
      html.includes(
        `role="tabpanel" id="${panelId}" aria-labelledby="${tabId}"${
          selected === 'false' ? ' hidden=""' : ''
        } tabindex="0"`,
      ),
      `Missing reciprocal tabpanel for ${tabId} -> ${panelId}`,
    )
  }

  const imgTags = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0])
  assert.equal(
    imgTags.length,
    15,
    `Expected 15 homepage images (11 branch photos + 3 historical officer portraits + developer portrait), got ${imgTags.length}`,
  )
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
  const renderedTargetCache = new Map([['/', html]])
  for (const href of internalHrefs) {
    const [pathname, fragment] = href.split('#')
    const matched = matchRoutes(routes, pathname)
    assert.ok(
      matched && matched.at(-1)?.route.path !== '*',
      `Broken internal link: ${href}`,
    )
    if (fragment) {
      if (!renderedTargetCache.has(pathname)) {
        renderedTargetCache.set(pathname, renderRoute(pathname))
      }
      const targetHtml = renderedTargetCache.get(pathname) ?? ''
      assert.ok(
        targetHtml.includes(`id="${fragment}"`),
        `Missing fragment target #${fragment} on ${pathname}`,
      )
    }
  }

  const specimenDiff = execFileSync(
    'git',
    [
      'diff',
      'visual-specimen-v1.0',
      '--',
      'specimen/index.html',
      'specimen/specimen.css',
    ],
    { encoding: 'utf8' },
  )
  assert.equal(specimenDiff, '', 'specimen/ baseline must remain unmodified')
  console.log(
    'PASS reciprocal ARIA tabpanels, 15 image dimensions, internal route + fragment targets, and specimen lock',
  )
} finally {
  await server.close()
}

import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
const image = { src: '/portrait.jpg', alt: 'Portrait', width: 320, height: 400, srcSet: '/portrait.jpg 320w', sizes: '320px' }
try {
  const ui = await server.ssrLoadModule('/src/components/ui/index.ts')
  const { default: Reference } = await server.ssrLoadModule('/src/dev/DesignSystemReference.tsx')
  const checks = {
    'reference renders all fixtures': () => {
      const html = render(h(Reference))
      assert.equal(Object.keys(ui).length, 19)
      for (const id of ['surface-regression', 'compact-regression', 'none-regression']) {
        assert.ok(html.includes(`id="${id}"`))
      }
      assert.match(html, /href="#ds-ref-main"/)
      assert.match(html, /id="ds-ref-main" tabindex="-1"/)
    },
    'section separates clipped decoration, divider and content': () => {
      const html = render(h(ui.Section, { surface: 'navy', spacing: 'none', chamfer: true, topDivider: 'overlap' },
        h(ui.ContentPanel, { variant: 'muted' }, h('h2', null, 'Nested heading'))))
      assert.match(html, /data-surface="navy".*ds-section--spacing-none.*ds-section__bg--chamfer.*ds-section__overlap-slot.*ds-section__content.*data-surface="muted".*<h2>/)
    },
    'link buttons have native navigation and disabled semantics': () => {
      assert.match(render(h(ui.Button, null, 'Action')), /<button type="button"/)
      const disabled = render(h(ui.Button, { href: '/disabled', disabled: true }, 'Disabled'))
      assert.doesNotMatch(disabled, /href=/)
      assert.match(disabled, /aria-disabled="true"/)
      for (const Component of [ui.Button, ui.TextLink]) {
        assert.match(render(h(Component, { href: '/new', target: '_blank' }, 'New')), /rel="noopener noreferrer".*opens in a new tab/)
      }
    },
    'tab and panel IDs are reciprocal and only one pair is active': () => {
      const items = ['a a', 'b'].map(id => ({ id, label: id, description: id, ctaHref: '/', ctaLabel: 'Read' }))
      const html = render(h(ui.AudienceTabs, { items, defaultActiveId: 'b' }))
      const tabs = [...html.matchAll(/role="tab" id="([^"]+)" aria-selected="(true|false)" aria-controls="([^"]+)"/g)]
      assert.equal(tabs.length, 2)
      assert.equal(tabs.filter(tab => tab[2] === 'true').length, 1)
      for (const [, tab, selected, panel] of tabs) {
        assert.ok(html.includes(`role="tabpanel" id="${panel}" aria-labelledby="${tab}"${selected === 'false' ? ' hidden=""' : ''}`))
      }
    },
    'responsive image and portrait contracts survive rendering': () => {
      for (const Component of [ui.EditorialCard, ui.FeatureCard]) {
        const html = render(h(Component, { image, title: 'Story', category: 'News', href: '/story' }))
        assert.match(html, /srcSet="\/portrait.jpg 320w"/i)
        assert.equal((html.match(/<a /g) ?? []).length, 1)
      }
      assert.doesNotMatch(render(h(ui.ProfilePlaceholder, { role: 'Chair', historicalPortrait: image })), /<img/)
      assert.match(render(h(ui.ProfilePlaceholder, { role: 'Chair', historicalPortrait: { ...image, authorization: 'owner-authorized-historical' } })), /<img/)
      assert.doesNotMatch(render(h(ui.ProfilePlaceholder, { role: 'Chair', verifiedPortrait: image })), /<img/)
      assert.match(render(h(ui.ProfilePlaceholder, { role: 'Chair', verifiedPortrait: { ...image, verification: 'verified-with-consent' } })), /<img/)
    },
    'live message regions exclude busy state and actions': () => {
      const loading = render(h(ui.LoadingState, { variant: 'inline' }))
      assert.match(loading, /role="status"/)
      assert.doesNotMatch(loading, /aria-busy="true"/)
      const empty = render(h(ui.EmptyState, { title: 'Empty', description: 'None', action: h(ui.Button, null, 'Retry') }))
      const error = render(h(ui.ErrorState, { message: 'Failure', onRetry() {} }))
      assert.match(empty, /role="status".*None<\/p><\/div><div[^>]+><button/)
      assert.match(error, /role="alert".*Failure<\/p><\/div><div[^>]+><button/)
    },
  }

  for (const [name, check] of Object.entries(checks)) {
    check()
    console.log(`PASS ${name}`)
  }
} finally {
  await server.close()
}

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5186'
const evidence = process.env.PHOTO_SCREENSHOT_DIR || 'docs/evidence/photography'
mkdirSync(evidence, { recursive: true })
const routes = ['/', '/about', '/events', '/news', '/gallery', '/communities', '/research']
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  for (const width of (process.env.PHOTO_FALLBACK_ONLY ? [] : process.env.PHOTO_VIEWPORT ? [Number(process.env.PHOTO_VIEWPORT)] : [390, 768, 1440])) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'networkidle' })
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 750) {
          scrollTo(0, y); await new Promise(r => setTimeout(r, 30))
        }
        await Promise.all([...document.images].map(img => img.decode()))
        scrollTo(0, 0)
      })
      assert.equal(await page.locator('[data-temporary-photo]').count(), 1, route)
      const photo = page.locator('[data-temporary-photo]')
      const img = photo.locator('img')
      assert.equal(await img.getAttribute('loading'), 'lazy')
      assert.ok(await img.getAttribute('srcset'))
      assert.ok(await img.getAttribute('alt'))
      const dimensions = await img.evaluate(el => ({ rendered: el.getBoundingClientRect().width, max: el.width, natural: el.naturalWidth }))
      assert.ok(dimensions.natural > 0)
      // Never enlarge the largest available rendition beyond its declared width.
      const maximum = Number(await img.getAttribute('width'))
      assert.ok(dimensions.rendered <= maximum + 1, route)
      for (const link of await photo.locator('a').all()) {
        assert.match(await link.getAttribute('href'), /^https:\/\/www\.flickr\.com\/photos\/ieeerwanda\//)
        assert.match(await link.getAttribute('rel'), /noopener/)
        await link.focus()
        assert.equal(await link.evaluate(el => getComputedStyle(el).outlineStyle), 'solid')
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), route)
      await page.evaluate(() => scrollTo(0, 0))
      await page.screenshot({ path: `${evidence}/after-${route === '/' ? 'home' : route.slice(1)}-${width}.jpg`, fullPage: true, quality: 80 })
      console.log(`PASS ${route} at ${width}px: images, credit, focus, responsive width`)
    }
  }
  // Actual failed network requests, not a simulated component state.
  await page.route('**/temporary-photography/*.webp*', route => route.request().resourceType() === 'image' ? route.abort() : route.continue())
  page.setDefaultTimeout(10000)
  for (const route of routes) {
    await page.goto(base + route, { waitUntil: 'networkidle' })
    const photo = page.locator('[data-temporary-photo]')
    await photo.scrollIntoViewIfNeeded()
    await photo.getByRole('img', { name: 'Photograph unavailable', exact: true }).waitFor()
    assert.equal(await photo.locator('img').count(), 0)
    assert.equal(await photo.locator('a').count(), 2)
    console.log(`PASS ${route}: network failure fallback and original source retained`)
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }

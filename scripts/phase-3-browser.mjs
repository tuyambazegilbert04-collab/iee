import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5173'
const screenshotDir = process.env.PHASE3_SCREENSHOT_DIR || '/tmp/iee-phase3-screenshots'
mkdirSync(screenshotDir, { recursive: true })

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, channel: 'chrome' }
    : { channel: 'chrome' }),
  chromiumSandbox: true,
})

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

  await page.goto(`${base}/`, { waitUntil: 'networkidle' })
  await page
    .getByRole('heading', {
      level: 1,
      name: 'Advancing Technology. Empowering Students.',
    })
    .waitFor()

  // 1. Visual token & specimen fidelity check at 1440px desktop
  const visualAudit = await page.evaluate(() => {
    const header = document.querySelector('.branch-header')
    const h1 = document.querySelector('h1')
    const heroTop = document.querySelector('.ds-hero-split__top')
    const creamCard = document.querySelector('.ds-editorial-card')
    const mutedSection = document.querySelector('#happening .ds-section__bg')
    const navyBanner = document.querySelector('.home-cta-banner')
    const cyanLine = document.querySelector('.ds-divider-vertical__line')
    const pillBtn = document.querySelector('#innovations .ds-btn')

    return {
      headerSolidAtTop: header?.getAttribute('data-solid'),
      fontFamily: h1 ? getComputedStyle(h1).fontFamily : '',
      h1Weight: h1 ? getComputedStyle(h1).fontWeight : '',
      heroTopBg: heroTop ? getComputedStyle(heroTop).backgroundColor : '',
      creamCardBg: creamCard ? getComputedStyle(creamCard).backgroundColor : '',
      mutedSectionBg: mutedSection
        ? getComputedStyle(mutedSection).backgroundColor
        : '',
      navyBannerBg: navyBanner
        ? getComputedStyle(navyBanner).backgroundColor
        : '',
      cyanLineBg: cyanLine ? getComputedStyle(cyanLine).backgroundColor : '',
      pillRadius: pillBtn ? getComputedStyle(pillBtn).borderRadius : '',
    }
  })

  assert.equal(visualAudit.headerSolidAtTop, 'false')
  assert.match(visualAudit.fontFamily, /Open Sans/i)
  assert.equal(visualAudit.h1Weight, '300')
  assert.equal(visualAudit.heroTopBg, 'rgb(19, 17, 87)') // #131157
  assert.equal(visualAudit.creamCardBg, 'rgb(254, 238, 204)') // #FEEECC
  assert.equal(visualAudit.mutedSectionBg, 'rgb(244, 244, 245)') // #F4F4F5
  assert.equal(visualAudit.navyBannerBg, 'rgb(19, 17, 87)') // #131157
  assert.equal(visualAudit.cyanLineBg, 'rgb(42, 181, 232)') // #2AB5E8
  assert.equal(visualAudit.pillRadius, '9999px')
  console.log('PASS desktop computed design-system tokens match approved specimen')

  // 2. Static-first Hero (zero unrequested autoplay) & manual photo switch
  const switchBtn = page.locator('.home-hero__switch')
  assert.match(await switchBtn.textContent(), /Photo 1 \/ 2/)
  await page.waitForTimeout(400)
  assert.match(await switchBtn.textContent(), /Photo 1 \/ 2/)
  await switchBtn.click()
  assert.match(await switchBtn.textContent(), /Photo 2 \/ 2/)
  await switchBtn.click()
  assert.match(await switchBtn.textContent(), /Photo 1 \/ 2/)
  console.log('PASS static-first hero and manual photo toggle')

  // 3. WAI-ARIA AudienceTabs keyboard navigation ("Find your path at IEEE UR-CST")
  const firstTab = page.getByRole('tab', {
    name: 'Students & Aspiring Engineers',
  })
  const secondTab = page.getByRole('tab', {
    name: 'Student Researchers & Innovators',
  })
  await firstTab.scrollIntoViewIfNeeded()
  await firstTab.focus()
  assert.equal(await firstTab.getAttribute('aria-selected'), 'true')
  await page.keyboard.press('ArrowDown')
  assert.equal(await secondTab.getAttribute('aria-selected'), 'true')
  assert.equal(
    await secondTab.evaluate((el) => el === document.activeElement),
    true,
  )
  await page.keyboard.press('Home')
  assert.equal(await firstTab.getAttribute('aria-selected'), 'true')
  console.log('PASS AudienceTabs keyboard roving focus and panel switching')

  // 4. Genuine SPA navigation from homepage cards & buttons + main focus transfer
  await page.evaluate(() => window.scrollTo(0, 0))
  const innovationsCta = page.getByRole('link', {
    name: 'Explore Student Projects',
  })
  await innovationsCta.scrollIntoViewIfNeeded()
  await innovationsCta.click()
  await page
    .getByRole('heading', { level: 1, name: 'Student projects' })
    .waitFor()
  await page.waitForFunction(() => document.activeElement?.id === 'main-content')
  await page.goBack()
  await page
    .getByRole('heading', {
      level: 1,
      name: 'Advancing Technology. Empowering Students.',
    })
    .waitFor()
  await page.waitForFunction(() => document.activeElement?.id === 'main-content')
  console.log('PASS homepage SPA link navigation, history, and #main-content focus')

  // 5. Six-viewport overflow, image load, CTA hit-test, and screenshot matrix
  // Includes 320, 390, 768, 1024, 1440, 1920 (plus 640px = 1280px @ 200% zoom reflow width)
  const widths = [320, 390, 640, 768, 1024, 1440, 1920]
  const screenshotTargets = new Map([
    [320, 'homepage-320-mobile-narrow.png'],
    [390, 'homepage-390-mobile.png'],
    [768, 'homepage-768-tablet.png'],
    [1024, 'homepage-1024-laptop.png'],
    [1440, 'homepage-1440-desktop.png'],
    [1920, 'homepage-1920-wide.png'],
  ])

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${base}/`, { waitUntil: 'networkidle' })
    await page.evaluate(async () => {
      const step = Math.max(300, window.innerHeight)
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 40))
      }
      await Promise.all(
        [...document.querySelectorAll('img')].map((img) =>
          img.decode().catch(() => undefined),
        ),
      )
      window.scrollTo(0, 0)
    })

    const metrics = await page.evaluate(() => {
      const brokenImages = [...document.querySelectorAll('img')].filter(
        (img) => !img.complete || img.naturalWidth === 0,
      ).length
      return {
        innerWidth: window.innerWidth,
        scale: window.visualViewport?.scale ?? 1,
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        brokenImages,
      }
    })

    assert.equal(metrics.innerWidth, width)
    assert.equal(metrics.scale, 1)
    assert.ok(
      metrics.scrollWidth <= metrics.clientWidth,
      `Horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`,
    )
    assert.equal(metrics.brokenImages, 0, `Broken image at ${width}px`)

    // Hit-test both hero CTAs and institutional CTA after scrollIntoView({ block: 'start' })
    for (const label of [
      'Join Our Community',
      'Discover Our Activities',
      'Get in Touch',
    ]) {
      const target = page.getByRole('link', { name: label, exact: true })
      await target.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      const clickable = await target.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const hit = document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        )
        return Boolean(hit && el.contains(hit))
      })
      assert.equal(clickable, true, `"${label}" obstructed at ${width}px`)
    }

    await page.evaluate(() => window.scrollTo(0, 0))
    const filename = screenshotTargets.get(width)
    if (filename) {
      await page.screenshot({
        path: join(screenshotDir, filename),
        fullPage: true,
      })
    }
    console.log(
      `PASS ${width}px (${metrics.innerWidth}/${metrics.clientWidth}/${metrics.scrollWidth}, 0 broken images)`,
    )
  }

  // 6. Capture reference specimen screenshots for direct visual comparison
  for (const [width, name] of [
    [1440, 'specimen-1440-desktop.png'],
    [390, 'specimen-390-mobile.png'],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`${base}/specimen/index.html`, { waitUntil: 'networkidle' })
    await page.evaluate(async () => {
      const step = Math.max(300, window.innerHeight)
      for (let y = 0; y <= document.body.scrollHeight; y += step) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 40))
      }
      await Promise.all(
        [...document.querySelectorAll('img')].map((img) =>
          img.decode().catch(() => undefined),
        ),
      )
      window.scrollTo(0, 0)
    })
    await page.screenshot({
      path: join(screenshotDir, name),
      fullPage: true,
    })
  }
  console.log(`PASS full-page screenshots written to ${screenshotDir}`)
} finally {
  await browser.close()
}

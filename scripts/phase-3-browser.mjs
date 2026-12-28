import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5173'
const screenshotDir =
  process.env.PHASE3_SCREENSHOT_DIR || '/tmp/iee-phase3-screenshots'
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
    const portrait = document.querySelector('.developer-card__portrait')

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
      portraitSrc: portrait?.getAttribute('src') ?? '',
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
  assert.match(visualAudit.portraitSrc, /gilbert-tuyambaze-light/)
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

  // 3. WAI-ARIA AudienceTabs full keyboard navigation (ArrowDown, End, ArrowUp, Home)
  const firstTab = page.getByRole('tab', {
    name: 'Students & Aspiring Engineers',
  })
  const secondTab = page.getByRole('tab', {
    name: 'Student Researchers & Innovators',
  })
  const thirdTab = page.getByRole('tab', {
    name: 'Technical Communities & Chapters',
  })
  const fourthTab = page.getByRole('tab', {
    name: 'Faculty & Industry Collaborators',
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
  await page.keyboard.press('End')
  assert.equal(await fourthTab.getAttribute('aria-selected'), 'true')
  await page.keyboard.press('ArrowUp')
  assert.equal(await thirdTab.getAttribute('aria-selected'), 'true')
  await page.keyboard.press('Home')
  assert.equal(await firstTab.getAttribute('aria-selected'), 'true')
  console.log('PASS AudienceTabs keyboard roving focus (ArrowDown/End/ArrowUp/Home)')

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

  // 5. DeveloperProfileCard full-card hit-test, keyboard focus ring, and portfolio navigation check
  const devCardLink = page.locator('.developer-card__link')
  await devCardLink.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.keyboard.press('Tab')
  await devCardLink.focus()
  await page.waitForFunction(() => {
    const cta = document.querySelector('.developer-card__cta')
    return cta && getComputedStyle(cta).backgroundColor === 'rgb(0, 98, 155)'
  })
  const devAudit = await devCardLink.evaluate((anchor) => {
    const portrait = anchor.querySelector('.developer-card__portrait')
    const body = anchor.querySelector('.developer-card__body')
    const cta = anchor.querySelector('.developer-card__cta')
    const cardRect = anchor.getBoundingClientRect()

    const hitsAnchor = (el) => {
      if (!el) return false
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return Boolean(hit && anchor.contains(hit))
    }

    const topLeftHit = document.elementFromPoint(cardRect.x + 12, cardRect.y + 12)
    const style = getComputedStyle(anchor)
    const ctaStyle = cta ? getComputedStyle(cta) : null

    return {
      href: anchor.getAttribute('href'),
      target: anchor.getAttribute('target'),
      rel: anchor.getAttribute('rel'),
      nestedInteractive: anchor.querySelectorAll('a, button, input, select, textarea').length,
      hitCorner: Boolean(topLeftHit && anchor.contains(topLeftHit)),
      hitPortrait: hitsAnchor(portrait),
      hitBody: hitsAnchor(body),
      hitCta: hitsAnchor(cta),
      outlineStyle: style.outlineStyle,
      outlineColor: style.outlineColor,
      ctaFocusedBg: ctaStyle?.backgroundColor ?? '',
    }
  })

  assert.equal(devAudit.href, 'https://tuyambaze-gilbert.vercel.app/')
  assert.equal(devAudit.target, '_blank')
  assert.equal(devAudit.rel, 'noopener noreferrer')
  assert.equal(devAudit.nestedInteractive, 0)
  assert.equal(devAudit.hitCorner, true)
  assert.equal(devAudit.hitPortrait, true)
  assert.equal(devAudit.hitBody, true)
  assert.equal(devAudit.hitCta, true)
  assert.equal(devAudit.outlineStyle, 'solid')
  assert.equal(devAudit.outlineColor, 'rgb(0, 98, 155)')
  assert.equal(devAudit.ctaFocusedBg, 'rgb(0, 98, 155)')

  // Verify semantic Enter activation opens the exact portfolio URL (destination intercepted locally)
  const popupPromise = page.context().waitForEvent('page')
  await page.context().route('https://tuyambaze-gilbert.vercel.app/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><title>Gilbert Tuyambaze Portfolio</title>',
    }),
  )
  await devCardLink.focus()
  await page.keyboard.press('Enter')
  const popup = await popupPromise
  await popup.waitForURL('https://tuyambaze-gilbert.vercel.app/')
  await popup.waitForLoadState('domcontentloaded')
  assert.equal(popup.url(), 'https://tuyambaze-gilbert.vercel.app/')
  await popup.close()
  await page.context().unroute('https://tuyambaze-gilbert.vercel.app/**')
  console.log(
    'PASS DeveloperProfileCard full-area hit-test, keyboard focus ring, and exact portfolio navigation',
  )

  // 6. Seven-viewport overflow, 15-image decode, CTA + DeveloperCard hit-test, and screenshot matrix
  const widths = [320, 390, 640, 768, 1024, 1440, 1920]
  const screenshotTargets = new Map([
    [320, 'homepage-320-mobile-narrow.png'],
    [390, 'homepage-390-mobile.png'],
    [640, 'homepage-640-reflow.png'],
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
      const imgs = [...document.querySelectorAll('img')]
      const brokenImages = imgs.filter(
        (img) => !img.complete || img.naturalWidth === 0,
      ).length
      const leadershipImgs = [
        ...document.querySelectorAll('#leadership img'),
      ].filter((img) => img.complete && img.naturalWidth > 0).length
      const portrait = document.querySelector('.developer-card__portrait')
      const portraitRect = portrait.getBoundingClientRect()
      const portraitStyle = getComputedStyle(portrait)
      const bodyRect = document.querySelector('.developer-card__body').getBoundingClientRect()
      return {
        portraitWidth: portraitRect.width,
        portraitHeight: portraitRect.height,
        naturalWidth: portrait.naturalWidth,
        naturalHeight: portrait.naturalHeight,
        portraitFit: portraitStyle.objectFit,
        portraitRadius: portraitStyle.borderRadius,
        portraitBeforeBody: window.innerWidth <= 768 ? bodyRect.top >= portraitRect.bottom : bodyRect.left >= portraitRect.right,
        innerWidth: window.innerWidth,
        scale: window.visualViewport?.scale ?? 1,
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        totalImages: imgs.length,
        leadershipImgs,
        brokenImages,
      }
    })

    const expectedPortrait = width <= 768 ? [160, 200] : width <= 1024 ? [180, 220] : [220, 260]
    assert.deepEqual([metrics.portraitWidth, metrics.portraitHeight], expectedPortrait)
    assert.equal(metrics.naturalWidth, 719)
    assert.equal(metrics.naturalHeight, 1080)
    assert.equal(metrics.portraitFit, 'cover')
    assert.equal(metrics.portraitRadius, '4px')
    assert.equal(metrics.portraitBeforeBody, true)
    assert.equal(metrics.innerWidth, width)
    assert.equal(metrics.scale, 1)
    assert.ok(
      metrics.scrollWidth <= metrics.clientWidth,
      `Horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`,
    )
    assert.equal(metrics.totalImages, 15, `Expected 15 images at ${width}px`)
    assert.equal(
      metrics.leadershipImgs,
      3,
      `Expected 3 decoded leadership portraits at ${width}px`,
    )
    assert.equal(metrics.brokenImages, 0, `Broken image at ${width}px`)

    // Hit-test hero CTAs, institutional CTA, and DeveloperProfileCard after scrollIntoView({ block: 'start' })
    for (const selector of [
      () => page.getByRole('link', { name: 'Join Our Community', exact: true }),
      () =>
        page.getByRole('link', { name: 'Discover Our Activities', exact: true }),
      () => page.locator('.developer-card__link'),
      () => page.getByRole('link', { name: 'Get in Touch', exact: true }),
    ]) {
      const target = selector()
      await target.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      const clickable = await target.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const hit = document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + (el.matches('.developer-card__link') ? Math.min(rect.height / 2, 28) : rect.height / 2),
        )
        return Boolean(hit && el.contains(hit))
      })
      assert.equal(clickable, true, `Interactive target obstructed at ${width}px`)
    }

    // Capture focused leadership & developer section screenshots at desktop (1440) and mobile (390)
    if (width === 1440 || width === 390) {
      const suffix = width === 1440 ? '1440-desktop' : '390-mobile'
      await page.locator('#leadership').screenshot({
        path: join(screenshotDir, `leadership-${suffix}.png`),
      })
      await page.locator('#developer-recognition').screenshot({
        path: join(screenshotDir, `developer-profile-${suffix}.png`),
      })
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
      `PASS ${width}px (${metrics.innerWidth}/${metrics.clientWidth}/${metrics.scrollWidth}, 15/15 images decoded, 3/3 leadership portraits)`,
    )
  }

  // 7. Capture reference specimen screenshots for direct visual comparison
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
  console.log(`PASS full-page and section screenshots written to ${screenshotDir}`)
} finally {
  await browser.close()
}

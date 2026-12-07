import assert from 'node:assert/strict'

// Use Copilot's installed Playwright, or set this to an absolute ESM module path.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5173'
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, channel: 'chrome' }
    : { channel: 'chrome' }),
  // Playwright defaults to disabling Chromium's sandbox. Use normal host protection.
  chromiumSandbox: true,
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const heading = (title) =>
    page.getByRole('heading', { level: 1, name: title })
  const path = () => new URL(page.url()).pathname
  const dialog = page.getByRole('dialog')
  const searchTrigger = page.getByRole('button', { name: 'Search the site' })
  const menuTrigger = page.getByRole('button', { name: 'Open navigation' })
  const mainHasFocus = () =>
    page.waitForFunction(() => document.activeElement.id === 'main-content')
  async function expectDismissed(trigger) {
    await dialog.waitFor({ state: 'hidden' })
    await page.waitForFunction(
      () =>
        document.body.style.overflow === '' &&
        !document.querySelector('#branch-drawer').open,
    )
    await trigger.evaluate(
      (element) =>
        new Promise((resolve, reject) => {
          requestAnimationFrame(() =>
            element === document.activeElement
              ? resolve()
              : reject(new Error('Dialog did not restore trigger focus')),
          )
        }),
    )
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  }
  const go = async (route) => {
    await page.goto(base + route)
    await page.getByRole('heading', { level: 1 }).waitFor()
  }
  for (const [hash, destination] of Object.entries({
    home: '/',
    about: '/about',
    team: '/leadership',
    events: '/events',
    updates: '/news',
    contact: '/contact',
  })) {
    await go('/#' + hash)
    assert.equal(path(), destination)
    await page.reload()
    await page.getByRole('heading', { level: 1 }).waitFor()
    assert.equal(path(), destination)
  }

  await go('/')
  assert.equal(
    await page.locator('.branch-header').getAttribute('data-solid'),
    'false',
  )
  await page.evaluate(() => window.scrollTo(0, 300))
  await page.waitForFunction(
    () => document.querySelector('.branch-header').dataset.solid === 'true',
  )
  const activities = page.getByRole('button', {
    name: 'Activities',
    exact: true,
  })
  await activities.focus()
  await page.keyboard.press('Enter')
  await dialog.waitFor()
  await page.keyboard.press('Escape')
  await expectDismissed(activities)
  await activities.click()
  await dialog.getByRole('link', { name: 'Events', exact: true }).click()
  await heading('Events').waitFor()
  await mainHasFocus()
  await page.goBack()
  await heading('Advancing Technology. Empowering Students.').waitFor()
  await mainHasFocus()
  await page.goForward()
  await heading('Events').waitFor()
  await mainHasFocus()

  for (const trigger of [
    searchTrigger,
    menuTrigger,
    searchTrigger,
    menuTrigger,
  ]) {
    await trigger.click()
    await dialog.waitFor()
    assert.equal(
      await page.evaluate(() => document.body.style.overflow),
      'hidden',
    )
    await page.keyboard.press('Escape')
    await expectDismissed(trigger)
  }

  await searchTrigger.click()
  await dialog.getByRole('button', { name: 'Close panel' }).click()
  await expectDismissed(searchTrigger)
  await menuTrigger.click()
  await dialog.evaluate((element) => element.close())
  await expectDismissed(menuTrigger)

  await searchTrigger.click()
  await dialog.waitFor()
  await page.setViewportSize({ width: 320, height: 700 })
  assert.equal(await dialog.evaluate((element) => element.open), true)
  await page.keyboard.press('Escape')
  await expectDismissed(searchTrigger)
  await page.setViewportSize({ width: 1440, height: 900 })

  await searchTrigger.click()
  const input = dialog.getByRole('searchbox')
  await input.fill('nothingmatchesxyz')
  await dialog.getByText('No results found.', { exact: false }).waitFor()
  await dialog.getByRole('button', { name: 'Clear', exact: true }).click()
  assert.equal(await input.inputValue(), '')
  await input.fill('zipline')
  await dialog
    .getByRole('link', {
      name: 'Zipline Muhanga industrial visit',
      exact: true,
    })
    .click()
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForURL('**/events#zipline')
  assert.equal(await page.evaluate(() => document.body.style.overflow), '')
  await go('/search')
  const pageInput = page.getByRole('searchbox')
  await pageInput.fill('zipline')
  await pageInput.press('Enter')
  await page.waitForURL('**/search?q=zipline')
  assert.equal(
    await pageInput.evaluate((node) => node === document.activeElement),
    true,
  )
  await go('/unknown-phase-two')
  await heading('Page not found').waitFor()
  assert.ok(
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'IEEE Xplore', exact: true })
      .count(),
  )

  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await go('/')
    assert.equal(await page.evaluate(() => innerWidth), width)
    assert.equal(await page.evaluate(() => visualViewport.scale), 1)
    const cta = page.getByRole('link', { name: 'Discover our activities' })
    await cta.evaluate((element) => element.scrollIntoView({ block: 'start' }))
    const scrollBefore = await page.evaluate(() => scrollY)
    assert.equal(
      await cta.evaluate((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return element.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        )
      }),
      true,
      `CTA blocked at ${width}px`,
    )
    await cta.click()
    await heading('Events').waitFor()
    await mainHasFocus()
    await page.goBack()
    await mainHasFocus()
    await page.waitForFunction((y) => Math.abs(scrollY - y) <= 2, scrollBefore)
    await cta.focus()
    await page.keyboard.press('Enter')
    await heading('Events').waitFor()
    await mainHasFocus()
    for (const route of ['/', '/events', '/gallery', '/search?q=ieee']) {
      await go(route)
      const sizes = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }))
      assert.ok(
        sizes.scroll <= sizes.client,
        `${width}px ${route}: ${JSON.stringify(sizes)}`,
      )
    }
  }
  await page.setViewportSize({ width: 320, height: 700 })
  await go('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await dialog.waitFor()
  assert.equal(
    await page.evaluate(() => document.body.style.overflow),
    'hidden',
  )
  const section = dialog.locator('details').filter({ hasText: 'Get involved' })
  if ((await section.getAttribute('open')) === null)
    await section.locator('summary').click()
  await section.getByRole('link', { name: 'Contact us' }).click()
  await heading('Contact us').waitFor()
  assert.equal(await page.evaluate(() => document.body.style.overflow), '')
  console.log(
    'PASS Chromium route refresh, legacy links, history, keyboard focus, drawers, search, sticky header, 404 and responsive widths',
  )
} finally {
  await browser.close()
}

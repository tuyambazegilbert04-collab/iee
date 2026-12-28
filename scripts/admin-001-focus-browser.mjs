// ADMIN-001 focus, keyboard and small-viewport regressions not covered by admin-001-browser.mjs.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5186'
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
const errors = []
const open = async (width, height = 844) => {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()) })
  await page.goto(base + '/__dev/admin'); await page.getByRole('button', { name: 'Preview Sample branch update' }).waitFor()
  return page
}
const menu = page => page.getByRole('button', { name: 'Open navigation' })
const drawer = page => page.getByRole('dialog', { name: 'Administration navigation' })
const closed = page => page.waitForFunction(() => !document.querySelector('dialog[open]'))
const focused = (locator, message) => locator.evaluate(async el => { for (let i = 0; i < 40 && el !== document.activeElement; i++) await new Promise(r => setTimeout(r, 25)); return el === document.activeElement }).then(ok => assert(ok, message))
const tests = {
  async 'drawer returns focus to its trigger in every motion mode'() {
    const page = await open(390); await page.locator('.admin-lab-tools summary').click()
    for (const mode of ['normal', 'unavailable', 'initialization-failure']) {
      await page.getByLabel('Motion', { exact: true }).selectOption(mode)
      for (const close of ['Escape', 'button', 'backdrop']) {
        await menu(page).click(); await drawer(page).waitFor(); await page.waitForTimeout(350)
        if (close === 'Escape') await page.keyboard.press('Escape'); else if (close === 'button') await drawer(page).getByRole('button', { name: 'Close Administration navigation' }).click(); else await page.mouse.click(382, 400)
        await closed(page); await page.waitForTimeout(100); await focused(menu(page), `${mode}/${close}`)
      }
    }
  },
  async 'drawer wraps focus both ways and reduced motion keeps it'() {
    const page = await open(390); await page.emulateMedia({ reducedMotion: 'reduce' }); await menu(page).click(); await drawer(page).waitFor()
    const first = drawer(page).getByRole('button', { name: 'Close Administration navigation' }), last = drawer(page).getByRole('button', { name: 'Sign out' })
    await focused(first, 'initial'); await page.keyboard.press('Shift+Tab'); await focused(last, 'wrap back'); await page.keyboard.press('Tab'); await focused(first, 'wrap forward')
    await page.keyboard.press('Escape'); await closed(page); await focused(menu(page), 'restore')
  },
  async 'crossing the desktop breakpoint closes the drawer and focuses main'() {
    const page = await open(390); await menu(page).click(); await drawer(page).waitFor(); await page.setViewportSize({ width: 1440, height: 900 }); await closed(page)
    await focused(page.locator('main'), 'resize'); assert.equal(await page.locator('main').evaluate(e => e.inert), false)
  },
  async 'drawer navigation moves focus to main, with and without motion'() {
    const page = await open(390); await page.locator('.admin-lab-tools summary').click()
    for (const [mode, name, path] of [['normal', 'Forms & Submissions', '/forms'], ['unavailable', 'Communications', '/communications']]) {
      await page.getByLabel('Motion', { exact: true }).selectOption(mode); await menu(page).click(); await drawer(page).getByRole('link', { name }).click()
      await page.waitForURL(base + '/__dev/admin' + path); await closed(page); await page.waitForTimeout(100); await focused(page.locator('main'), mode)
    }
  },
  async 'account controls are present in the drawer; topbar targets are 44px'() {
    const page = await open(320, 480); await menu(page).click(); const out = drawer(page).getByRole('button', { name: 'Sign out' }); await out.scrollIntoViewIfNeeded()
    assert(await out.isVisible()); assert(await out.isEnabled()); assert((await out.boundingBox()).height >= 44)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.keyboard.press('Escape'); await closed(page)
    for (const el of await page.locator('.admin-topbar a, .admin-topbar button').all()) assert((await el.boundingBox()).height >= 44)
    await menu(page).click(); await out.press('Enter'); await page.getByRole('heading', { name: 'Sign in required' }).waitFor(); await menu(page).click(); assert.equal(await out.count(), 0, 'Nobody is signed in')
  },
  async 'retry keeps focus in its section and always reloads'() {
    const page = await open(1440); await page.locator('.admin-lab-tools summary').click(); await page.getByLabel('Resource state', { exact: true }).selectOption('error')
    for (const id of ['overview-pending', 'overview-activity']) for (let i = 0; i < 5; i++) {
      const button = page.locator(`#${id}`).getByRole('button', { name: 'Try again' }); await button.waitFor()
      const loads = await page.evaluate(() => window.__ADMIN_COMPONENT_LAB().loads); await button.press('Enter'); await focused(page.locator(`#${id}`), id)
      await page.waitForFunction(n => window.__ADMIN_COMPONENT_LAB().loads > n, loads)
    }
  },
  async 'losing access closes an open task dialog without orphaning focus'() {
    const page = await open(1440); await page.getByRole('button', { name: 'Preview Sample branch update' }).click(); await page.getByRole('dialog').waitFor()
    // A modal makes the lab controls inert, so revoke the session programmatically.
    await page.getByLabel('Session', { exact: true, includeHidden: true }).evaluate(el => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, 'restricted'); el.dispatchEvent(new Event('change', { bubbles: true })) })
    await closed(page); await page.locator('.admin-state').waitFor(); await focused(page.locator('main'), 'revoked'); assert.equal(await page.locator('.overview-content').count(), 0)
  },
}
const queue = Object.entries(tests); let failed = 0
await Promise.all([1, 2, 3].map(async () => { for (let next; (next = queue.shift());) { try { await next[1](); console.log(`PASS ${next[0]}`) } catch (e) { failed++; console.log(`FAIL ${next[0]}: ${e.message}`) } } }))
await browser.close()
assert.deepEqual(errors, []); assert.equal(failed, 0)
console.log('PASS zero console errors, warnings or page errors')

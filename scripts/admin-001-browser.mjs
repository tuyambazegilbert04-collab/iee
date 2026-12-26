import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5186'
const output = process.env.ADMIN_SCREENSHOT_DIR || 'docs/evidence/admin-001'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  const page = await browser.newPage()
  const errors = [], external = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('request', r => { if (r.url().startsWith('http') && new URL(r.url()).origin !== base) external.push(r.url()) })
  await page.goto(base + '/__dev/admin')
  await page.getByRole('button', { name: 'Preview Sample branch update', exact: true }).waitFor()
  for (const width of [320, 390, 640, 768, 1023, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)) } scrollTo(0, 0) })
    await page.waitForTimeout(700)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`)
    assert.equal(await page.locator('h1').count(), 1)
    assert.equal(await page.locator('main').count(), 1)
    assert.equal(await page.locator('.admin-lab-tools details').getAttribute('open'), null)
    assert.equal(await page.locator('.admin-rail').isVisible(), width >= 1024)
    await page.screenshot({ path: `${output}/overview-${width}.png`, fullPage: true })
    console.log(`PASS Overview ${width}px: landmarks, responsive layout, separate controls`)
  }
  const tabs = page.getByRole('tab')
  await tabs.first().focus(); await page.keyboard.press('End'); assert.equal(await tabs.last().getAttribute('aria-selected'), 'true')
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400)
  assert.equal(await page.getByRole('tabpanel').count(), 1)
  await page.getByRole('link', { name: 'View pending tasks', exact: true }).first().click()
  assert.equal(await page.evaluate(() => document.activeElement.id), 'overview-pending')
  const preview = page.getByRole('button', { name: 'Preview Sample branch update', exact: true })
  await preview.click(); await page.getByRole('dialog', { name: 'Synthetic task preview' }).waitFor()
  await page.screenshot({ path: `${output}/task-dialog.png` })
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  assert(await preview.evaluate(el => el === document.activeElement))
  await page.getByRole('button', { name: 'Search management areas', exact: true }).click()
  await page.getByRole('searchbox').fill('zzzz'); await page.getByText('No matching management areas.').waitFor()
  await page.screenshot({ path: `${output}/search-dialog.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  const drawer = page.getByRole('dialog', { name: 'Administration navigation' })
  await drawer.waitFor(); assert.equal(await drawer.getByRole('link').count(), 7)
  for (let i = 0; i < 10; i++) { await page.keyboard.press('Tab'); assert(await drawer.evaluate(el => el.contains(document.activeElement))) }
  await page.screenshot({ path: `${output}/mobile-drawer.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  assert(await page.getByRole('button', { name: 'Open navigation' }).evaluate(el => el === document.activeElement))
  console.log('PASS keyboard attention, anchors, dialog focus restoration and drawer containment')
  await page.locator('.admin-lab-tools summary').click()
  await page.setViewportSize({ width: 1440, height: 1000 })
  for (const [state, label] of [['loading', 'Loading collection'], ['empty', 'No records'], ['error', 'Collection unavailable'], ['unconfigured', 'Data connection unconfigured']]) {
    await page.getByLabel('Resource state', { exact: true }).selectOption(state)
    await page.getByText(label, { exact: true }).first().waitFor()
    assert.equal(await page.getByRole('button', { name: 'Preview Sample branch update' }).count(), 0)
    assert.equal(await page.locator('.overview-activity li').count(), 0)
    assert.equal(await page.locator('.admin-ledger__value .sr-only').first().textContent(), '—')
    assert.equal(await page.locator('.admin-ledger__value [aria-hidden]').first().textContent(), '—')
    await page.screenshot({ path: `${output}/state-${state}.png`, fullPage: true })
    if (state === 'error') { const before = await page.evaluate(() => window.__ADMIN_COMPONENT_LAB().loads); await page.getByRole('button', { name: 'Try again' }).first().click(); await page.getByText(label, { exact: true }).first().waitFor(); assert((await page.evaluate(() => window.__ADMIN_COMPONENT_LAB().loads)) > before) }
  }
  await page.getByLabel('Resource state', { exact: true }).selectOption('populated'); await preview.waitFor()
  await page.getByLabel('Assurance', { exact: true }).selectOption('aal1'); await page.getByRole('button', { name: 'Preview Sample technical workshop' }).waitFor(); assert.equal(await preview.count(), 0)
  await page.getByLabel('Staff role', { exact: true }).selectOption('COORDINATOR'); await page.getByRole('button', { name: 'Preview Sample technical workshop' }).waitFor(); assert.equal(await page.locator('.overview-records li').count(), 1)
  await page.getByLabel('Staff role', { exact: true }).selectOption('VIEWER'); await page.getByText('No tasks available for this role').waitFor(); assert.equal(await page.locator('.overview-records li').count(), 0)
  for (const session of ['resolving', 'signed-out', 'restricted']) {
    await page.getByLabel('Session', { exact: true }).selectOption(session)
    assert.equal(await page.locator('.overview-content').count(), 0)
    await page.screenshot({ path: `${output}/access-${session}.png`, fullPage: true })
  }
  await page.getByLabel('Session', { exact: true }).selectOption('active'); await page.getByLabel('Staff role', { exact: true }).selectOption('ADMIN'); await page.getByLabel('Assurance', { exact: true }).selectOption('aal2'); await preview.waitFor()
  await page.getByLabel('Slow adapter', { exact: true }).check(); await page.getByLabel('Resource state', { exact: true }).selectOption('empty'); await page.getByLabel('Resource state', { exact: true }).selectOption('error'); await page.getByText('Collection unavailable', { exact: true }).first().waitFor(); assert.equal(await page.locator('.overview-records li').count(), 0)
  await page.getByLabel('Slow adapter', { exact: true }).uncheck(); await page.getByLabel('Resource state', { exact: true }).selectOption('populated'); await preview.waitFor()
  console.log('PASS states, retry, role/MFA restrictions, lost access and interrupted requests')
  for (const mode of ['unavailable', 'initialization-failure', 'normal']) {
    await page.getByLabel('Motion', { exact: true }).selectOption(mode); await page.waitForTimeout(1100)
    assert(await preview.isVisible()); assert.equal(await page.evaluate(() => window.__ADMIN_COMPONENT_LAB().active), 0)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(100)
  assert.equal(await page.locator('.admin-root').getAttribute('data-motion'), 'reduced')
  await tabs.first().click(); await tabs.last().click(); assert.equal(await page.getByRole('tabpanel').count(), 1)
  await page.screenshot({ path: `${output}/reduced-motion.png`, fullPage: true })
  for (let i = 0; i < 3; i++) { await page.getByRole('button', { name: 'Unmount preview', exact: true }).click(); assert.deepEqual(await page.evaluate(() => ({ controllers: window.__ADMIN_COMPONENT_LAB().controllers, active: window.__ADMIN_COMPONENT_LAB().active })), { controllers: 0, active: 0 }); await page.getByRole('button', { name: 'Mount preview', exact: true }).click(); await preview.waitFor() }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  console.log('PASS normal, unavailable, initialization-failure, runtime reduced motion, repeated teardown; zero console/page errors or external requests')
} finally { await browser.close() }

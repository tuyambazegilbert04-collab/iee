// Production bundle with VITE_ADMIN_ENABLED=true and no backend: honest signed-out administration, local fonts, no external requests.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.ADMIN_PRODUCTION_URL || 'http://127.0.0.1:5187'
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true }), problems = [], requests = []
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()) })
  page.on('request', r => { requests.push(r.url()); if (r.url().startsWith('http') && new URL(r.url()).origin !== base) problems.push(`external ${r.url()}`) })
  for (const path of ['/admin', '/admin/people', '/admin/system/settings']) {
    await page.goto(base + path); await page.getByRole('heading', { name: 'Sign in required' }).waitFor()
    assert.equal(await page.getByText(/Synthetic|Sample /).count(), 0); assert.equal(await page.locator('.admin-lab-tools, .admin-workspace, table').count(), 0)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.getByRole('button', { name: 'Open navigation' }).click(); assert(await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).isDisabled())
  requests.length = 0; await page.goto(base + '/'); await page.locator('h1').first().waitFor(); await page.evaluate(() => document.fonts.ready)
  assert(await page.evaluate(() => [...document.fonts].some(f => f.family.includes('Open Sans') && f.status === 'loaded'))); assert(requests.some(u => /open-?sans.*woff2/i.test(u))); assert(!requests.some(u => /adminEntry|gsap/i.test(u)))
  await page.goto(base + '/__dev/admin'); await page.waitForTimeout(500); assert.equal(await page.locator('.admin-root, .admin-lab-tools').count(), 0)
  assert.deepEqual(problems.filter(p => !/__dev\/admin/.test(p)), [])
  console.log('PASS production administration is signed out, unlabelled as synthetic data, and requests nothing; public site uses local fonts; dev route absent')
} finally { await browser.close() }

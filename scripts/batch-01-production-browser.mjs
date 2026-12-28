// Production bundles with VITE_ADMIN_ENABLED=true: honest signed-out administration, local fonts, no external requests.
// The signed-out page depends on the build, so this script builds and checks both kinds itself and never uses the addresses in .env:
//   no backend: "Sign in required", because there is nothing to sign in to;
//   backend configured (an address where nothing listens): the "Sign in" form, which contacts nothing before it is submitted.
// Signing in and out needs a real backend: scripts/batch-03-live-browser.mjs covers that on the disposable local stack.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const backend = 'http://127.0.0.1:9', base = 'http://127.0.0.1:5187', temp = mkdtempSync(join(tmpdir(), 'ieee-admin-production-'))
const kinds = [
  { name: 'no backend', url: '', key: '', ready: page => page.getByRole('heading', { name: 'Sign in required' }).waitFor() },
  { name: 'backend configured', url: backend, key: 'synthetic-key', ready: async page => { await page.getByRole('heading', { level: 1, name: 'Sign in', exact: true }).waitFor(); await page.getByLabel(/^Email address/).waitFor(); await page.getByLabel(/^Password/).waitFor(); assert(await page.getByRole('button', { name: 'Sign in', exact: true }).isEnabled()) } },
]
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
try {
  for (const [index, kind] of kinds.entries()) {
    const outDir = join(temp, String(index)), problems = [], requests = []
    Object.assign(process.env, { VITE_ADMIN_ENABLED: 'true', VITE_PUBLIC_CONTENT_ENABLED: '', VITE_SUPABASE_URL: kind.url, VITE_SUPABASE_ANON_KEY: kind.key }); delete process.env.NODE_ENV
    await build({ logLevel: 'error', build: { outDir, emptyOutDir: true, reportCompressedSize: false } })
    const code = readdirSync(join(outDir, 'assets')).filter(f => f.endsWith('.js')).map(f => readFileSync(join(outDir, 'assets', f), 'utf8')).join('')
    assert(!/[a-z0-9]{20}\.supabase\.co/.test(code), 'The tested bundle must not hold a hosted address'); assert.equal(code.includes(backend), Boolean(kind.url), 'The bundle is the kind under test')
    const server = await preview({ logLevel: 'error', build: { outDir }, preview: { host: '127.0.0.1', port: 5187, strictPort: true } })
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); page.setDefaultTimeout(15000)
      page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()) })
      page.on('request', r => { requests.push(r.url()); if (r.url().startsWith('http') && new URL(r.url()).origin !== base) problems.push(`external ${r.url()}`) })
      for (const path of ['/admin', '/admin/people', '/admin/system/settings']) {
        await page.goto(base + path); await kind.ready(page)
        assert.equal(await page.getByText(/Synthetic|Sample /).count(), 0); assert.equal(await page.locator('.admin-lab-tools, .admin-workspace, table').count(), 0)
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      await page.getByRole('button', { name: 'Open navigation' }).click(); await page.getByRole('dialog').getByText('Not signed in').waitFor(); assert.equal(await page.getByRole('button', { name: 'Sign out' }).count(), 0, 'Nobody is signed in')
      requests.length = 0; await page.goto(base + '/'); await page.locator('h1').first().waitFor(); await page.evaluate(() => document.fonts.ready)
      assert(await page.evaluate(() => [...document.fonts].some(f => f.family.includes('Open Sans') && f.status === 'loaded'))); assert(requests.some(u => /open-?sans.*woff2/i.test(u))); assert(!requests.some(u => /adminEntry|gsap/i.test(u)))
      await page.goto(base + '/__dev/admin'); await page.waitForTimeout(500); assert.equal(await page.locator('.admin-root, .admin-lab-tools').count(), 0)
      assert.deepEqual(problems.filter(p => !/__dev\/admin/.test(p)), []); await page.close()
      console.log(`PASS production administration (${kind.name}) is signed out, unlabelled as synthetic data, and requests nothing; public site uses local fonts; dev route absent`)
    } finally { await server.close() }
  }
} finally { await browser.close(); rmSync(temp, { recursive: true, force: true }) }

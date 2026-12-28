import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
const server = await createServer({ cacheDir: '/tmp/ieee-admin-component-ssr-cache', server: { middlewareMode: true, ws: false, watch: null } })
try {
  const { can, canEnter, canForResource, hubs, safeReturnPath } = await server.ssrLoadModule('/src/admin/auth/access.ts')
  assert.equal(hubs.length, 7)
  const admin = { status: 'active', identity: 'test', displayName: 'Test staff', role: 'ADMIN', aal: 'aal1', permissions: ['system.manage', 'content.publish', 'events.manage'], hubs: hubs.map(h => h.id) }
  assert(!can(admin, 'content.publish')); assert(!canEnter(admin, 'system')); assert(can(admin, 'events.manage'))
  assert(can({ ...admin, aal: 'aal2' }, 'system.manage'))
  for (const role of ['ADMIN', 'APPROVER', 'EDITOR', 'COORDINATOR', 'VIEWER']) assert(!can({ ...admin, role, permissions: [], aal: 'aal2' }, 'system.manage'))
  for (const access of [{ status: 'resolving' }, { status: 'signed-out' }, { status: 'restricted' }]) assert(!canEnter(access, 'overview'))
  for (const path of ['//evil.invalid', 'https://evil.invalid', '/' + String.fromCharCode(92) + 'evil.invalid', '/admin' + String.fromCharCode(13,10) + 'x']) assert.equal(safeReturnPath(path), '/admin')
  assert.equal(safeReturnPath('/admin/events'), '/admin/events')
  const scoped = { ...admin, aal: 'aal2', permissions: ['attendance.override'], branchPermissions: [], resourceGrants: [{ kind: 'event', id: 'assigned', operations: ['attendance.override'] }] }
  assert(canForResource(scoped, 'attendance.override', 'event', 'assigned'))
  assert(!canForResource(scoped, 'attendance.override', 'event', 'forged'))
  assert(!canForResource({ ...scoped, resourceGrants: [] }, 'attendance.override', 'event', 'assigned'))
  assert(!canForResource({ ...scoped, aal: 'aal1' }, 'attendance.override', 'event', 'assigned'))
  assert(canForResource({ ...scoped, branchPermissions: ['attendance.override'] }, 'attendance.override', 'event', 'other'))
  console.log('PASS ADM-B04 pure permission, MFA, inactive/missing access and return-path boundaries')
  const { AdminShell } = await server.ssrLoadModule('/src/admin/shell/AdminShell.tsx')
  const { ResourceBoundary, AccessBoundary } = await server.ssrLoadModule('/src/admin/components/States.tsx')
  const { ReviewForm } = await server.ssrLoadModule('/src/admin/components/Forms.tsx')
  const router = createMemoryRouter([{ path: '*', element: createElement(AdminShell, { access: { ...admin, aal: 'aal2' } }, createElement(ReviewForm, { save: async () => {} })) }], { initialEntries: ['/admin'] })
  let html; try { html = renderToStaticMarkup(createElement(RouterProvider, { router })) } finally { router.dispose() }
  assert.equal((html.match(/<main/g) ?? []).length, 1); assert.equal((html.match(/<h1/g) ?? []).length, 1)
  for (const h of hubs) assert(html.includes(`href="/admin${h.suffix}"`))
  assert(html.includes('Skip to main content')); assert(html.includes('Review reason')); assert(html.includes('aria-describedby'))
  for (const status of ['unconfigured', 'loading', 'empty', 'error', 'populated']) {
    const markup = renderToStaticMarkup(createElement(ResourceBoundary, { status }, 'ACTUAL_RESULT_SENTINEL'))
    assert.equal(markup.includes('ACTUAL_RESULT_SENTINEL'), status === 'populated')
  }
  const restricted = renderToStaticMarkup(createElement(AccessBoundary, { access: { status: 'restricted' }, hub: 'overview' }, 'PRIVATE_SENTINEL'))
  assert(!restricted.includes('PRIVATE_SENTINEL'))
  console.log('PASS ADM-B01/B05/B06 SSR shell, seven links, labels, exclusive resource/access states')
  const pkg = JSON.parse(readFileSync('package.json')); assert.equal(pkg.dependencies.gsap, '3.15.1')
  const lock = JSON.parse(readFileSync('package-lock.json')); assert.equal(lock.packages['node_modules/gsap'].version, '3.15.1')
  const artifacts = readdirSync('dist/assets').filter(n => /\.(js|css)$/.test(n)).map(n => readFileSync('dist/assets/' + n, 'utf8')).join('\n')
  for (const marker of ['__dev/admin', '__ADMIN_COMPONENT_LAB', 'Synthetic fixture Alpha', 'admin-shell', 'gsapVersion', 'GSAP', 'Find a hub']) assert(!artifacts.includes(marker), `Development/admin code leaked: ${marker}`)
  execFileSync('git', ['diff', '--exit-code', 'c734dbf', '--', 'supabase', 'specimen/admin-concepts'], { stdio: 'pipe' })
  assert.equal(execFileSync('git', ['cat-file', '-t', 'visual-specimen-v1.0'], { encoding: 'utf8' }).trim(), 'tag')
  assert.equal(execFileSync('git', ['rev-parse', 'visual-specimen-v1.0'], { encoding: 'utf8' }).trim(), 'e055a2ec168927da075771a2ae518a0a74fb39b7')
  assert.equal(execFileSync('git', ['rev-parse', 'visual-specimen-v1.0^{}'], { encoding: 'utf8' }).trim(), '6d9b89a3b2850fe3c3176608c8396b6da760c7c1')
  execFileSync('git', ['diff', '--exit-code', 'visual-specimen-v1.0', '--', 'specimen/index.html', 'specimen/specimen.css'], { stdio: 'pipe' })
  for (const manifest of ['migrations', 'security-migrations', 'operational-migrations', 'remediation-0013', 'recovery-0014', 'completeness-0015']) execFileSync('sha256sum', ['--check', `supabase/${manifest}.sha256`], { stdio: 'pipe' })
  console.log('PASS ADM-B09/B10 production excludes dev routes/fixtures/admin/GSAP; exact dependency and accepted DB/specimen bytes preserved')
} finally { await server.close() }

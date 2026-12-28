// ADMIN-001 architecture gate: hub/RBAC contracts, source boundaries and the production module graph.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { build, createServer } from 'vite'
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : [])
const roles = ['ADMIN', 'APPROVER', 'EDITOR', 'COORDINATOR', 'VIEWER']

const sql = readFileSync('supabase/migrations/20261207000700_identity_authorization.sql', 'utf8')
const body = sql.slice(sql.indexOf('FUNCTION public.has_admin_permission'), sql.indexOf('FUNCTION public.can_access_scoped_resource'))
const granted = Object.fromEntries([...body.matchAll(/WHEN '([^']+)' THEN public\.current_active_role\(\)\s*(?:IN \(([^)]+)\)|='(\w+)')/g)].map(m => [m[1], (m[2] ?? m[3]).replace(/[' ]/g, '').split(',')]))
const mfa = [...body.match(/NOT IN \(([^)]+)\)/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])
assert.equal(Object.keys(granted).length, 15); assert.equal(mfa.length, 9)


const server = await createServer({ logLevel: 'error', cacheDir: '/tmp/ieee-admin-001-ssr-cache', server: { middlewareMode: true, ws: false, watch: null } })
try {
  const { can, hubs, rolePermissions } = await server.ssrLoadModule('/src/admin/auth/access.ts')
  assert.deepEqual(hubs.map(h => h.id), ['overview', 'website', 'events', 'forms', 'communications', 'people', 'system'])
  for (const role of roles) assert.deepEqual([...rolePermissions[role]].sort(), Object.keys(granted).filter(p => granted[p].includes(role)).sort(), `Role map drift: ${role}`)
  const access = { status: 'active', identity: 't', displayName: 'Test staff', role: 'ADMIN', aal: 'aal1', permissions: Object.keys(granted), hubs: hubs.map(h => h.id) }
  for (const p of Object.keys(granted)) { assert.equal(can(access, p), !mfa.includes(p), `MFA contract drift: ${p}`); assert(can({ ...access, aal: 'aal2' }, p)) }
  console.log('PASS seven hubs; 15 permissions and 9 aal2 operations match SQL; all five role maps equal the SQL grants')

  const { Overview } = await server.ssrLoadModule('/src/admin/screens/Overview.tsx')
  const render = props => { const router = createMemoryRouter([{ path: '*', element: createElement(Overview, { access, resource: { status: 'unconfigured', data: [], origin: 'synthetic' }, retry() {}, ...props }) }], { initialEntries: ['/admin'] }); try { return renderToStaticMarkup(createElement(RouterProvider, { router })) } finally { router.dispose() } }
  const signOut = html => [...html.matchAll(/<button[^>]*admin-signout[^>]*>/g)].map(m => m[0])
  assert.deepEqual(signOut(render({})).map(b => b.includes('disabled')), [true, true])
  assert.deepEqual(signOut(render({ onSignOut: async () => {} })).map(b => b.includes('disabled')), [false, false])
  assert(render({}).includes('href="/admin/website"')); assert(!render({}).includes('__dev'))
  assert(render({}).includes('Synthetic · no live records')); const live = render({ resource: { status: 'unconfigured', data: [], origin: 'live' } }); assert(live.includes('Live data source') && !live.includes('ynthetic'))
  console.log('PASS Overview is route-agnostic, labelled synthetic, and exposes sign-out in both rail and drawer')
} finally { await server.close() }

for (const f of files('src/admin')) {
  const s = readFileSync(f, 'utf8')
  for (const bad of ['__dev', '/dev/', 'lib/supabase', '@supabase', 'fetch(', 'localStorage', 'sessionStorage', 'import.meta.env', 'service_role']) assert(!s.includes(bad), `${f} crosses a boundary: ${bad}`)
}
for (const f of files('src').filter(f => !/^src\/(admin|dev)\//.test(f) && !['src/main.tsx', 'src/adminEntry.tsx'].includes(f))) assert(!/from\s+['"][^'"]*\/(admin|dev)\//.test(readFileSync(f, 'utf8')), `${f} imports administration/dev code`)
console.log('PASS src/admin has no dev, network, credential or browser-storage dependency; public code never imports it')

// Vite derives import.meta.env.DEV from NODE_ENV, and a dev server sets it process-wide; reset it around each build.
delete process.env.NODE_ENV
const modules = new Set()
const output = await build({ logLevel: 'error', build: { write: false, reportCompressedSize: false }, plugins: [{ name: 'graph', generateBundle(_, bundle) { for (const c of Object.values(bundle)) if (c.type === 'chunk') for (const id of Object.keys(c.modules)) modules.add(id) } }] })
assert(modules.size > 50, 'Module graph was not captured')
const leaked = [...modules].filter(id => ['src/admin/', 'src/dev/', 'node_modules/gsap/'].some(d => id.startsWith(resolve(d) + '/')))
assert.deepEqual(leaked, [])
for (const item of [output].flat().flatMap(o => o.output)) for (const marker of ['__dev/admin', 'admin-shell', 'Synthetic', '__ADMIN_COMPONENT_LAB']) assert(!String(item.code ?? item.source ?? '').includes(marker), `${item.fileName}: ${marker}`)
console.log(`PASS production graph (${modules.size} modules) contains no src/admin, src/dev or GSAP module`)
process.env.NODE_ENV = 'development'
await assert.rejects(build({ logLevel: 'silent', build: { write: false, reportCompressedSize: false } }), /Development-only code reached a build/)
delete process.env.NODE_ENV
console.log('PASS a build with NODE_ENV=development fails closed instead of shipping src/dev')

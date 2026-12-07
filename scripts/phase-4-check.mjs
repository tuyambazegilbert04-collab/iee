import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, matchRoutes, RouterProvider } from 'react-router'
import { createServer } from 'vite'

const groups = { a: ['/about','/leadership','/communities'], b: ['/events','/news','/gallery'], c: ['/projects','/research','/opportunities'], d: ['/membership','/resources','/contact'] }
const selected = process.env.PHASE4_GROUP ? [process.env.PHASE4_GROUP] : Object.keys(groups)
const server = await createServer({server:{middlewareMode:true,ws:false,watch:null}})
try {
  const { routes } = await server.ssrLoadModule('/src/app/routes.tsx')
  const rendered = new Map()
  for (const group of selected) {
    assert.ok(groups[group], 'Unknown milestone')
    for (const path of groups[group]) {
      const router = createMemoryRouter(routes,{initialEntries:[path]})
      let html
      try { html=renderToStaticMarkup(createElement(RouterProvider,{router})) } finally {router.dispose()}
      rendered.set(path,html)
      assert.match(html,new RegExp(`data-page-group="${group}"`),path)
      assert.equal((html.match(/<h1[ >]/g)??[]).length,1,path)
      assert.match(html,/aria-label="Breadcrumb"/)
      assert.match(html,/Designed &amp; developed by/)
      assert.doesNotMatch(html,/secretary[^"<>]*\.jpeg|treasurer[^"<>]*\.jpeg|vice(?:%20| )chairman\.png|Registration open|ShowMGAMarkeatbilityOptIn/)
      for (const tag of html.match(/<img\b[^>]*>/g)??[]) {
        assert.match(tag,/width="\d+"/);assert.match(tag,/height="\d+"/);assert.match(tag,/alt="[^"]+"/)
      }
      console.log(`PASS ${path} institutional content, shell, governance and image contracts`)
    }
  }
  const renderTarget=path=>{
    const router=createMemoryRouter(routes,{initialEntries:[path]})
    try{return renderToStaticMarkup(createElement(RouterProvider,{router}))}finally{router.dispose()}
  }
  for(const [path,html] of rendered) {
    for(const [,href] of html.matchAll(/<a\b[^>]*href="(\/[^"]*)"/g)) {
      if(href.startsWith('/src/GALLERY/')&&href.endsWith('.jpg')) {
        assert.ok(existsSync(resolve(process.cwd(),decodeURIComponent(href.slice(1)))),`Missing original photo: ${href}`)
        continue
      }
      assert.notEqual(matchRoutes(routes,href)?.at(-1)?.route.path,'*',`${path}: ${href}`)
      const [target,fragment]=href.split('#')
      if(fragment)assert.ok(renderTarget(target).includes(`id="${fragment}"`),`${path}: missing ${href}`)
    }
  }
  if(!process.env.PHASE4_GROUP) {
    for(const path of ['/privacy','/terms','/search','/phase-four-missing']) {
      const html=renderTarget(path)
      assert.equal((html.match(/<h1[ >]/g)??[]).length,1)
      assert.match(html,/<footer/)
    }
    for(const path of ['/events','/news','/gallery','/opportunities','/resources']) {
      assert.match(renderTarget(path+'?q=not-a-real-result'),/No matching items/)
      assert.match(renderTarget(path+'?category=unknown-category'),/No matching items/)
    }
    console.log('PASS all interior link/fragment destinations, notices, search, 404 and empty filter states')
  }
  if(rendered.has('/about')) {
    const html=rendered.get('/about')
    assert.match(html,/Website Design &amp; Development/)
    assert.match(html,/gilbert-tuyambaze-light/)
    const card=html.match(/<article[^>]*developer-card[\s\S]*?<\/article>/)[0]
    assert.equal((card.match(/<a\b/g)??[]).length,1)
    assert.doesNotMatch(card,/<button\b/)
    assert.match(card,/https:\/\/tuyambaze-gilbert\.vercel\.app\//)
    assert.equal((rendered.get('/leadership').match(/Official Portrait Pending/g)??[]).length,3)
    assert.equal((rendered.get('/leadership').match(/Officer Name Pending Verification/g)??[]).length,6)
    assert.match(rendered.get('/communities'),/No confirmed local chapters listed/)
    assert.match(rendered.get('/communities'),/No confirmed local affinity groups listed/)
  }
  if(rendered.has('/events')) {
    for(const id of ['techx','zipline','campus-forums']) {
      assert.ok(rendered.get('/events').includes(`id="${id}"`))
      assert.ok(rendered.get('/news').includes(`id="${id}"`))
    }
    assert.match(rendered.get('/events'),/No upcoming events/)
  }
  if(rendered.has('/projects')) assert.match(rendered.get('/projects'),/No verified project records/)
  if(rendered.has('/contact')) {
    assert.doesNotMatch(rendered.get('/contact'),/<form\b|mailto:ieeeursb/)
    const {ieeeLinks,resourcePath}=await server.ssrLoadModule('/src/app/content.ts')
    for(const link of ieeeLinks) assert.ok(rendered.get('/resources').includes(`id="${resourcePath(link.href).split('#')[1]}"`))
  }
} finally { await server.close() }

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const groups={a:['/about','/leadership','/communities'],b:['/events','/news','/gallery'],c:['/projects','/research','/opportunities'],d:['/membership','/resources','/contact']}
const selected=process.env.PHASE4_GROUP?[process.env.PHASE4_GROUP]:Object.keys(groups)
const base=process.env.BRANCH_TEST_URL||'http://127.0.0.1:5174'
const screenshots=process.env.PHASE4_SCREENSHOT_DIR||'/tmp/iee-phase4-screenshots'
mkdirSync(screenshots,{recursive:true})
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})})
try {
  const page=await browser.newPage()
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  for(const group of selected) {
    assert.ok(groups[group])
    for(const width of [320,390,640,768,1024,1440,1920]) {
      await page.setViewportSize({width,height:900})
      for(const route of groups[group]) {
        await page.goto(base+route,{waitUntil:'networkidle'})
        assert.equal(await page.locator('h1').count(),1)
        assert.equal(await page.getByRole('navigation',{name:'Breadcrumb'}).count(),1)
        assert.equal(await page.getByRole('contentinfo').count(),1)
        await page.evaluate(async()=>{
          for(let y=0;y<=document.body.scrollHeight;y+=800){scrollTo(0,y);await new Promise(r=>setTimeout(r,15))}
          await Promise.all([...document.images].map(img=>img.decode()))
        })
        const metrics=await page.evaluate(()=>({width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,scale:visualViewport.scale,broken:[...document.images].filter(img=>!img.complete||!img.naturalWidth).length}))
        assert.equal(metrics.width,width);assert.equal(metrics.scale,1);assert.ok(metrics.scroll<=metrics.client,`${route} ${width}: ${JSON.stringify(metrics)}`);assert.equal(metrics.broken,0)
        if(width===390||width===1440){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:`${screenshots}/${route.slice(1)}-${width}.png`,fullPage:true})}
      }
      console.log(`PASS group ${group.toUpperCase()} ${width}px: three routes, images, landmarks and no overflow`)
    }
  }
  if(selected.includes('a')) {
    await page.goto(base+'/about')
    const card=page.locator('.developer-card__link');await card.scrollIntoViewIfNeeded();await page.keyboard.press('Tab');await card.focus()
    assert.equal(await card.getAttribute('href'),'https://tuyambaze-gilbert.vercel.app/')
    assert.equal(await card.locator('a,button,input').count(),0)
    assert.equal(await card.evaluate(el=>getComputedStyle(el).outlineStyle),'solid')
    await page.getByRole('link',{name:'Meet the leadership structure'}).click()
    await page.waitForURL('**/leadership');await page.waitForFunction(()=>document.activeElement.id==='main-content')
  }
  if(selected.includes('b')||selected.includes('c')||selected.includes('d')) {
    const filterRoutes=[...(selected.includes('b')?groups.b:[]),...(selected.includes('c')?['/opportunities']:[]),...(selected.includes('d')?['/resources']:[])]
    for(const route of filterRoutes) {
      await page.goto(base+route)
      const input=page.getByRole('searchbox',{name:'Search this collection'})
      await input.fill('unmatched-zzzz');await input.press('Enter')
      await page.getByText('No matching items',{exact:true}).waitFor()
      await page.getByRole('button',{name:'Reset filters'}).click()
      await page.waitForFunction(()=>document.querySelector('[data-list-count]')?.textContent.startsWith('0')===false)
      const select=page.getByLabel('Category',{exact:true});const options=await select.locator('option').allTextContents()
      if(options.length>1){await select.selectOption({label:options[1]});await page.getByRole('button',{name:'Apply filters'}).click();assert.equal(new URL(page.url()).searchParams.get('category'),await select.inputValue())}
      await page.reload();assert.ok(await input.isVisible())
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS Phase 4 keyboard, routing, filters and reload behavior')
} finally {await browser.close()}

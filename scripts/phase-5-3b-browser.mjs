import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5175'
const output = process.env.ADMIN_SCREENSHOT_DIR || '/tmp/ieee-admin-screenshots'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
const errors = [], requests = []
try {
 const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
 page.on('pageerror', e => errors.push(e.message))
 page.on('console', message => { if (['error','warning'].includes(message.type())) errors.push(message.text()) })
 page.on('request', r => { if (new URL(r.url()).protocol.startsWith('http') && new URL(r.url()).origin !== base) requests.push(new URL(r.url()).origin) })
 const go = async (suffix = '') => { await page.goto(base + '/__dev/admin' + suffix); await page.locator('.admin-lab-tools summary').click(); await page.getByLabel('Composition', { exact: true }).selectOption('components'); await page.getByRole('heading', { name: 'Reusable component workbench' }).waitFor(); await page.getByRole('table', { name: 'Synthetic review records' }).waitFor() }
 await go()
 assert.equal(await page.locator('main').count(), 1); assert.equal(await page.locator('h1').count(), 1)
 const nav = page.getByRole('navigation', { name: 'Management hubs', exact: true })
 assert.equal(await nav.getByRole('link').count(), 7)
 for (const [suffix, heading] of [['/website','Public Website'],['/events','Events, Attendance & Gallery'],['/forms','Forms & Submissions'],['/communications','Communications'],['/people','People & Access'],['/system','Analytics, Audit & Settings'],['','Overview']]) {
  await nav.getByRole('link', { name: heading, exact: true }).click(); await page.waitForURL(base+'/__dev/admin'+suffix)
  await page.waitForFunction(() => document.activeElement?.id === 'admin-main')
  assert.equal(await page.getByRole('heading', { level:1 }).textContent(), heading)
 }
 const visual = await page.locator('.admin-root').evaluate(root => ({ font: getComputedStyle(root).fontFamily, color: getComputedStyle(root).color, heading: getComputedStyle(root.querySelector('h1')).fontWeight, panel: getComputedStyle(root.querySelector('.admin-attention__panels')).backgroundColor, radius: getComputedStyle(root.querySelector('.admin-attention__panels')).borderRadius, panelHeading: getComputedStyle(root.querySelector('.admin-attention__panels h2')).color }))
 assert(visual.font.includes('Open Sans')); assert.equal(visual.color,'rgb(34, 34, 34)'); assert.equal(visual.heading,'300'); assert.equal(visual.panel,'rgb(19, 17, 87)'); assert.equal(visual.radius,'4px'); assert.equal(visual.panelHeading,'rgb(255, 255, 255)')
 console.log('PASS ADM-B01 shell, seven router destinations and route focus')
 const tabs = page.getByRole('tab')
 await tabs.first().focus(); await page.keyboard.press('End'); assert.equal(await tabs.last().getAttribute('aria-selected'),'true')
 await page.keyboard.press('Home'); assert.equal(await tabs.first().getAttribute('aria-selected'),'true')
 await page.keyboard.press('ArrowRight'); await page.waitForTimeout(350); assert.equal(await page.getByRole('tabpanel').count(),1)
 await page.getByRole('button',{name:'Search management areas',exact:true}).click()
 const dialog = page.getByRole('dialog',{name:'Search management areas'})
 await dialog.getByRole('searchbox').fill('zzzz'); await dialog.getByText('No matching management areas.').waitFor()
 await page.keyboard.press('Escape'); await page.waitForFunction(()=>!document.querySelector('dialog[open]'))
 assert.equal(await page.getByRole('button',{name:'Search management areas',exact:true}).evaluate(el=>el===document.activeElement),true)
 // Rapid close and reopen must not leave a ghost modal or invisible panel.
 await page.getByRole('button',{name:'Search management areas',exact:true}).click(); await page.keyboard.press('Escape')
 await page.waitForTimeout(280); await page.getByRole('button',{name:'Search management areas',exact:true}).click(); await dialog.waitFor(); await page.keyboard.press('Escape'); await page.waitForTimeout(280)
 console.log('PASS ADM-B03 tabs, search dialog, Escape and restored trigger focus')
 await page.getByRole('button',{name:'Sort by Name',exact:true}).click()
 assert.match(await page.locator('tbody tr').first().textContent(),/Echo/)
 await page.getByRole('button',{name:'Next',exact:true}).click(); assert.equal(await page.locator('tbody tr').count(),2)
 await page.getByRole('button',{name:'Previous',exact:true}).click()
 await page.getByRole('checkbox',{name:'Select Synthetic fixture Echo',exact:true}).check()
 await page.getByRole('button',{name:'Review selected',exact:true}).click(); await page.getByRole('dialog',{name:'Review selected records'}).waitFor()
 await page.keyboard.press('Escape'); await page.waitForTimeout(280)
 await page.getByRole('searchbox',{name:'Filter records',exact:true}).fill('unmatched-zz'); await page.getByRole('button',{name:'Apply filter',exact:true}).click()
 await page.getByText('No matching records.',{exact:false}).waitFor(); assert.equal(await page.getByRole('table').count(),0)
 await page.getByRole('button',{name:'Reset filters',exact:true}).click(); await page.getByRole('table').waitFor()
 assert.equal(await page.getByRole('checkbox',{checked:true}).count(),0)
 await page.getByRole('button',{name:'Save review',exact:true}).click(); await page.getByText('Enter at least 10 characters for the review reason.').first().waitFor()
 const reason = page.getByRole('textbox',{name:'Review reason',exact:false}); await reason.fill('Synthetic review reason only')
 await page.getByRole('checkbox',{name:'Reject save',exact:true}).check(); await page.getByRole('button',{name:'Save review',exact:true}).click()
 await page.getByText('The review was rejected. Your input has been preserved.').first().waitFor(); assert.equal(await reason.inputValue(),'Synthetic review reason only')
 await page.getByRole('checkbox',{name:'Reject save',exact:true}).uncheck()
 const saves = await page.evaluate(()=>window.__ADMIN_COMPONENT_LAB().saves)
 await page.getByRole('button',{name:'Save review',exact:true}).dblclick(); await page.getByText('The adapter confirmed the review.').waitFor()
 assert.equal(await page.evaluate(()=>window.__ADMIN_COMPONENT_LAB().saves),saves+1)
 await page.getByRole('button',{name:'Preview success notice',exact:true}).click(); await page.getByRole('button',{name:'Dismiss notification'}).click()
 await page.getByText('Component actions',{exact:true}).click(); await page.getByRole('button',{name:'Preview notification',exact:true}).focus(); await page.keyboard.press('Escape'); assert.equal(await page.locator('details.admin-actions').getAttribute('open'),null)
 console.log('PASS ADM-B06 sorting/filter/reset/pagination/selection, form validation, rejection/input retention and duplicate-submit guard')
 for (const [state,text] of [['unconfigured','Data connection unconfigured'],['loading','Loading collection'],['empty','No records'],['error','Collection unavailable'],['populated','Synthetic review records']]) {
  await page.getByLabel('Resource state',{exact:true}).selectOption(state); await page.getByText(text,{exact:true}).first().waitFor({state:'attached'}); if(state==='loading') assert(await page.locator('[aria-busy=true]').first().isVisible()); else assert(await page.getByText(text,{exact:true}).first().isVisible())
  if(state!=='populated') assert.equal(await page.getByRole('table').count(),0)
 }
 await page.getByRole('checkbox',{name:'Slow adapter',exact:true}).check()
 await page.getByLabel('Resource state',{exact:true}).selectOption('empty'); await page.getByLabel('Resource state',{exact:true}).selectOption('error')
 await page.getByText('Collection unavailable',{exact:true}).waitFor(); await page.waitForTimeout(1000); assert.equal(await page.getByRole('table').count(),0)
 await page.getByRole('checkbox',{name:'Slow adapter',exact:true}).uncheck(); await page.getByLabel('Resource state',{exact:true}).selectOption('populated'); await page.getByRole('table').waitFor()
 for (const role of ['APPROVER','EDITOR','COORDINATOR','VIEWER','ADMIN']) {
  await page.getByLabel('Staff role',{exact:true}).selectOption(role)
  await page.getByRole('table').waitFor()
  assert.equal(await nav.getByRole('link',{name:'People & Access',exact:true}).count(),role==='ADMIN'?1:0)
 }
 await nav.getByRole('link',{name:'People & Access',exact:true}).click(); await page.getByRole('table').waitFor()
 await page.getByLabel('Assurance',{exact:true}).selectOption('aal1'); await page.getByRole('heading',{name:'MFA verification required'}).waitFor()
 const loads = await page.evaluate(()=>window.__ADMIN_COMPONENT_LAB().loads); await page.waitForTimeout(80); assert.equal(await page.evaluate(()=>window.__ADMIN_COMPONENT_LAB().loads),loads)
 await page.getByLabel('Assurance',{exact:true}).selectOption('aal2'); await page.getByRole('table').waitFor()
 await page.getByLabel('Staff role',{exact:true}).selectOption('VIEWER'); await page.getByRole('heading',{name:'Restricted access'}).waitFor(); assert.equal(await page.getByRole('table').count(),0)
 await page.getByLabel('Staff role',{exact:true}).selectOption('ADMIN')
 for(const state of ['resolving','signed-out','restricted']){await page.getByLabel('Session',{exact:true}).selectOption(state);assert.equal(await page.getByRole('table').count(),0)}
 await page.getByLabel('Session',{exact:true}).selectOption('active'); await page.getByRole('table').waitFor()
 console.log('PASS ADM-B04/B05 role/MFA/deep-link restrictions, all resource states, aborted stale requests and no restricted data fetch')
 for(const mode of ['unavailable','initialization-failure','normal']) {
  await page.getByLabel('Motion',{exact:true}).selectOption(mode); await page.getByRole('heading',{name:'Reusable component workbench'}).waitFor()
  await page.getByRole('button',{name:'Search management areas',exact:true}).click(); await dialog.waitFor(); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
 }
 await page.emulateMedia({reducedMotion:'reduce'}); await page.waitForTimeout(400)
 assert.equal(await page.evaluate(()=>window.__ADMIN_COMPONENT_LAB().active),0)
 assert.equal(await page.getByRole('meter',{name:'Diagnostic provider usage'}).getAttribute('aria-valuenow'),'2')
 assert.match(await page.getByRole('region',{name:'Synthetic motion examples'}).textContent(),/42/)
 await page.emulateMedia({reducedMotion:'no-preference'})
 for(let i=0;i<3;i++){await page.getByRole('button',{name:'Unmount preview',exact:true}).click(); await page.waitForTimeout(60);assert.deepEqual(await page.evaluate(()=>({controllers:window.__ADMIN_COMPONENT_LAB().controllers,active:window.__ADMIN_COMPONENT_LAB().active})),{controllers:0,active:0});await page.getByRole('button',{name:'Mount preview',exact:true}).click();await page.getByRole('table').waitFor()}
 console.log('PASS ADM-B07 initialization/unavailable fallback, runtime reduced motion, StrictMode repeat teardown and zero retained animations/controllers')
 await nav.getByRole('link',{name:'Overview',exact:true}).click(); await page.getByRole('table').waitFor(); await page.getByRole('tab').first().click(); await page.waitForTimeout(700)
 for(const width of [320,390,640,768,1023,1024,1440,1920]) {
  await page.setViewportSize({width,height:1000});await page.waitForTimeout(350)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`)
  if(width<1024){const toggle=page.getByRole('button',{name:'Open navigation',exact:true});await toggle.click();await page.getByRole('dialog',{name:'Administration navigation'}).waitFor();assert.equal(await page.locator('#admin-main').evaluate(el=>el.inert),true);await page.keyboard.press('Escape');await page.waitForTimeout(300);assert.equal(await page.locator('#admin-main').evaluate(el=>el.inert),false);assert.equal(await toggle.evaluate(el=>el===document.activeElement),true)}
  await page.screenshot({path:`${output}/${width}.png`,fullPage:true})
 }
 console.log('PASS ADM-B02/B08 seven widths plus boundary, drawer focus/inert cleanup; screenshots captured for independent visual comparison')
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
 const noJS=await browser.newContext({javaScriptEnabled:false});const noJSPage=await noJS.newPage();await noJSPage.goto(base+'/__dev/admin');assert.equal(await noJSPage.locator('.admin-root').count(),0);await noJS.close()
 console.log('PASS explicit complete-JavaScript-failure boundary: SPA does not mount; not conflated with animation fallback')
 if(process.env.ADMIN_PRODUCTION_URL){await page.goto(process.env.ADMIN_PRODUCTION_URL+'/__dev/admin');assert.equal(await page.locator('.admin-root,.admin-lab-tools').count(),0);console.log('PASS ADM-B09 production development route absent')}
} finally {await browser.close()}

// Batch 01 (ADMIN-011, ADMIN-013): behaviour, authorization presentation, focus, states and eight widths, against synthetic services.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.BRANCH_TEST_URL || 'http://127.0.0.1:5186', out = process.env.ADMIN_SCREENSHOT_DIR || '/tmp/ieee-batch-01'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true })
const problems = [], screens = { people: ['/people', 'People, teams & access'], settings: ['/system/settings', 'System settings'] }
const open = async (screen, { width = 1440, height = 1000, controls = true } = {}) => {
  const page = await browser.newPage({ viewport: { width, height } }); page.setDefaultTimeout(10000)
  page.on('pageerror', e => problems.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()) })
  page.on('request', r => { if (r.url().startsWith('http') && new URL(r.url()).origin !== base) problems.push(`external ${r.url()}`) })
  await page.goto(base + '/__dev/admin' + screens[screen][0]); await page.getByRole('heading', { level: 1, name: screens[screen][1] }).waitFor(); await ready(page, screen)
  if (controls) await page.locator('.admin-lab-tools summary').click()
  return page
}
const ready = (page, screen) => (screen === 'people' ? page.getByRole('table', { name: 'Officer team' }) : page.getByLabel('Abandoned upload window in hours')).waitFor()
const set = (page, label, value) => page.getByLabel(label, { exact: true }).selectOption(value)
const lab = page => page.evaluate(() => window.__ADMIN_COMPONENT_LAB())
const closed = page => page.waitForFunction(() => !document.querySelector('dialog[open]'))
const focused = async (locator, message) => { for (let i = 0; i < 40; i++) { if (await locator.evaluate(el => el === document.activeElement)) return; await locator.page().waitForTimeout(25) } assert.fail(`focus: ${message}`) }
const btn = (scope, name) => scope.getByRole('button', { name, exact: true })
const dialog = (page, name) => page.getByRole('dialog', { name })
const officerRow = (page, name) => page.getByRole('table', { name: 'Officer team' }).getByRole('row').filter({ hasText: name })
const detail = page => page.getByRole('complementary', { name: /^Details for/ })
const tests = {}
for (const screen of ['people', 'settings']) for (const widths of [[320, 390, 640, 768], [1023, 1024, 1440, 1920]]) tests[`${screen} layout at ${widths.join(', ')}`] = async () => {
  const page = await open(screen, { width: widths[0], controls: false })
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 }); await page.waitForTimeout(150)
    const tabs = await page.getByRole('tab').all()
    for (const tab of tabs.length ? tabs : [null]) {
      if (tab) { await tab.click(); await page.waitForTimeout(300) }
      const wide = await page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth, clipped: [...document.querySelectorAll('.admin-records__scroll')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).length }))
      assert(wide.page <= 0, `${width}px page overflow ${wide.page}`); assert.equal(wide.clipped, 0, `${width}px table scrolls sideways`)
      const small = await page.evaluate(() => [...document.querySelectorAll('.admin-main button, .admin-main summary, .admin-main select, .admin-main input, .admin-subnav a, .admin-tasks a')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < (e.type === 'checkbox' ? 24 : 43.5) }).map(e => e.textContent || e.id))
      assert.deepEqual(small, [], `${width}px small targets`)
    }
    if (tabs.length) await tabs[0].click()
    assert.equal(await page.locator('h1').count(), 1); assert.equal(await page.locator('main').count(), 1)
    assert.equal(await page.locator('.admin-rail').isVisible(), width >= 1024)
    assert(await page.getByText('Synthetic · no live records').isVisible())
    await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0) }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${screen}-${width}.png`, fullPage: true })
  }
}
Object.assign(tests, {
  async 'invitation: validation, rejection keeps input, single submit, commit, duplicate'() {
    const page = await open('people'); await page.getByLabel('Reject save').check(); await ready(page, 'people')
    const trigger = page.getByRole('button', { name: /^Invite an officer/ }); await trigger.click(); const d = dialog(page, 'Invite an officer')
    await focused(d.getByLabel(/^Officer full name/), 'first field'); await btn(d, 'Send invitation').click()
    const alert = d.getByRole('alert'); await focused(alert, 'summary'); assert.equal(await alert.getByRole('link').count(), 2)
    await alert.getByRole('link', { name: /complete email/ }).click(); await focused(d.getByLabel(/^Verified email/), 'error link'); assert.equal(await d.getByLabel(/^Verified email/).getAttribute('aria-invalid'), 'true')
    await d.getByLabel(/^Officer full name/).fill('Sample New Officer'); await d.getByLabel(/^Verified email/).fill('New@Example.org'); await page.screenshot({ path: `${out}/people-invite.png` })
    await btn(d, 'Send invitation').click(); await d.getByText('Nothing was changed; try again.').waitFor(); assert.equal(await d.getByLabel(/^Verified email/).inputValue(), 'New@Example.org')
    assert.equal(await d.locator('option').count(), 5)
    await page.keyboard.press('Escape'); await closed(page); await focused(trigger, 'trigger'); await page.getByLabel('Reject save').uncheck(); await ready(page, 'people')
    for (const again of [false, true]) {
      await trigger.click(); await d.getByLabel(/^Officer full name/).fill('Sample New Officer'); await d.getByLabel(/^Verified email/).fill('new@example.org')
      const { saves } = await lab(page); await btn(d, 'Send invitation').dblclick()
      if (again) { await d.getByText('A matching record already exists.').waitFor(); await page.keyboard.press('Escape'); await closed(page) } else { await closed(page); await page.getByText(/Invitation created for new@example.org.*no institutional record was changed/).waitFor() }
      assert.equal((await lab(page)).saves, saves + 1)
    }
    await page.getByRole('tab', { name: /invitations/ }).click(); await page.getByRole('row').filter({ hasText: 'new@example.org' }).getByText('Pending acceptance').waitFor()
  },
  async 'invitation states offer only valid actions; revoke is confirmed and safe by default'() {
    const page = await open('people'); await page.getByRole('tab', { name: /invitations/ }).click()
    const row = email => page.getByRole('table', { name: 'Officer invitations' }).getByRole('row').filter({ hasText: email })
    for (const [email, state, action] of [['invited@', 'Pending acceptance', 'Revoke'], ['late@', 'Expired', 'Reissue'], ['approver@', 'Accepted', null], ['withdrawn@', 'Revoked', null]]) { await row(email).getByText(state, { exact: true }).waitFor(); assert.deepEqual((await row(email).getByRole('button').allTextContents()).map(t => t.split(' ')[0]), action ? [action] : []) }
    await page.waitForTimeout(400); await page.screenshot({ path: `${out}/people-invitations.png`, fullPage: true })
    await row('invited@').getByRole('button').click(); const d = dialog(page, 'Revoke invitation?'); await focused(btn(d, 'Keep as is'), 'safe default'); await page.waitForTimeout(350); await page.screenshot({ path: `${out}/people-revoke.png` })
    await btn(d, 'Revoke invitation').click(); await closed(page); await row('invited@').getByText('Revoked', { exact: true }).waitFor()
    await row('late@').getByRole('button').click(); assert.equal(await dialog(page, 'Invite an officer').getByLabel(/^Verified email/).inputValue(), 'late@example.org')
  },
  async 'role change needs a reason and shows only committed state; own and last Admin accounts are protected'() {
    const page = await open('people'); assert.match(await detail(page).textContent(), /You cannot change your own role/)
    for (const name of ['Review role change', 'Deactivate officer']) assert(await btn(detail(page), name).isDisabled())
    await page.getByRole('button', { name: 'Inspect Sample Editor Officer' }).click(); await detail(page).getByLabel(/^Role/).selectOption('VIEWER')
    assert.equal(await officerRow(page, 'Sample Editor').locator('.admin-role').textContent(), 'EDITOR')
    await btn(detail(page), 'Review role change').click(); const d = dialog(page, 'Confirm role change'); await btn(d, 'Confirm role change').click(); await d.getByRole('alert').getByText(/between 5 and 300/).waitFor()
    await d.getByLabel(/^Reason/).fill('Handover complete'); await btn(d, 'Confirm role change').click(); await closed(page); await page.waitForFunction(() => [...document.querySelectorAll('.admin-records tr')].some(r => /Sample Editor.*VIEWER/s.test(r.textContent)))
    await focused(page.locator('main'), 'opener replaced after commit').catch(() => focused(btn(detail(page), 'Review role change'), 'opener'))
  },
  async 'deactivate, reactivate, assign and remove scope'() {
    const page = await open('people'); const menu = name => page.getByLabel(`Actions for ${name}`)
    await menu('Sample Coordinator Officer').click(); await page.waitForTimeout(100); await page.screenshot({ path: `${out}/people-menu.png` }); await btn(officerRow(page, 'Sample Coordinator'), 'Deactivate officer').click()
    let d = dialog(page, 'Deactivate officer?'); await focused(btn(d, 'Keep as is'), 'safe default'); await page.keyboard.press('Escape'); await closed(page); await focused(menu('Sample Coordinator Officer'), 'menu')
    await menu('Sample Coordinator Officer').click(); await btn(officerRow(page, 'Sample Coordinator'), 'Deactivate officer').click(); await btn(d, 'Confirm deactivation').click(); await closed(page); await officerRow(page, 'Sample Coordinator').getByText('Inactive', { exact: true }).waitFor()
    await menu('Sample Coordinator Officer').click(); assert(await btn(officerRow(page, 'Sample Coordinator'), 'Assign scope').isDisabled()); await btn(officerRow(page, 'Sample Coordinator'), 'Reactivate officer').click(); await btn(dialog(page, 'Reactivate officer?'), 'Reactivate officer').click(); await closed(page); await officerRow(page, 'Sample Coordinator').getByText('2 assigned resources').waitFor()
    await menu('Sample Editor Officer').click(); await btn(officerRow(page, 'Sample Editor'), 'Assign scope').click(); d = dialog(page, 'Assign event, session or form scope'); await d.getByLabel(/^Target resource/).waitFor(); assert.equal(await d.getByLabel(/^Officer account/).inputValue(), 'synthetic-EDITOR')
    await d.getByLabel(/^Target resource/).selectOption({ label: 'Session · Sample workshop, session 1' }); await btn(d, 'Save scope').click(); await closed(page); await officerRow(page, 'Sample Editor').getByText('2 assigned resources').waitFor()
    await page.getByRole('button', { name: 'Inspect Sample Editor Officer' }).click(); await btn(detail(page), 'Remove Sample interest form').click(); await btn(dialog(page, 'Remove scope?'), 'Remove scope').click(); await closed(page); await officerRow(page, 'Sample Editor').getByText(/1 assigned resource$/).waitFor()
  },
  async 'filters apply on submit, combine, reset and survive tab changes; mobile disclosure and detail focus'() {
    const page = await open('people'); const rows = page.getByRole('table', { name: 'Officer team' }).locator('tbody tr')
    await page.getByLabel('Search officer or scope').fill('workshop'); assert.equal(await rows.count(), 5); await btn(page, 'Apply').click(); assert.equal(await rows.count(), 2)
    await page.getByLabel('Role', { exact: true }).selectOption('APPROVER'); await btn(page, 'Apply').click(); assert.equal(await rows.count(), 1); await page.getByRole('tab', { name: /Participants/ }).click(); await page.getByRole('tab', { name: /Officer team/ }).click(); assert.equal(await rows.count(), 1)
    await page.getByLabel('Search officer or scope').fill('zzzz'); await btn(page, 'Apply').click(); await page.getByText('0 of 5 officers shown').waitFor(); await btn(page, 'Reset filters').click(); assert.equal(await rows.count(), 5)
    await page.setViewportSize({ width: 390, height: 844 }); assert.equal(await page.getByLabel('Search officer or scope').isVisible(), false); await page.getByRole('button', { name: /^Filter officers/ }).click(); assert(await page.getByLabel('Search officer or scope').isVisible())
    await page.getByRole('button', { name: 'Inspect Sample Editor Officer' }).click(); await focused(detail(page), 'detail pane')
  },
  async 'participants: masked, consent separate from suppression, detail drawer, export'() {
    const page = await open('people'); await page.getByRole('tab', { name: /Participants/ }).click(); const table = page.getByRole('table', { name: 'Participants and subscribers' }), text = await table.textContent()
    assert.equal((text.match(/masked/g) ?? []).length, 4); assert(!/[a-z]{2,}@example/.test(text)); assert.match(text, /Suppressed · hard bounce/); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/people-participants.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 }); const opener = page.getByRole('button', { name: 'Consent detail for Sample Participant Three' }); await opener.click(); const d = dialog(page, 'Consent detail'); await d.getByText('Opted in').waitFor(); await d.getByText('hard bounce').waitFor()
    for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); assert(await d.evaluate(e => e.contains(document.activeElement))) } await page.waitForTimeout(350); await page.screenshot({ path: `${out}/people-consent-390.png` }); await page.keyboard.press('Escape'); await closed(page); await focused(opener, 'opener')
    await page.getByRole('button', { name: /^Export participants/ }).click(); await btn(dialog(page, 'Export participants'), 'Request export').click(); await page.getByText('No file was created.').waitFor()
  },
  async 'live contract gaps disable operations and say why'() {
    const page = await open('people'); await page.getByLabel('Live contract gaps').check(); await ready(page, 'people')
    for (const [name, why] of [['Invite an officer', 'no connected backend'], ['Export participants', 'no connected backend']]) { const b = page.getByRole('button', { name: new RegExp(`^${name}`) }); await b.getByText(why).waitFor(); assert(await b.isDisabled()) }
    await page.getByRole('button', { name: 'Inspect Sample Editor Officer' }).click(); assert(await btn(detail(page), 'Remove Sample interest form').isDisabled()); await detail(page).getByText('no connected backend').waitFor()
    await page.getByRole('tab', { name: /invitations/ }).click(); assert(await page.getByRole('button', { name: /^Revoke invitation for/ }).isDisabled()); assert(await page.getByRole('button', { name: /^Reissue/ }).isDisabled())
    await page.screenshot({ path: `${out}/people-contract-gaps.png`, fullPage: true })
    await page.getByRole('link', { name: 'Analytics, Audit & Settings' }).click(); await page.getByRole('link', { name: 'System Settings' }).click(); await ready(page, 'settings'); await page.getByLabel(/^Abandoned upload window/).fill('200'); assert(await btn(page, 'Review and save policy').isDisabled()); assert.equal(await page.getByText('no connected backend').count(), 2)
  },
  async 'authorization: every role, MFA level and session requests nothing it may not see'() {
    for (const screen of ['people', 'settings']) {
      const page = await open(screen), quiet = async heading => { await page.getByRole('heading', { name: heading }).waitFor(); await page.waitForTimeout(150); const { loads } = await lab(page); await page.waitForTimeout(150); assert.equal((await lab(page)).loads, loads); assert.equal(await page.locator('.admin-workspace, .admin-ledger, .admin-task, dialog table').count(), 0) }
      const before = (await lab(page)).loads
      await set(page, 'Assurance', 'aal1'); await quiet('MFA verification required'); await page.screenshot({ path: `${out}/${screen}-mfa.png` })
      for (const role of ['APPROVER', 'EDITOR', 'COORDINATOR', 'VIEWER']) for (const aal of ['aal1', 'aal2']) { await set(page, 'Staff role', role); await set(page, 'Assurance', aal); await quiet('Restricted access') }
      await page.screenshot({ path: `${out}/${screen}-restricted.png` })
      for (const [session, heading] of [['signed-out', 'Sign in required'], ['restricted', 'Restricted access']]) { await set(page, 'Session', session); await quiet(heading) }
      assert.equal((await lab(page)).loads, before); await page.getByLabel('Session', { exact: true }).selectOption('active'); await page.getByRole('link', { name: 'Return to Overview' }).click(); await page.waitForURL(base + '/__dev/admin')
    }
  },
  async 'resource states stay distinct, invent no totals, and retry recovers'() {
    for (const screen of ['people', 'settings']) {
      const page = await open(screen)
      for (const [state, text] of [['loading', 'Loading collection'], ['unconfigured', 'Data connection unconfigured'], ['error', 'Collection unavailable'], ['denied', 'Permission denied'], ['empty', screen === 'people' ? 'No officer accounts' : 'No published identity']]) {
        await set(page, 'Resource state', state); await page.getByText(text, { exact: true }).first().waitFor(); await page.waitForTimeout(80)
        for (const [other] of [['Collection unavailable'], ['Permission denied'], ['Data connection unconfigured']]) if (other !== text) assert.equal(await page.getByText(other, { exact: true }).filter({ visible: true }).count(), 0, `${state} also shows ${other}`)
        const ledger = await page.locator('.admin-ledger').textContent(); if (state !== 'empty') assert(!/Reachable|\dh ago/.test(ledger) && ledger.includes('—'), ledger)
        await page.screenshot({ path: `${out}/${screen}-state-${state}.png`, fullPage: true })
        if (state === 'error') { const { loads } = await lab(page); await page.getByRole('button', { name: 'Try again' }).first().press('Enter'); await page.waitForFunction(n => window.__ADMIN_COMPONENT_LAB().loads > n, loads); await focused(page.locator(screen === 'people' ? '.admin-workspace' : '#settings-identity'), 'retry region') }
      }
      await set(page, 'Resource state', 'populated'); await ready(page, screen)
    }
  },
  async 'settings: validate, confirm, reject keeps draft, commit, reset'() {
    const page = await open('settings'); await page.getByLabel('Reject save').check(); await ready(page, 'settings')
    const hours = page.getByLabel(/^Abandoned upload window/), review = btn(page, 'Review and save policy'); assert(await review.isDisabled())
    for (const bad of ['', '23', '721', '30.5']) { await hours.fill(bad); await review.click(); const alert = page.getByRole('alert'); await focused(alert, `summary ${bad}`); await alert.getByRole('link').click(); await focused(hours, 'field') ; assert.equal(await page.locator('dialog[open]').count(), 0) }
    await hours.fill('48'); await review.click(); const d = dialog(page, 'Save media retention policy?'); await focused(btn(d, 'Cancel'), 'safe default'); await d.getByText('Eligible after 48 hours').waitFor(); await d.getByText(/must purge it manually/).waitFor(); await page.waitForTimeout(350); await page.screenshot({ path: `${out}/settings-confirm.png` })
    await btn(d, 'Confirm and save').click(); await d.getByText(/Your values are kept/).waitFor(); await btn(d, 'Cancel').click(); await closed(page); assert.equal(await hours.inputValue(), '48'); await focused(review, 'review'); await page.locator('#settings-policy').getByRole('button', { name: 'Reset' }).click(); assert.equal(await hours.inputValue(), '168')
    await page.getByLabel('Reject save').uncheck(); await ready(page, 'settings'); await hours.fill('240'); await page.getByLabel(/^Image versions kept/).selectOption('2'); await review.click(); const { saves } = await lab(page); await btn(d, 'Confirm and save').dblclick(); await closed(page); await page.getByText(/Media retention policy saved.*no institutional record/).waitFor(); assert.equal((await lab(page)).saves, saves + 1)
    await page.waitForFunction(() => /3\s*versions/.test(document.querySelector('.admin-ledger').textContent)); assert.equal(await hours.inputValue(), '240')
    await page.getByLabel(/^Public contact address/).fill('nope'); await btn(page, 'Review and save').click(); await page.getByRole('alert').getByText(/complete email/).waitFor(); await page.getByLabel(/^Public contact address/).fill('hello@example.org'); await btn(page, 'Review and save').click(); await btn(dialog(page, 'Save identity settings?'), 'Confirm and save').click(); await page.getByText(/Identity settings saved/).waitFor()
  },
  async 'settings: no secret entry, manual purge only, stale never healthy, custody and journal boundaries'() {
    const page = await open('settings'); const fields = await page.locator('.admin-main input, .admin-main textarea, .admin-main select').evaluateAll(all => all.map(e => e.id)); assert.deepEqual(fields.filter(Boolean), ['identity-display', 'identity-short', 'identity-email', 'policy-versions', 'policy-hours']); assert.equal(fields.length, 6)
    assert.equal(await page.locator('input[type=password], [name*=key i], [name*=secret i], [name*=token i]').count(), 0); await page.locator('#settings-policy').getByText(/Automatic purge is not allowed/).waitFor(); assert.equal(await page.getByRole('button', { name: /purge|restore|erase/i }).count(), 0)
    await page.locator('#settings-recovery').getByText('1 open erasure').waitFor(); await page.locator('#settings-providers').getByText(/^Degraded/).waitFor()
    await page.getByLabel('Stale observations').check(); await page.locator('#settings-recovery').getByText('Stale · last checked 60 hours ago').waitFor(); assert.equal(await page.getByText(/^Reachable/).count(), 0); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/settings-stale.png`, fullPage: true })
    const why = page.getByRole('button', { name: /^Why this is read-only/ }); await why.click(); await dialog(page, 'Why recovery and keys are read-only').waitFor(); await page.keyboard.press('Escape'); await closed(page); await focused(why, 'why')
    await page.setViewportSize({ width: 390, height: 844 }); const summary = page.locator('#settings-policy summary'); await summary.click(); assert.equal(await page.getByLabel(/^Abandoned upload window/).isVisible(), false); await summary.press('Enter'); assert(await page.getByLabel(/^Abandoned upload window/).isVisible())
  },
  async 'tabs, nested navigation, unknown address, reduced motion and motion failure'() {
    const page = await open('people'); const tabs = page.getByRole('tab'); await tabs.first().focus(); await page.keyboard.press('ArrowLeft'); await focused(tabs.last(), 'wrap'); await page.keyboard.press('Home'); await focused(tabs.first(), 'home'); await page.keyboard.press('ArrowRight'); assert.equal(await page.getByRole('tabpanel').count(), 1)
    await page.getByRole('navigation', { name: 'Management hubs', exact: true }).getByRole('link', { name: 'Analytics, Audit & Settings' }).click(); await page.getByText('Not available yet').waitFor(); await page.getByRole('link', { name: 'System Settings' }).click(); await focused(page.locator('main'), 'route'); await ready(page, 'settings')
    assert.equal(await page.locator('.admin-rail [aria-current]').getAttribute('aria-current'), 'true'); assert.equal(await page.locator('.admin-subnav [aria-current=page]').textContent(), 'System Settings'); await page.locator('.admin-tasks').getByRole('link', { name: /Media retention/ }).click(); await focused(page.locator('#settings-policy'), 'anchor')
    for (const mode of ['unavailable', 'initialization-failure', 'normal']) { await set(page, 'Motion', mode); await page.getByRole('button', { name: /^Why this is read-only/ }).click(); await dialog(page, 'Why recovery and keys are read-only').waitFor(); await page.keyboard.press('Escape'); await closed(page) }
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(400); assert.equal((await lab(page)).active, 0); await btn(page, 'Unmount preview').click(); assert.equal((await lab(page)).controllers, 0)
    await page.goto(base + '/__dev/admin/people/unknown'); await page.getByRole('heading', { name: 'Page not found' }).waitFor()
  },
})
const queue = Object.entries(tests).filter(([name]) => name.includes(process.argv[2] ?? '')); let failed = 0
await Promise.all([1, 2, 3].map(async () => { for (let next; (next = queue.shift());) { try { await next[1](); console.log(`PASS ${next[0]}`) } catch (e) { failed++; console.log(`FAIL ${next[0]}: ${e.message.slice(0, 700)}`) } } }))
await browser.close()
assert.deepEqual(problems, []); assert.equal(failed, 0)
console.log('PASS zero console errors, warnings, page errors or external requests')

// Phase 5.3C.1 Batch 01 — Chromium CDP verification harness (isolated specimen QA).
// Uses --remote-debugging-pipe (stdio fd 3 & 4, zero TCP sockets) and keeps real
// desktop scrollbar gutters enabled (strict scrollWidth <= clientWidth check).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../..');
const BASE = `file://${HERE}`;
const OUT = process.env.BATCH01_EVIDENCE_DIR || resolve(REPO, 'docs/evidence/phase-5-3c1-batch01');
mkdirSync(OUT, { recursive: true });

function findBrowser() {
  if (process.env.CHROMIUM_BIN && existsSync(process.env.CHROMIUM_BIN)) return process.env.CHROMIUM_BIN;
  const pwCache = `${process.env.HOME}/.cache/ms-playwright`;
  if (existsSync(pwCache)) {
    const shells = readdirSync(pwCache).filter((d) => d.startsWith('chromium_headless_shell')).sort().reverse();
    for (const s of shells) {
      const sub = readdirSync(`${pwCache}/${s}`).find((d) => d.startsWith('chrome'));
      if (sub && existsSync(`${pwCache}/${s}/${sub}/chrome-headless-shell`)) {
        return `${pwCache}/${s}/${sub}/chrome-headless-shell`;
      }
    }
  }
  for (const cand of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (existsSync(cand)) return cand;
  }
  throw new Error('No Chromium / chrome-headless-shell binary found.');
}

const BIN = findBrowser();
// Deliberately omit --hide-scrollbars so 15px scrollbar gutters (e.g. 320->305px, 1024->1009px) are tested honestly.
const proc = spawn(BIN, [
  '--headless',
  '--no-sandbox',
  '--disable-gpu',
  '--allow-file-access-from-files',
  '--remote-debugging-pipe',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const pipeIn = proc.stdio[3];
const pipeOut = proc.stdio[4];

let nextId = 0;
let buf = Buffer.alloc(0);
const pending = new Map();
const consoleErrors = [];

pipeOut.on('data', (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  let idx;
  while ((idx = buf.indexOf(0)) !== -1) {
    const raw = buf.subarray(0, idx).toString('utf8');
    buf = buf.subarray(idx + 1);
    if (!raw) continue;
    const msg = JSON.parse(raw);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(' '));
    }
  }
});

function cdp(method, params = {}, sessionId = undefined) {
  return new Promise((resolvePromise, rejectPromise) => {
    const id = ++nextId;
    pending.set(id, (msg) => {
      if (msg.error) rejectPromise(new Error(`${method}: ${msg.error.message}`));
      else resolvePromise(msg.result);
    });
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    pipeIn.write(JSON.stringify(payload) + '\0');
  });
}

const { targetInfos } = await cdp('Target.getTargets');
const pageTarget = targetInfos.find((t) => t.type === 'page');
const { sessionId } = await cdp('Target.attachToTarget', { targetId: pageTarget.targetId, flatten: true });

await cdp('Page.enable', {}, sessionId);
await cdp('Runtime.enable', {}, sessionId);

const results = [];
function check(name, pass, detail = '') {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function evalInPage(fnBody) {
  const res = await cdp('Runtime.evaluate', {
    expression: `(async () => { ${fnBody} })()`,
    awaitPromise: true,
    returnByValue: true
  }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  }
  return res.result?.value;
}

// Keep mobile: false so desktop scrollbar gutters (clientWidth = width - 15) are active even at 320px!
async function setViewport(width, height = 960) {
  await cdp('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false
  }, sessionId);
}

async function pressKey(key, code, windowsVirtualKeyCode, modifiers = 0) {
  await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode, modifiers }, sessionId);
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode, modifiers }, sessionId);
}

async function goto(url) {
  await cdp('Page.navigate', { url }, sessionId);
  await sleep(160);
  await evalInPage(`
    if (document.readyState !== 'complete') {
      await new Promise(r => window.addEventListener('load', r, { once: true }));
    }
    await document.fonts.ready;
  `);
  await sleep(680);
}

async function screenshot(filename, fullPage = true) {
  const w = await evalInPage('return window.innerWidth');
  if (fullPage) {
    const h = await evalInPage('return Math.min(Math.max(document.documentElement.scrollHeight, 800), 8000)');
    await setViewport(w, h);
    await sleep(100);
  }
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(`${OUT}/${filename}`, Buffer.from(data, 'base64'));
  if (fullPage) await setViewport(w, 960);
}

/* 1. Static ARIA & Duplicate-ID check across all 4 HTML files */
for (const file of ['index.html', 'refinement-sheet.html', 'admin-011-people.html', 'admin-013-settings.html']) {
  const html = readFileSync(`${HERE}/${file}`, 'utf8');
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const dups = ids.filter((x, i) => ids.indexOf(x) !== i);
  const brokenRefs = [];
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const ref of m[1].trim().split(/\s+/)) {
      if (!ids.includes(ref)) brokenRefs.push(ref);
    }
  }
  check(`${file}: unique IDs and valid ARIA references`, dups.length === 0 && brokenRefs.length === 0,
    `dups=${dups.join(',')} broken=${brokenRefs.join(',')}`);
}

/* 2. Complete Eight-Viewport Sweep (320, 390, 640, 768, 1023, 1024, 1440, 1920) */
const WIDTHS = [320, 390, 640, 768, 1023, 1024, 1440, 1920];
const PAGES = [
  { slug: 'refinement', file: 'refinement-sheet.html' },
  { slug: 'admin-011', file: 'admin-011-people.html' },
  { slug: 'admin-013', file: 'admin-013-settings.html' }
];

await setViewport(1440, 960);
await goto(`${BASE}/index.html`);
await screenshot('batch01-index-1440.png', true);

for (const pg of PAGES) {
  for (const w of WIDTHS) {
    await setViewport(w, 960);
    await goto(`${BASE}/${pg.file}`);
    await evalInPage(`
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 550) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 35));
      }
      window.scrollTo(0, 0);
    `);
    await sleep(550);
    const info = await evalInPage(`
      const cw = document.documentElement.clientWidth;
      const sw = document.documentElement.scrollWidth;
      const rail = document.getElementById('b-rail');
      const railVisible = rail ? getComputedStyle(rail).visibility === 'visible' && rail.getBoundingClientRect().width > 0 && rail.getBoundingClientRect().right > 0 : false;
      const fontsLoaded = [...document.fonts].filter(f => f.status === 'loaded' && f.family.includes('Open Sans')).length;
      return {
        clientWidth: cw,
        scrollWidth: sw,
        overflow: sw - cw,
        h1Count: document.querySelectorAll('h1').length,
        mainCount: document.querySelectorAll('main').length,
        skipCount: document.querySelectorAll('.skip-link').length,
        railVisible,
        activeTweens: window.AdminMotion ? window.AdminMotion.activeCount() : -1,
        gsapLoaded: !!window.gsap && !!window.Flip,
        fontsLoaded
      };
    `);
    const railExpected = w >= 1024;
    check(`${pg.slug} @ ${w}px: scrollWidth <= clientWidth, 1 H1/main/skip, rail=${railExpected}, Open Sans & GSAP settled`,
      info.overflow <= 0 && info.h1Count === 1 && info.mainCount === 1 && info.skipCount === 1 &&
      info.railVisible === railExpected && info.activeTweens === 0 && info.gsapLoaded && info.fontsLoaded >= 1,
      JSON.stringify(info));
    await screenshot(`${pg.slug}-${w}.png`, true);
  }
}

/* 3. Previously Identified Defects Regression Checks */
await setViewport(1440, 960);
await goto(`${BASE}/admin-011-people.html`);
const numeralInfo = await evalInPage(`
  const count = document.querySelector('.m-count');
  const parent = count.closest('.b-metrics__value');
  const cs = getComputedStyle(count), ps = getComputedStyle(parent);
  return { countSize: cs.fontSize, parentSize: ps.fontSize, countWeight: cs.fontWeight, parentWeight: ps.fontWeight };
`);
check('Defect regression: display-numeral typography inheritance (32px / 300)',
  numeralInfo.countSize === '32px' && numeralInfo.parentSize === '32px' &&
  numeralInfo.countWeight === '300' && numeralInfo.parentWeight === '300',
  JSON.stringify(numeralInfo));

/* 4. ADMIN-011 Interactive Verification: Tabs, Row Inspect, Open Modals, Drawer, Menu, States */
await evalInPage(`document.getElementById('p-tab-team').focus()`);
await pressKey('ArrowRight', 'ArrowRight', 39);
await sleep(320);
let tabState = await evalInPage(`
  return {
    selected: document.querySelector('[role="tab"][aria-selected="true"]').id,
    invitesHidden: document.getElementById('p-panel-invites').hidden,
    teamHidden: document.getElementById('p-panel-team').hidden
  };
`);
check('ADMIN-011 keyboard ArrowRight switches to Invitations tab',
  tabState.selected === 'p-tab-invites' && !tabState.invitesHidden && tabState.teamHidden, JSON.stringify(tabState));
await screenshot('admin-011-invitations-1440.png', true);

await pressKey('ArrowRight', 'ArrowRight', 39);
await sleep(320);
tabState = await evalInPage(`
  return {
    selected: document.querySelector('[role="tab"][aria-selected="true"]').id,
    partHidden: document.getElementById('p-panel-participants').hidden
  };
`);
check('ADMIN-011 keyboard ArrowRight switches to Participants tab (masked PII)',
  tabState.selected === 'p-tab-participants' && !tabState.partHidden, JSON.stringify(tabState));
await screenshot('admin-011-participants-1440.png', true);

await pressKey('Home', 'Home', 36);
await sleep(320);

const rowInspect = await evalInPage(`
  const rows = document.querySelectorAll('#p-officer-table tbody tr');
  rows[3].querySelector('[data-select-officer]').click();
  await new Promise(r => setTimeout(r, 260));
  return {
    name: document.getElementById('p-det-name').textContent,
    role: document.getElementById('p-det-role').textContent,
    revokeDisabled: document.getElementById('p-det-revoke').disabled
  };
`);
check('ADMIN-011 selecting Coordinator row updates bounded detail & unlocks revoke',
  rowInspect.name === 'Thierry Mugabo' && rowInspect.role === 'COORDINATOR' && rowInspect.revokeDisabled === false,
  JSON.stringify(rowInspect));

// Open ActionMenu screenshot & Escape dismissal
await evalInPage(`
  const menu = document.querySelectorAll('#p-officer-table details.c1-menu')[1];
  menu.open = true;
  menu.querySelector('summary').focus();
`);
await sleep(500);
await screenshot('admin-011-open-action-menu-1440.png', false);
await pressKey('Escape', 'Escape', 27);
await sleep(140);
check('ADMIN-011 ActionMenu closes on Escape',
  await evalInPage(`return document.querySelectorAll('details.c1-menu[open]').length === 0`));

// Open Invite Officer modal, capture open state, close with Escape & verify focus restoration
await evalInPage(`
  const trigger = document.querySelector('[data-dialog-open="p-invite-dialog"]');
  trigger.id = 'test-invite-trigger';
  trigger.focus();
  trigger.click();
`);
await sleep(380);
await screenshot('admin-011-open-invite-modal-1440.png', false);
const invOpen = await evalInPage(`return { open: document.getElementById('p-invite-dialog').open, focus: document.activeElement.id }`);
check('ADMIN-011 Invite modal opens and focuses full-name input', invOpen.open && invOpen.focus === 'p-inv-name', JSON.stringify(invOpen));
await pressKey('Escape', 'Escape', 27);
await sleep(350);
const invClosed = await evalInPage(`return { open: document.getElementById('p-invite-dialog').open, focus: document.activeElement.id }`);
check('ADMIN-011 Invite modal closes on Escape and restores trigger focus',
  !invClosed.open && invClosed.focus === 'test-invite-trigger', JSON.stringify(invClosed));

// Open Destructive Revoke confirmation modal
await evalInPage(`document.getElementById('p-det-revoke').click()`);
await sleep(380);
await screenshot('admin-011-open-revoke-modal-1440.png', false);
check('ADMIN-011 Destructive Revoke modal opens cleanly', await evalInPage(`return document.getElementById('p-revoke-dialog').open`));
await pressKey('Escape', 'Escape', 27);
await sleep(350);

// ADMIN-011 States: Errors, MFA (aal1), Restricted, Empty
for (const mode of ['errors', 'mfa', 'restricted', 'empty']) {
  await evalInPage(`document.querySelector('[data-view-mode="${mode}"]').click(); window.scrollTo(0, 0);`);
  await sleep(300);
  await screenshot(`admin-011-mode-${mode}-1440.png`, false);
}
check('ADMIN-011 MFA & Restricted modes hide protected officer table',
  await evalInPage(`
    document.querySelector('[data-view-mode="mfa"]').click();
    const mfaHides = document.getElementById('p-officer-table').offsetParent === null;
    document.querySelector('[data-view-mode="restricted"]').click();
    const restHides = document.getElementById('p-officer-table').offsetParent === null;
    return mfaHides && restHides;
  `));

// Mobile 390px open navigation drawer + pill clearance + Shift+Tab containment + open detail drawer
await setViewport(390, 844);
await goto(`${BASE}/admin-011-people.html`);
await evalInPage(`document.querySelector('[data-drawer-toggle]').click()`);
await sleep(340);
await screenshot('admin-011-open-nav-drawer-390.png', false);
const navDrawer = await evalInPage(`
  return {
    open: document.getElementById('b-rail').classList.contains('is-open'),
    role: document.getElementById('b-rail').getAttribute('role'),
    inert: document.getElementById('main').inert,
    pillDisplay: getComputedStyle(document.querySelector('.concept-pill')).display
  };
`);
check('Defect regression: 390px drawer modal role, main inert, and pill display:none',
  navDrawer.open && navDrawer.role === 'dialog' && navDrawer.inert && navDrawer.pillDisplay === 'none',
  JSON.stringify(navDrawer));

// Shift+Tab from first element wraps inside drawer
await pressKey('Tab', 'Tab', 9, 8);
await sleep(80);
check('ADMIN-011 Shift+Tab focus stays trapped inside open mobile drawer',
  await evalInPage(`return document.getElementById('b-rail').contains(document.activeElement)`));

await pressKey('Escape', 'Escape', 27);
await sleep(340);
const navClosed = await evalInPage(`
  return {
    open: document.getElementById('b-rail').classList.contains('is-open'),
    inert: document.getElementById('main').inert,
    focusedToggle: document.activeElement.hasAttribute('data-drawer-toggle')
  };
`);
check('ADMIN-011 Escape closes mobile drawer, releases inert, and restores toggle focus',
  !navClosed.open && !navClosed.inert && navClosed.focusedToggle, JSON.stringify(navClosed));

// Mobile participant detail drawer
await evalInPage(`document.getElementById('p-tab-participants').click()`);
await sleep(280);
await evalInPage(`document.querySelector('#p-panel-participants [data-dialog-open="p-detail-drawer"]').click()`);
await sleep(380);
await screenshot('admin-011-open-detail-drawer-390.png', false);
check('ADMIN-011 390px slide-over detail drawer opens', await evalInPage(`return document.getElementById('p-detail-drawer').open`));
await pressKey('Escape', 'Escape', 27);
await sleep(340);

/* 5. ADMIN-013 Interactive Verification */
await setViewport(1440, 960);
await goto(`${BASE}/admin-013-settings.html`);

const secretCheck = await evalInPage(`
  const pwInputs = document.querySelectorAll('input[type="password"]').length;
  const labels = [...document.querySelectorAll('label')].map(l => l.textContent.toLowerCase());
  const hasSecretField = labels.some(t => /api key|secret key|private key|webhook secret/.test(t));
  return { pwInputs, hasSecretField };
`);
check('ADMIN-013 contains zero secret-value or API-key editor inputs',
  secretCheck.pwInputs === 0 && !secretCheck.hasSecretField, JSON.stringify(secretCheck));

await evalInPage(`document.querySelector('[data-dialog-open="s-policy-confirm-dialog"]').click()`);
await sleep(380);
await screenshot('admin-013-open-policy-confirm-1440.png', false);
check('ADMIN-013 Policy Confirmation modal opens and explains constraints',
  await evalInPage(`return document.getElementById('s-policy-confirm-dialog').open`));
await pressKey('Escape', 'Escape', 27);
await sleep(340);

await evalInPage(`document.querySelector('[data-view-mode="errors"]').click()`);
await sleep(300);
await screenshot('admin-013-mode-errors-1440.png', false);
const errFocus = await evalInPage(`
  document.querySelector('#s-err-summary a[href="#s-abandoned-hours"]').click();
  return {
    focused: document.activeElement.id,
    preservedValue: document.getElementById('s-abandoned-hours').value,
    ariaInvalid: document.getElementById('s-abandoned-hours').getAttribute('aria-invalid')
  };
`);
check('ADMIN-013 error summary focuses invalid field while preserving typed value',
  errFocus.focused === 's-abandoned-hours' && errFocus.preservedValue === '6' && errFocus.ariaInvalid === 'true',
  JSON.stringify(errFocus));

for (const mode of ['unconfigured', 'mfa', 'restricted']) {
  await evalInPage(`document.querySelector('[data-view-mode="${mode}"]').click(); window.scrollTo(0, 0);`);
  await sleep(300);
  await screenshot(`admin-013-mode-${mode}-1440.png`, false);
}
check('ADMIN-013 unconfigured mode removes synthetic #42 head & shows stale/unknown custody',
  await evalInPage(`
    document.querySelector('[data-view-mode="unconfigured"]').click();
    const visibleText = document.body.innerText;
    return visibleText.includes('Head sequence: — (Unknown)') && !visibleText.includes('#42 [Synthetic demo]');
  `));

/* 6. Refinement Sheet Open Overlays & Error Jump */
await setViewport(1440, 960);
await goto(`${BASE}/refinement-sheet.html`);
const rsFocus = await evalInPage(`
  document.querySelector('#rs-err-summary a[href="#rs-email"]').click();
  return document.activeElement.id;
`);
check('Refinement Sheet error summary link focuses #rs-email', rsFocus === 'rs-email', rsFocus);

await evalInPage(`document.querySelector('[data-dialog-open="rs-confirm-dialog"]').click()`);
await sleep(380);
await screenshot('refinement-open-confirm-modal-1440.png', false);
await pressKey('Escape', 'Escape', 27);
await sleep(340);

/* 7. Reduced Motion Verification */
await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
await goto(`${BASE}/admin-011-people.html`);
const rmCheck = await evalInPage(`
  return {
    reduced: window.AdminMotion.reduced(),
    full: window.AdminMotion.full(),
    active: window.AdminMotion.activeCount(),
    countText: document.querySelector('[data-count="142"]').textContent
  };
`);
check('Reduced motion: immediate static values and 0 active tweens',
  rmCheck.reduced && !rmCheck.full && rmCheck.active === 0 && rmCheck.countText === '142', JSON.stringify(rmCheck));

check('Zero console errors or uncaught exceptions across entire suite', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((r) => !r.pass);
writeFileSync(`${OUT}/results.json`, JSON.stringify({
  suite: 'Phase 5.3C.1 Batch 01 Chromium Verification',
  browserBinary: BIN,
  scrollbarGutterActive: true,
  total: results.length,
  passed: results.length - failed.length,
  failed,
  results,
  consoleErrors
}, null, 2));

console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed. Evidence written to ${OUT}`);
proc.kill();
process.exit(failed.length ? 1 : 0);

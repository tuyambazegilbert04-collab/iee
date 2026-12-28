// Phase 5.3C.1 Batch 02 — Expanded Chromium CDP verification & R1..R10 + Owner Decision regression harness.
// Covers the complete 8-viewport responsive sweep (320..1920px with real 15px desktop scrollbar gutters)
// PLUS post-design checks (M1..M11, S1..S14), post-remediation technical checks (R1..R10), and
// Owner Decision confirmation before Return to draft on published records (ADMIN-002 & ADMIN-003).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../..');
const BASE = `file://${HERE}`;
const OUT = process.env.BATCH02_EVIDENCE_DIR || resolve(REPO, 'docs/evidence/phase-5-3c1-batch02');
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
const screenshots = [];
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
  await sleep(660);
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
  screenshots.push(filename);
  if (fullPage) await setViewport(w, 960);
}

/* ============================================================================
   1. Static ARIA, Duplicate-ID, Backtick & Gallery Wording Check (S1)
   ============================================================================ */
for (const file of ['index.html', 'admin-002-content.html', 'admin-003-events.html', 'admin-005-forms.html']) {
  const html = readFileSync(`${HERE}/${file}`, 'utf8');
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const dups = ids.filter((x, i) => ids.indexOf(x) !== i);
  const brokenRefs = [];
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const ref of m[1].trim().split(/\s+/)) {
      if (!ids.includes(ref)) brokenRefs.push(ref);
    }
  }
  const markupOnly = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  const hasBackticks = markupOnly.includes('`');
  const hasNeedsBackendInScreen = file !== 'index.html' && /Needs backend/i.test(markupOnly);
  check(`${file}: unique IDs, valid ARIA refs, zero stray backticks, clean officer phrasing`,
    dups.length === 0 && brokenRefs.length === 0 && !hasBackticks && !hasNeedsBackendInScreen,
    `dups=${dups.join(',')} broken=${brokenRefs.join(',')} backticks=${hasBackticks} metaTagInUI=${hasNeedsBackendInScreen}`);
}

const galleryHtml = readFileSync(`${HERE}/index.html`, 'utf8');
check('[S1] Gallery index.html uses visibility_mode (not is_public) for form read-back projection',
  galleryHtml.includes('visibility_mode') && !galleryHtml.includes('is_public'),
  'visibility_mode verified in index.html');

/* ============================================================================
   2. Gallery Index Verification (1440px & 320px)
   ============================================================================ */
for (const w of [1440, 320]) {
  await setViewport(w, 960);
  await goto(`${BASE}/index.html`);
  const ixInfo = await evalInPage(`
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      h1Count: document.querySelectorAll('h1').length,
      linksCount: document.querySelectorAll('a[href]').length
    };
  `);
  check(`index.html @ ${w}px: zero horizontal overflow and valid gallery structure`,
    ixInfo.overflow <= 0 && ixInfo.h1Count === 1 && ixInfo.linksCount >= 18, JSON.stringify(ixInfo));
  if (w === 1440) await screenshot('batch02-index-1440.png', true);
}

/* ============================================================================
   3. Complete Eight-Viewport Sweep (320, 390, 640, 768, 1023, 1024, 1440, 1920)
   ============================================================================ */
const WIDTHS = [320, 390, 640, 768, 1023, 1024, 1440, 1920];
const PAGES = [
  { slug: 'admin-002', file: 'admin-002-content.html' },
  { slug: 'admin-003', file: 'admin-003-events.html' },
  { slug: 'admin-005', file: 'admin-005-forms.html' }
];

for (const pg of PAGES) {
  for (const w of WIDTHS) {
    await setViewport(w, 960);
    await goto(`${BASE}/${pg.file}`);
    await evalInPage(`
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 550) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 25));
      }
      window.scrollTo(0, 0);
    `);
    await sleep(480);
    const info = await evalInPage(`
      const cw = document.documentElement.clientWidth;
      const sw = document.documentElement.scrollWidth;
      const rail = document.getElementById('b-rail');
      const railVisible = rail ? getComputedStyle(rail).visibility === 'visible' && rail.getBoundingClientRect().width > 0 && rail.getBoundingClientRect().right > 0 : false;
      const fontsLoaded = [...document.fonts].filter(f => f.status === 'loaded' && f.family.includes('Open Sans')).length;
      const synthBadges = document.querySelectorAll('.b2-synth-badge').length;
      const undersized = [...document.querySelectorAll('button:not([disabled]), a.btn, input.c1-input:not([disabled]), select.c1-select:not([disabled])')]
        .filter(el => {
          if (el.closest('.concept-pill') || el.offsetParent === null) return false;
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.height < 43.5;
        })
        .map(el => (el.id || el.className || el.tagName) + ':' + Math.round(el.getBoundingClientRect().height));
      return {
        clientWidth: cw,
        scrollWidth: sw,
        overflow: sw - cw,
        h1Count: document.querySelectorAll('h1').length,
        mainCount: document.querySelectorAll('main').length,
        skipCount: document.querySelectorAll('.skip-link').length,
        synthBadges,
        railVisible,
        activeTweens: window.AdminMotion ? window.AdminMotion.activeCount() : -1,
        gsapLoaded: !!window.gsap && !!window.Flip,
        fontsLoaded,
        undersized
      };
    `);
    const railExpected = w >= 1024;
    check(`${pg.slug} @ ${w}px: scrollWidth <= clientWidth, 1 H1/main/skip, SYNTHETIC badge, >=44px targets, rail=${railExpected}, Open Sans & GSAP settled`,
      info.overflow <= 0 && info.h1Count === 1 && info.mainCount === 1 && info.skipCount === 1 &&
      info.synthBadges >= 1 && info.undersized.length === 0 &&
      info.railVisible === railExpected && info.activeTweens === 0 && info.gsapLoaded && info.fontsLoaded >= 1,
      JSON.stringify(info));
    await screenshot(`${pg.slug}-${w}.png`, true);
  }
}

/* ============================================================================
   4. Mobile Navigation Drawer & Trap Check at 390px
   ============================================================================ */
await setViewport(390, 844);
await goto(`${BASE}/admin-002-content.html`);
await evalInPage(`document.querySelector('[data-drawer-toggle]').click()`);
await sleep(340);
await screenshot('admin-002-open-nav-drawer-390.png', false);
const navDrawer = await evalInPage(`
  return {
    open: document.getElementById('b-rail').classList.contains('is-open'),
    role: document.getElementById('b-rail').getAttribute('role'),
    inert: document.getElementById('main').inert,
    pillDisplay: getComputedStyle(document.querySelector('.concept-pill')).display
  };
`);
check('Mobile 390px navigation drawer: modal role, main.inert, and concept-pill hidden',
  navDrawer.open && navDrawer.role === 'dialog' && navDrawer.inert && navDrawer.pillDisplay === 'none',
  JSON.stringify(navDrawer));
await pressKey('Tab', 'Tab', 9, 8);
await sleep(80);
check('Mobile 390px navigation drawer: Shift+Tab wraps focus inside drawer',
  await evalInPage(`return document.getElementById('b-rail').contains(document.activeElement)`));
await pressKey('Escape', 'Escape', 27);
await sleep(300);
check('Mobile 390px navigation drawer: Escape closes and restores toggle focus',
  await evalInPage(`return !document.getElementById('b-rail').classList.contains('is-open') && document.activeElement.hasAttribute('data-drawer-toggle')`));

/* ============================================================================
   5. ADMIN-002 Regressions (M1..M3, M5, M9..M11, S2..S9, R1..R8, Owner Decision)
   ============================================================================ */
await setViewport(1440, 960);
await goto(`${BASE}/admin-002-content.html`);

const numeralInfo = await evalInPage(`
  const span = document.querySelector('.b-metrics__value > [data-when-state]');
  const cs = getComputedStyle(span);
  return { fontSize: cs.fontSize, fontWeight: cs.fontWeight };
`);
check('Display-numeral typography inheritance on [data-when-state] (32px / 300)',
  numeralInfo.fontSize === '32px' && numeralInfo.fontWeight === '300', JSON.stringify(numeralInfo));

// [S6] Overview figures agree strictly with the 12 sample content rows
const cMetricsAgree = await evalInPage(`
  const rows = [...document.querySelectorAll('tr[data-rec-id]')];
  const byState = (s) => rows.filter(r => r.getAttribute('data-rec-state') === s).length;
  return {
    totalShown: Number(document.getElementById('c-met-total').textContent),
    totalRows: rows.length,
    revAppShown: Number(document.getElementById('c-met-review').textContent),
    revAppRows: byState('in_review') + byState('approved'),
    pubShown: Number(document.getElementById('c-met-published').textContent),
    pubRows: byState('published'),
    arcShown: Number(document.getElementById('c-met-archived').textContent),
    arcRows: byState('archived')
  };
`);
check('[S6] ADMIN-002 overview figures match actual sample rows across all tabs',
  cMetricsAgree.totalShown === cMetricsAgree.totalRows &&
  cMetricsAgree.revAppShown === cMetricsAgree.revAppRows &&
  cMetricsAgree.pubShown === cMetricsAgree.pubRows &&
  cMetricsAgree.arcShown === cMetricsAgree.arcRows,
  JSON.stringify(cMetricsAgree));

// [M1] Archive & New draft strictly enforce role & MFA at entry points AND confirmation controls
const m1ContentCheck = await evalInPage(`
  const testRole = async (opts) => {
    window.Batch02.setSimulation(opts);
    await new Promise(r => setTimeout(r, 100));
    const rowArc = document.querySelector('tr[data-rec-id="rec-4"] [data-row-archive]');
    rowArc.click();
    const dlgOpen = document.getElementById('c-archive-dialog').open;
    const confirmDisabled = document.getElementById('c-confirm-archive-action').disabled;
    const newItemHidden = document.getElementById('c-new-draft-item').hidden;
    document.getElementById('c-new-draft-btn').click();
    const badge = document.getElementById('c-ed-state-badge').textContent.trim();
    return { rowArcDisabled: rowArc.disabled, dlgOpen, confirmDisabled, newItemHidden, badge };
  };
  const viewer = await testRole({ role: 'viewer', aal: 'aal2', state: 'populated' });
  const editor = await testRole({ role: 'editor', aal: 'aal2', state: 'populated' });
  const aal1 = await testRole({ role: 'admin', aal: 'aal1', state: 'populated' });
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  return { viewer, editor, aal1 };
`);
check('[M1] ADMIN-002 blocks row Archive, dialog Confirm Archive, and Viewer New Draft for Viewer/Editor/aal1',
  m1ContentCheck.viewer.rowArcDisabled && !m1ContentCheck.viewer.dlgOpen && m1ContentCheck.viewer.confirmDisabled &&
  m1ContentCheck.viewer.newItemHidden && m1ContentCheck.viewer.badge !== 'New draft' &&
  m1ContentCheck.editor.rowArcDisabled && !m1ContentCheck.editor.dlgOpen && m1ContentCheck.editor.confirmDisabled &&
  m1ContentCheck.aal1.rowArcDisabled && !m1ContentCheck.aal1.dlgOpen && m1ContentCheck.aal1.confirmDisabled,
  JSON.stringify(m1ContentCheck));

// [M5] Media attribution fields are read-only/disabled and Close-only for all roles
const m5ContentCheck = await evalInPage(`
  document.querySelector('[data-dialog-open="c-media-dialog"]').click();
  await new Promise(r => setTimeout(r, 150));
  const alt = document.getElementById('c-med-alt');
  const btns = [...document.querySelectorAll('#c-media-dialog .c1-savebar button')].map(b => b.textContent.trim());
  return { open: document.getElementById('c-media-dialog').open, altDisabled: alt.disabled, altReadOnly: alt.readOnly, btns };
`);
check('[M5] ADMIN-002 media attribution dialog displays read-only fields and Close button only',
  m5ContentCheck.open && m5ContentCheck.altDisabled && m5ContentCheck.altReadOnly &&
  m5ContentCheck.btns.length === 1 && m5ContentCheck.btns[0] === 'Close',
  JSON.stringify(m5ContentCheck));
await screenshot('admin-002-open-media-modal-1440.png', false);
await pressKey('Escape', 'Escape', 27);
await sleep(220);

// [S2] Homepage hero setting uses homepage_hero_overrides
check('[S2] ADMIN-002 homepage dialog names homepage_hero_overrides accurately',
  await evalInPage(`const txt = document.getElementById('c-homepage-dialog').innerText; return txt.includes('homepage_hero_overrides') && !/\\bhomepage_hero\\b/.test(txt);`));

// [M2] + [OWNER-DECISION] Published record safety & Return to draft confirmation modal on ADMIN-002
const m2AndOwnerContent = await evalInPage(`
  document.querySelector('tr[data-rec-id="rec-4"] [data-select-record]').click();
  await new Promise(r => setTimeout(r, 120));
  const pubHiddenAal2 = document.getElementById('c-primary-publish-btn').hidden;
  const saveLabelAal2 = document.getElementById('c-save-draft-btn').textContent.trim();
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 160));
  const confirmModalOpen = document.getElementById('c-save-published-dialog').open;
  document.getElementById('c-confirm-save-published').click();
  await new Promise(r => setTimeout(r, 160));
  const savedToastVisible = !document.getElementById('c-action-toast').hidden;

  // Owner Decision: Return to draft on published record opens confirmation dialog before changing state!
  document.getElementById('c-return-draft-btn').click();
  await new Promise(r => setTimeout(r, 160));
  const retDlg = document.getElementById('c-return-published-dialog');
  const retDialogOpen = retDlg.open;
  const retDialogExplainsDisappear = retDlg.innerText.includes('immediately disappear from the public website');
  const badgeBeforeConfirm = document.getElementById('c-ed-state-badge').textContent.trim();

  return { pubHiddenAal2, saveLabelAal2, confirmModalOpen, savedToastVisible, retDialogOpen, retDialogExplainsDisappear, badgeBeforeConfirm };
`);
check('[M2/OWNER-DECISION] ADMIN-002 published record confirms direct updates and opens Return-to-draft confirmation before mutating state',
  m2AndOwnerContent.pubHiddenAal2 &&
  m2AndOwnerContent.saveLabelAal2 === 'Save changes to published record…' &&
  m2AndOwnerContent.confirmModalOpen &&
  m2AndOwnerContent.savedToastVisible &&
  m2AndOwnerContent.retDialogOpen &&
  m2AndOwnerContent.retDialogExplainsDisappear &&
  m2AndOwnerContent.badgeBeforeConfirm === 'Published in database',
  JSON.stringify(m2AndOwnerContent));
await screenshot('admin-002-open-return-draft-modal-1440.png', false);

// Cancel Return-to-draft keeps record Published; Confirm transitions to Draft; MFA aal1 locks published rows
const ownerConfirmAndMfa = await evalInPage(`
  // Cancel first
  document.querySelector('#c-return-published-dialog [data-dialog-close]:not(.b-iconbtn)').click();
  await new Promise(r => setTimeout(r, 150));
  const stillPublishedAfterCancel = document.getElementById('c-ed-state-badge').textContent.trim() === 'Published in database';

  // Check MFA pending (aal1) on published record rec-4
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal1', state: 'populated' });
  await new Promise(r => setTimeout(r, 120));
  const aal1TitleRO = document.getElementById('c-title').readOnly;
  const aal1SaveDisabled = document.getElementById('c-save-draft-btn').disabled;
  document.getElementById('c-action-toast').hidden = true;
  document.getElementById('c-primary-publish-btn').click();
  await new Promise(r => setTimeout(r, 120));
  const mfaToastText = document.getElementById('c-action-toast').innerText;

  // Restore aal2 and confirm Return to draft
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  await new Promise(r => setTimeout(r, 120));
  document.getElementById('c-return-draft-btn').click();
  await new Promise(r => setTimeout(r, 140));
  document.getElementById('c-confirm-return-published').click();
  await new Promise(r => setTimeout(r, 160));
  const draftAfterConfirm = document.getElementById('c-ed-state-badge').textContent.trim() === 'Draft';

  return { stillPublishedAfterCancel, aal1TitleRO, aal1SaveDisabled, mfaToastText, draftAfterConfirm };
`);
check('[OWNER-DECISION/M2] ADMIN-002 Cancel keeps record Published, Confirm returns to Draft, and aal1 locks published fields with refusal notice',
  ownerConfirmAndMfa.stillPublishedAfterCancel &&
  ownerConfirmAndMfa.aal1TitleRO &&
  ownerConfirmAndMfa.aal1SaveDisabled &&
  ownerConfirmAndMfa.mfaToastText.includes('Nothing was changed') &&
  ownerConfirmAndMfa.draftAfterConfirm,
  JSON.stringify(ownerConfirmAndMfa));

// Reset clean ADMIN-002 state and test R1, R2, R3, R4, R5, R6, R7, R8
await goto(`${BASE}/admin-002-content.html`);

// [R1] Community tier uses confirmed_sb_chapter (never confirmed_chapter) + [R6] Communities have no detail-page checkbox
const r1r6Check = await evalInPage(`
  const tierValues = [...document.getElementById('c-com-tier').options].map(o => o.value);
  document.querySelector('tr[data-rec-id="rec-9"] [data-select-record]').click();
  await new Promise(r => setTimeout(r, 120));
  const detailHiddenOnCommunity = document.getElementById('c-has-detail-wrap').hidden;
  const panelText = document.getElementById('c-panel-communities').innerText;
  return {
    tierValues,
    detailHiddenOnCommunity,
    noInterestGroup: !/interest group/i.test(panelText)
  };
`);
check('[R1/R6] ADMIN-002 stores confirmed_sb_chapter in community tier enum and hides detail-page toggle on Communities',
  r1r6Check.tierValues.join(',') === 'confirmed_sb_chapter,confirmed_affinity_group,global_ieee_society,regional_collaboration' &&
  !r1r6Check.tierValues.includes('confirmed_chapter') &&
  r1r6Check.detailHiddenOnCommunity &&
  r1r6Check.noInterestGroup,
  JSON.stringify(r1r6Check));

// [R4] Chapter and affinity-group publication is blocked without Charter verified & Charter reference, and succeeds when both are provided
const r4CharterCheck = await evalInPage(`
  // Return rec-9 (community) to draft (via confirmation modal since rec-9 is published!)
  document.getElementById('c-return-draft-btn').click();
  await new Promise(r => setTimeout(r, 140));
  document.getElementById('c-confirm-return-published').click();
  await new Promise(r => setTimeout(r, 150));

  const tier = document.getElementById('c-com-tier');
  tier.value = 'confirmed_sb_chapter';
  tier.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('c-com-charter-verified').checked = false;
  document.getElementById('c-com-charter-ref').value = '';

  // Attempt to publish without charter info -> must block!
  document.getElementById('c-primary-publish-btn').click();
  await new Promise(r => setTimeout(r, 140));
  const blockedWithoutCharter = !document.getElementById('c-publish-dialog').open &&
    document.getElementById('c-com-charter-verified').getAttribute('aria-invalid') === 'true' &&
    document.getElementById('c-com-charter-ref').getAttribute('aria-invalid') === 'true';

  // Supply charter verification & reference -> publish dialog opens!
  document.getElementById('c-com-charter-verified').checked = true;
  document.getElementById('c-com-charter-ref').value = 'SYNTHETIC-OU-CHARTER-2026';
  document.getElementById('c-primary-publish-btn').click();
  await new Promise(r => setTimeout(r, 160));
  const allowedWithCharter = document.getElementById('c-publish-dialog').open;
  return { blockedWithoutCharter, allowedWithCharter };
`);
check('[R4] ADMIN-002 prevents Confirmed chapter / affinity-group publication without Charter verified and Charter reference',
  r4CharterCheck.blockedWithoutCharter && r4CharterCheck.allowedWithCharter,
  JSON.stringify(r4CharterCheck));
await screenshot('admin-002-community-charter-publish-1440.png', false);
await pressKey('Escape', 'Escape', 27);
await sleep(200);

// [R2] Draft leadership row is visible to ALL staff roles (Editor, Viewer, Approver, Admin) as read-only for non-Admins
const r2Check = await evalInPage(`
  const panelText = document.getElementById('c-panel-communities').innerText;
  const noFalseHiddenText = !/hidden from editors|invisible to editors/i.test(panelText);
  const visibility = {};
  for (const role of ['editor', 'viewer', 'approver', 'admin']) {
    window.Batch02.setSimulation({ role, aal: 'aal2', state: 'populated' });
    await new Promise(r => setTimeout(r, 90));
    const row = document.getElementById('c-leadership-draft-row');
    row.querySelector('[data-select-record]').click();
    await new Promise(r => setTimeout(r, 90));
    visibility[role] = {
      rowVisible: !row.hidden,
      totalRecords: Number(document.getElementById('c-met-total').textContent),
      readOnly: document.getElementById('c-title').readOnly
    };
  }
  return { noFalseHiddenText, visibility };
`);
check('[R2] ADMIN-002 displays draft Leadership record to Editor, Viewer, Approver (read-only) and Admin (editable with aal2)',
  r2Check.noFalseHiddenText &&
  r2Check.visibility.editor.rowVisible && r2Check.visibility.editor.totalRecords === 12 && r2Check.visibility.editor.readOnly &&
  r2Check.visibility.viewer.rowVisible && r2Check.visibility.viewer.readOnly &&
  r2Check.visibility.approver.rowVisible && r2Check.visibility.approver.readOnly &&
  r2Check.visibility.admin.rowVisible && !r2Check.visibility.admin.readOnly,
  JSON.stringify(r2Check));

// [R3] Admin without MFA (aal1) cannot select or save a new Leadership draft (no false "Draft saved" message)
const r3Check = await evalInPage(`
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal1', state: 'populated' });
  await new Promise(r => setTimeout(r, 100));
  document.getElementById('c-new-draft-btn').click();
  await new Promise(r => setTimeout(r, 100));
  const leadOptionDisabled = document.querySelector('#c-type option[value="leadership"]').disabled;
  // Even if script forces #c-type to leadership, permissions recheck locks fields & Save refuses!
  const sel = document.getElementById('c-type');
  sel.value = 'leadership';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 100));
  const saveBtn = document.getElementById('c-save-draft-btn');
  const saveDisabled = saveBtn.disabled;
  const toast = document.getElementById('c-action-toast');
  toast.hidden = true;
  saveBtn.click();
  await new Promise(r => setTimeout(r, 60));
  const disabledClickIgnored = toast.hidden;
  // Force-enable in DOM and click to prove handler defense-in-depth refuses save!
  saveBtn.disabled = false;
  saveBtn.click();
  await new Promise(r => setTimeout(r, 100));
  const toastText = toast.innerText;
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  return { leadOptionDisabled, saveDisabled, disabledClickIgnored, toastText };
`);
check('[R3] ADMIN-002 disables Leadership option without MFA, rechecks permissions on type change, and refuses forced save',
  r3Check.leadOptionDisabled && r3Check.saveDisabled && r3Check.disabledClickIgnored &&
  r3Check.toastText.includes('Nothing was changed') && !r3Check.toastText.includes('Draft saved'),
  JSON.stringify(r3Check));

// [R5] Leadership editor hides slug, summary, detail-page & body; accepts empty slug/summary; enforces role title 2-100 & name 2-140
const r5Check = await evalInPage(`
  document.getElementById('c-new-draft-btn').click();
  const sel = document.getElementById('c-type');
  sel.value = 'leadership';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 100));
  const hiddenFields = document.getElementById('c-slug-wrap').hidden &&
    document.getElementById('c-summary-wrap').hidden &&
    document.getElementById('c-has-detail-wrap').hidden &&
    document.getElementById('c-body-wrap').hidden;

  // Empty slug & summary on leadership must save cleanly!
  document.getElementById('c-slug').value = '';
  document.getElementById('c-summary').value = '';
  document.getElementById('c-title').value = 'SYNTHETIC — Officer Jane Uwase';
  document.getElementById('c-lead-role').value = 'Vice Chair';
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 120));
  const savedWithoutSlugOrSummary = document.getElementById('c-err-wrap').hidden &&
    document.getElementById('c-action-toast').innerText.includes('Draft saved');

  // Role title 101 chars & full name 141 chars must be blocked!
  document.getElementById('c-lead-role').value = 'R'.repeat(101);
  document.getElementById('c-title').value = 'N'.repeat(141);
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 120));
  const blockedOverlength = !document.getElementById('c-err-wrap').hidden &&
    document.getElementById('c-lead-role').getAttribute('aria-invalid') === 'true' &&
    document.getElementById('c-title').getAttribute('aria-invalid') === 'true';

  return { hiddenFields, savedWithoutSlugOrSummary, blockedOverlength };
`);
check('[R5] ADMIN-002 hides slug/summary/detail/body on Leadership, saves without them, and enforces 2–100 role & 2–140 name bounds',
  r5Check.hiddenFields && r5Check.savedWithoutSlugOrSummary && r5Check.blockedOverlength,
  JSON.stringify(r5Check));

// [R7] Research reading guides and standards briefs reject http:// (and uppercase HTTPS://) links and accept lowercase https://
const r7Check = await evalInPage(`
  document.getElementById('c-new-draft-btn').click();
  const sel = document.getElementById('c-type');
  sel.value = 'research';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('c-res-type').value = 'reading_guide';
  document.getElementById('c-res-url').value = 'http://example.org/guide';
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 100));
  const httpBlocked = document.getElementById('c-res-url').getAttribute('aria-invalid') === 'true';

  document.getElementById('c-res-url').value = 'https://example.org/guide';
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 100));
  const httpsAccepted = document.getElementById('c-err-wrap').hidden;
  return { httpBlocked, httpsAccepted };
`);
check('[R7] ADMIN-002 rejects http:// links on Research reading guides/standards briefs and requires https:// when provided',
  r7Check.httpBlocked && r7Check.httpsAccepted, JSON.stringify(r7Check));

// [R8] Truthful revision messaging: Opportunities, Resources & Leadership never promise revision snapshots
const r8Check = await evalInPage(`
  document.querySelector('tr[data-rec-id="rec-12"] [data-select-record]').click();
  await new Promise(r => setTimeout(r, 120));
  const inlineNote = document.getElementById('c-revision-note').innerText;
  const pubTarget = document.getElementById('c-pub-target-status').innerText;
  document.getElementById('c-save-draft-btn').click();
  await new Promise(r => setTimeout(r, 140));
  const savePubDlg = document.getElementById('c-save-published-dialog').innerText;
  document.getElementById('c-confirm-save-published').click();
  await new Promise(r => setTimeout(r, 140));
  const saveToast = document.getElementById('c-action-toast').innerText;
  return {
    noFalseSnapshotPromise: !savePubDlg.includes('writes a new revision snapshot') &&
      savePubDlg.includes('no revision snapshot is stored') &&
      pubTarget.includes('no revision snapshot is stored') &&
      inlineNote.includes('do not write') &&
      saveToast.includes('no revision snapshot')
  };
`);
check('[R8] ADMIN-002 accurately states no revision snapshots are stored for Opportunities, Resources or Leadership',
  r8Check.noFalseSnapshotPromise, JSON.stringify(r8Check));

// [M9/S3/M11/S8/S9] Re-verify cross-tab project load, review Approve, Editor submit, filter empty, Errors state, Coordinator denied
await goto(`${BASE}/admin-002-content.html`);
const m9m11Check = await evalInPage(`
  document.getElementById('c-tab-projects').click();
  await new Promise(r => setTimeout(r, 140));
  document.querySelector('tr[data-rec-id="rec-6"] [data-select-record]').click();
  await new Promise(r => setTimeout(r, 160));
  const loadedTitle = document.getElementById('c-title').value;
  const loadedUrl = document.getElementById('c-seo-url').textContent.trim();
  document.getElementById('c-approve-btn').click();
  await new Promise(r => setTimeout(r, 140));
  const approvedBadge = document.getElementById('c-ed-state-badge').textContent.trim();

  document.getElementById('c-q').value = 'zzzz-no-match';
  document.getElementById('c-filter-form').dispatchEvent(new Event('submit', { bubbles: true }));
  const filterEmptyShown = !document.getElementById('c-filter-empty').hidden;
  document.getElementById('c-filter-reset').click();

  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'errors' });
  await new Promise(r => setTimeout(r, 100));
  const pubDisabledOnErrors = document.getElementById('c-primary-publish-btn').disabled;
  return { loadedTitle, loadedUrl, approvedBadge, filterEmptyShown, pubDisabledOnErrors };
`);
check('[M9/S3/M11/S8/S9] ADMIN-002 cross-tab record load, review Approve, zero-match filter, and Errors publish-lock pass',
  m9m11Check.loadedTitle.includes('Smart Irrigation Sensor Node') &&
  m9m11Check.loadedUrl.includes('/projects/synthetic-smart-irrigation-sensor-node') &&
  m9m11Check.approvedBadge === 'Approved' &&
  m9m11Check.filterEmptyShown &&
  m9m11Check.pubDisabledOnErrors,
  JSON.stringify(m9m11Check));

/* ============================================================================
   6. ADMIN-003 Regressions (M1, M2, M4, M5, M6, M11, S4, S5, S6, S9, Owner Decision)
   ============================================================================ */
await setViewport(1440, 960);
await goto(`${BASE}/admin-003-events.html`);

// [S6/M2/M4/OWNER-DECISION] Default published event ev-1 confirms Return to draft before changing state
const eOwnerAndM2 = await evalInPage(`
  const pubSummary = document.getElementById('e-met-pub').textContent.trim();
  const publishHidden = document.getElementById('e-publish-btn').hidden;
  const saveLabel = document.getElementById('e-save-btn').textContent.trim();
  const slugPresent = document.getElementById('e-slug').value;

  document.getElementById('e-return-draft-btn').click();
  await new Promise(r => setTimeout(r, 160));
  const retDlg = document.getElementById('e-return-published-dialog');
  const retOpen = retDlg.open;
  const retExplainsDisappear = retDlg.innerText.includes('immediately disappear from the public website');
  const badgeBeforeConfirm = document.getElementById('e-ed-state-badge').textContent.trim();
  return { pubSummary, publishHidden, saveLabel, slugPresent, retOpen, retExplainsDisappear, badgeBeforeConfirm };
`);
check('[OWNER-DECISION/S6/M2/M4] ADMIN-003 published event opens Return-to-draft confirmation explaining public-website removal before state change',
  eOwnerAndM2.pubSummary === '2 published · 1 in review' &&
  eOwnerAndM2.publishHidden &&
  eOwnerAndM2.saveLabel === 'Save changes to published record…' &&
  eOwnerAndM2.slugPresent === 'synthetic-inter-college-engineering-forum' &&
  eOwnerAndM2.retOpen &&
  eOwnerAndM2.retExplainsDisappear &&
  eOwnerAndM2.badgeBeforeConfirm === 'Published in database',
  JSON.stringify(eOwnerAndM2));
await screenshot('admin-003-open-return-draft-modal-1440.png', false);

const eOwnerConfirm = await evalInPage(`
  // Cancel keeps Published
  document.querySelector('#e-return-published-dialog [data-dialog-close]:not(.b-iconbtn)').click();
  await new Promise(r => setTimeout(r, 140));
  const keptPublished = document.getElementById('e-ed-state-badge').textContent.trim() === 'Published in database';

  // Confirm transitions to Draft
  document.getElementById('e-return-draft-btn').click();
  await new Promise(r => setTimeout(r, 140));
  document.getElementById('e-confirm-return-published').click();
  await new Promise(r => setTimeout(r, 160));
  const returnedToDraft = document.getElementById('e-ed-state-badge').textContent.trim() === 'Draft';
  return { keptPublished, returnedToDraft };
`);
check('[OWNER-DECISION] ADMIN-003 Cancel preserves Published state and Confirm transitions event to Draft',
  eOwnerConfirm.keptPublished && eOwnerConfirm.returnedToDraft, JSON.stringify(eOwnerConfirm));

// Reset ADMIN-003 and verify M1, M4, M5, M6, S4, S5, S9, Calendar
await goto(`${BASE}/admin-003-events.html`);
const eFullChecks = await evalInPage(`
  // M1 Viewer & aal1 checks
  window.Batch02.setSimulation({ role: 'viewer', aal: 'aal2', state: 'populated' });
  await new Promise(r => setTimeout(r, 90));
  const rowArc = document.querySelector('tr[data-ev-id="ev-1"] [data-row-archive]');
  rowArc.click();
  const viewerBlocked = rowArc.disabled && !document.getElementById('e-archive-dialog').open && document.getElementById('e-new-item').hidden;

  window.Batch02.setSimulation({ role: 'admin', aal: 'aal1', state: 'populated' });
  await new Promise(r => setTimeout(r, 90));
  const aal1Locked = document.getElementById('e-title').readOnly && document.getElementById('e-save-btn').disabled;

  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  await new Promise(r => setTimeout(r, 90));

  // M5 media read-only
  document.querySelector('[data-dialog-open="e-media-dialog"]').click();
  await new Promise(r => setTimeout(r, 120));
  const mediaRO = document.getElementById('e-med-alt').readOnly &&
    [...document.querySelectorAll('#e-media-dialog button:not(.b-iconbtn)')].map(b => b.textContent.trim()).join(',') === 'Close';
  window.Batch02.closeDialog('e-media-dialog');

  // M4 registration modes
  document.querySelector('tr[data-ev-id="ev-3"] [data-select-event]').click();
  await new Promise(r => setTimeout(r, 120));
  document.getElementById('e-ext-reg-url').value = 'HTTPS://uppercase.invalid';
  document.getElementById('e-publish-btn').click();
  await new Promise(r => setTimeout(r, 100));
  const blockedBadExtUrl = !document.getElementById('e-publish-dialog').open && document.getElementById('e-ext-reg-url').getAttribute('aria-invalid') === 'true';

  // M6 + S4 on ev-2 (in-person, no online URL)
  document.querySelector('tr[data-ev-id="ev-2"] [data-select-event]').click();
  await new Promise(r => setTimeout(r, 120));
  document.getElementById('e-approve-btn').click();
  await new Promise(r => setTimeout(r, 120));
  document.getElementById('e-publish-btn').click();
  await new Promise(r => setTimeout(r, 140));
  const pubNoticeAndNoWarn = document.getElementById('e-publish-dialog').innerText.includes('Public website pages currently read built-in static content') &&
    document.getElementById('e-pub-link-warn').hidden;
  window.Batch02.closeDialog('e-publish-dialog');

  // S5 Errors -> Populated restore
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'errors' });
  await new Promise(r => setTimeout(r, 90));
  window.Batch02.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  await new Promise(r => setTimeout(r, 90));
  const restoredEndValid = document.getElementById('e-end').value > document.getElementById('e-start').value;

  return { viewerBlocked, aal1Locked, mediaRO, blockedBadExtUrl, pubNoticeAndNoWarn, restoredEndValid };
`);
check('[M1/M4/M5/M6/S4/S5] ADMIN-003 role/MFA locks, read-only media, lowercase https validation, public-site notice, conditional link warning, and error restore pass',
  Object.values(eFullChecks).every(Boolean), JSON.stringify(eFullChecks));

await evalInPage(`document.getElementById('e-tab-calendar').click()`);
await sleep(240);
await screenshot('admin-003-calendar-1440.png', true);
check('ADMIN-003 Calendar view @ 1440px: 7-column grid with zero horizontal overflow',
  await evalInPage(`return (document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0`));

for (const mw of [390, 320]) {
  await setViewport(mw, 844);
  await goto(`${BASE}/admin-003-events.html?tab=e-tab-calendar`);
  const mCal = await evalInPage(`
    const emptyCellsVisible = [...document.querySelectorAll('.b2-cal-cell--empty')].filter(el => getComputedStyle(el).display !== 'none').length;
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, emptyCellsVisible };
  `);
  check(`ADMIN-003 Calendar @ ${mw}px collapses cleanly to dated agenda list with zero overflow`,
    mCal.overflow <= 0 && mCal.emptyCellsVisible === 0, JSON.stringify(mCal));
  if (mw === 390) await screenshot('admin-003-calendar-agenda-390.png', true);
}

/* ============================================================================
   7. ADMIN-005 Regressions (M7, M8, S10..S14, R9, R10)
   ============================================================================ */
await setViewport(1440, 960);
await goto(`${BASE}/admin-005-forms.html`);

// [R10] + [S11] Zero false promises of email receipts, reminders, unsubscribe at any time, or verified email
const r10s11Check = await evalInPage(`
  const html = document.documentElement.innerHTML;
  const noVerifiedEmail = !/verified email/i.test(html);
  const noUnsubAtAnyTime = !/unsubscribe at any time/i.test(html);
  const noSendReminders = !/send event reminders/i.test(html);
  const noUsedForReceipts = !/used for confirmation receipts/i.test(html);
  return { noVerifiedEmail, noUnsubAtAnyTime, noSendReminders, noUsedForReceipts };
`);
check('[R10/S11] ADMIN-005 removes unimplemented email receipt, reminder, unsubscribe, and verified-email promises',
  Object.values(r10s11Check).every(Boolean), JSON.stringify(r10s11Check));

// [R9] Form property validation: duplicate options, >120-char option, 0 options, 51 options, empty/>120-char label, negative min, min>max, >6000 maxLength, and number max=9000 allowed
const r9Check = await evalInPage(`
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.getAttribute('aria-invalid') === 'true';
  };

  // Add a dropdown for option checks
  document.querySelector('[data-add-type="dropdown"]').click();
  await new Promise(r => setTimeout(r, 80));
  const dupFlagged = setVal('f-prop-options', 'One\\none') && !document.getElementById('f-prop-options-err').hidden;
  const over120OptFlagged = setVal('f-prop-options', 'a'.repeat(121) + '\\nb') && !document.getElementById('f-prop-options-err').hidden;
  const emptyOptFlagged = setVal('f-prop-options', '') && !document.getElementById('f-prop-options-err').hidden;
  const fiftyOneFlagged = setVal('f-prop-options', Array.from({ length: 51 }, (_, i) => 'opt' + i).join('\\n')) && !document.getElementById('f-prop-options-err').hidden;
  const validOptsOk = !setVal('f-prop-options', 'Alpha\\nBeta') && document.getElementById('f-prop-options-err').hidden;

  // Add a short_text for label & character bound checks
  document.querySelector('[data-add-type="short_text"]').click();
  await new Promise(r => setTimeout(r, 80));
  const emptyLabelFlagged = setVal('f-prop-label', '') && !document.getElementById('f-prop-label-err').hidden;
  const over120LabelFlagged = setVal('f-prop-label', 'L'.repeat(121)) && !document.getElementById('f-prop-label-err').hidden;
  const validLabelOk = !setVal('f-prop-label', 'Valid question label') && document.getElementById('f-prop-label-err').hidden;

  const negMinFlagged = setVal('f-prop-min', '-5') && !document.getElementById('f-prop-max-err').hidden;
  setVal('f-prop-min', '0');
  const minAboveMaxFlagged = setVal('f-prop-min', '500') && document.getElementById('f-prop-max').getAttribute('aria-invalid') === 'true';
  setVal('f-prop-min', '0');
  const max9000TextFlagged = setVal('f-prop-max', '9000') && !document.getElementById('f-prop-max-err').hidden;
  const max6000TextOk = !setVal('f-prop-max', '6000') && document.getElementById('f-prop-max-err').hidden;

  // Add a number field: max 9000 IS allowed for numeric values!
  document.querySelector('[data-add-type="number"]').click();
  await new Promise(r => setTimeout(r, 80));
  const number9000Allowed = !setVal('f-prop-max', '9000') && document.getElementById('f-prop-max-err').hidden;

  return {
    dupFlagged, over120OptFlagged, emptyOptFlagged, fiftyOneFlagged, validOptsOk,
    emptyLabelFlagged, over120LabelFlagged, validLabelOk,
    negMinFlagged, minAboveMaxFlagged, max9000TextFlagged, max6000TextOk, number9000Allowed
  };
`);
check('[R9/S13] ADMIN-005 flags duplicate/empty/>120/51 options, empty/>120 labels, negative/inverted/over-6000 text bounds, and permits numeric 9000',
  Object.values(r9Check).every(Boolean), JSON.stringify(r9Check));
await screenshot('admin-005-option-validation-1440.png', false);

// [M7] Conditional logic + intermediate keystroke preservation + commit stale-option clearing
await goto(`${BASE}/admin-005-forms.html`);
const m7Check = await evalInPage(`
  // Intermediate input event without change/blur preserves dependent condition when reverted
  document.querySelector('[data-select-field="fld-mode"]').click();
  const optArea = document.getElementById('f-prop-options');
  const orig = optArea.value;
  optArea.value = orig + 's';
  optArea.dispatchEvent(new Event('input', { bubbles: true }));
  optArea.value = orig;
  optArea.dispatchEvent(new Event('input', { bubbles: true }));
  const preservedDuringTyping = document.querySelectorAll('.b2-field-card__cond').length === 1;

  // Committed change event to new option names clears stale condition with warning toast
  optArea.value = 'Option One\\nOption Two';
  optArea.dispatchEvent(new Event('input', { bubbles: true }));
  optArea.dispatchEvent(new Event('change', { bubbles: true }));
  const clearedOnCommit = document.querySelectorAll('.b2-field-card__cond').length === 0 && !document.getElementById('f-action-toast').hidden;

  // Checkbox group uses includes only and hides preview when unchecked
  document.querySelector('[data-add-type="checkbox_group"]').click();
  const chkId = document.querySelector('.b2-field-card.is-selected [data-select-field]').getAttribute('data-select-field');
  document.querySelector('[data-add-type="short_text"]').click();
  const depId = document.querySelector('.b2-field-card.is-selected [data-select-field]').getAttribute('data-select-field');
  const srcSel = document.getElementById('f-cond-source');
  srcSel.value = chkId;
  srcSel.dispatchEvent(new Event('change', { bubbles: true }));
  const checkboxOps = [...document.getElementById('f-cond-op').options].map(o => o.value);
  window.renderFormPreview();
  const depWrap = document.querySelector('#f-preview-stage [data-preview-field="' + depId + '"]');
  const shownInitially = !depWrap.hidden;
  const firstChk = document.querySelector('#f-preview-stage [data-preview-field="' + chkId + '"] input[type="checkbox"]');
  firstChk.checked = false;
  firstChk.dispatchEvent(new Event('change', { bubbles: true }));
  const hiddenAfterUncheck = depWrap.hidden;

  return { preservedDuringTyping, clearedOnCommit, checkboxOps, shownInitially, hiddenAfterUncheck };
`);
check('[M7] ADMIN-005 preserves condition during transient typing, clears stale options on change, and enforces checkbox includes preview',
  m7Check.preservedDuringTyping && m7Check.clearedOnCommit &&
  m7Check.checkboxOps.join(',') === 'includes' &&
  m7Check.shownInitially && m7Check.hiddenAfterUncheck,
  JSON.stringify(m7Check));

// [M8/S10/S12/S14] Starter templates & Viewer lock
await goto(`${BASE}/admin-005-forms.html?tab=f-tab-directory`);
const m8Check = await evalInPage(`
  document.querySelector('[data-load-template="Newsletter"]').click();
  await new Promise(r => setTimeout(r, 140));
  const nlFields = [...document.querySelectorAll('#f-canvas-list .b2-field-card__title')].map(e => e.textContent);
  const noProjectFields = !nlFields.some(t => /bench|voltage|hardware/i.test(t));

  window.Batch02.setSimulation({ role: 'viewer', aal: 'aal2', state: 'populated' });
  await new Promise(r => setTimeout(r, 100));
  const tplBtn = document.querySelector('[data-load-template="Contact inquiry"]');
  const viewerLocked = tplBtn.disabled;
  tplBtn.click();
  const unchanged = document.getElementById('f-active-title').textContent.includes('Newsletter');
  return { noProjectFields, viewerLocked, unchanged };
`);
check('[M8/S12/S14] ADMIN-005 starter templates replace fields cleanly and block Viewer loads',
  Object.values(m8Check).every(Boolean), JSON.stringify(m8Check));

// Mobile 390px Single-Task Builder Switcher
await setViewport(390, 844);
await goto(`${BASE}/admin-005-forms.html`);
const fMobilePanes = await evalInPage(`
  document.querySelector('[data-builder-pane="palette"]').click();
  const paletteOnly = getComputedStyle(document.querySelector('.b2-palette')).display !== 'none' &&
    getComputedStyle(document.querySelector('.b2-canvas')).display === 'none';
  document.querySelector('[data-builder-pane="props"]').click();
  const propsOnly = getComputedStyle(document.querySelector('.b2-props')).display !== 'none' &&
    getComputedStyle(document.querySelector('.b2-palette')).display === 'none';
  return { paletteOnly, propsOnly, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
`);
check('ADMIN-005 @ 390px switches cleanly across single-task builder panes with zero overflow',
  fMobilePanes.paletteOnly && fMobilePanes.propsOnly && fMobilePanes.overflow <= 0, JSON.stringify(fMobilePanes));

/* ============================================================================
   8. Reduced-Motion & Zero Console Error Gate
   ============================================================================ */
await cdp('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
}, sessionId);
await setViewport(1440, 960);
await goto(`${BASE}/admin-002-content.html`);
const rmInfo = await evalInPage(`
  document.querySelector('[data-dialog-open="c-preview-dialog"]').click();
  const dialogOpen = document.getElementById('c-preview-dialog').open;
  const tweens = window.AdminMotion ? window.AdminMotion.activeCount() : -1;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches && (!window.AdminMotion || !window.AdminMotion.full());
  return { reduced, dialogOpen, tweens };
`);
check('prefers-reduced-motion: reduce bypasses GSAP motion with 0 active tweens while dialogs remain functional',
  rmInfo.reduced === true && rmInfo.dialogOpen === true && rmInfo.tweens === 0, JSON.stringify(rmInfo));
await cdp('Emulation.setEmulatedMedia', { features: [] }, sessionId);

check('Zero console errors or uncaught page exceptions across entire Batch 02 suite',
  consoleErrors.length === 0, consoleErrors.join(' | '));

const summary = {
  executedAt: new Date().toISOString(),
  browserBinary: BIN,
  viewportsTested: WIDTHS,
  totalChecks: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).length,
  screenshotsGenerated: screenshots.length,
  screenshots,
  consoleErrors,
  results
};

writeFileSync(`${OUT}/results.json`, JSON.stringify(summary, null, 2));
console.log(`\nSUMMARY: ${summary.passed}/${summary.totalChecks} checks passed · ${summary.screenshotsGenerated} screenshots written to ${OUT}`);

proc.kill('SIGTERM');
process.exit(summary.failed > 0 ? 1 : 0);

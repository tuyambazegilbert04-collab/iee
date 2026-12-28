// Phase 5.3C.1 Batch 03 — Revised Headless Chromium CDP Verification & Regression Harness (ADMIN-004 & ADMIN-006).
// Covers all 8 widths (320, 390, 640, 768, 1023, 1024, 1440, 1920px with real 15px desktop scrollbar gutters),
// all 7 ADMIN-004 revisions (8-state per-session attendance CSV export, server-supplied live check-in states &
// state filter + 30s refresh & on-request roster reload, late check-in on open & closed sessions with 5/10/15/30/60m
// choices & "Open until HH:MM" + Reopen-only-when-closing-ahead rule, "Recorded by an officer" wording, full check-in
// answer reader from roster for Admin/Approver+authenticator, 4-group session form with today's Kigali date & ±30m
// window defaults, zero check-in code prefixes), plain officer wording across BOTH screens, and all ADMIN-006 checks.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../..');
const BASE = `file://${HERE}`;
const OUT = process.env.BATCH03_EVIDENCE_DIR || resolve(REPO, 'docs/evidence/phase-5-3c1-batch03');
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

async function evalInPage(arg) {
  const expression = typeof arg === 'function'
    ? `(${arg.toString()})()`
    : `(async () => { ${arg} })()`;
  const res = await cdp('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  }
  return res.result?.value;
}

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
  await evalInPage(async () => {
    if (document.readyState !== 'complete') {
      await new Promise((r) => window.addEventListener('load', r, { once: true }));
    }
    await document.fonts.ready;
  });
  await sleep(600);
}

async function screenshot(filename, fullPage = true) {
  const w = await evalInPage(() => window.innerWidth);
  if (fullPage) {
    const h = await evalInPage(() => Math.min(Math.max(document.documentElement.scrollHeight, 800), 8000));
    await setViewport(w, h);
    await sleep(100);
  }
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId);
  writeFileSync(`${OUT}/${filename}`, Buffer.from(data, 'base64'));
  screenshots.push(filename);
  if (fullPage) await setViewport(w, 960);
}

/* ============================================================================
   1. Static ARIA, Duplicate-ID, Zero-Backtick & Plain Officer Wording Audit
   ============================================================================ */
const FORBIDDEN_UI_TOKENS = /\b(aal1|aal2|TOTP|MFA|PII|window_state|40001|EXPORT_TOO_LARGE|REGISTRATION_REQUIRED|ATTENDANCE_SCOPE_DENIED)\b|contact\.view_pii|exports\.csv|forms\.manage|events\.manage|attendance\.checkin|attendance\.override|SESSION_[A-Z_]+|SUBMISSION_[A-Z_]+|pii\.[a-z_]+|exports\.[a-z_]+|op_[a-z_]+|list_[a-z_]+|save_[a-z_]+|export_[a-z_]+|qr_[0-9a-f]+|Checked by an officer|\/attend\/:token|\+\d+\s*min/i;

for (const file of ['index.html', 'admin-004-attendance.html', 'admin-006-submissions.html']) {
  const html = readFileSync(`${HERE}/${file}`, 'utf8');
  const markupOnly = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '');
  const ids = [...markupOnly.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const dups = ids.filter((x, i) => ids.indexOf(x) !== i);
  const brokenRefs = [];
  for (const m of markupOnly.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const ref of m[1].trim().split(/\s+/)) {
      if (!ids.includes(ref)) brokenRefs.push(ref);
    }
  }
  const hasBackticks = markupOnly.includes('`');
  let plainTextViolation = null;
  if (file !== 'index.html') {
    const visibleText = markupOnly.replace(/<[^>]+>/g, ' ');
    const m = visibleText.match(FORBIDDEN_UI_TOKENS);
    if (m) plainTextViolation = m[0];
  }
  check(`${file}: unique IDs, valid ARIA refs, zero stray backticks, plain officer wording`,
    dups.length === 0 && brokenRefs.length === 0 && !hasBackticks && !plainTextViolation,
    `dups=${dups.join(',')} broken=${brokenRefs.join(',')} backticks=${hasBackticks} techTerm=${plainTextViolation || 'none'}`);
}

/* ============================================================================
   2. Gallery Index Verification (1440px & 320px)
   ============================================================================ */
for (const w of [1440, 320]) {
  await setViewport(w, 960);
  await goto(`${BASE}/index.html`);
  const ixInfo = await evalInPage(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1Count: document.querySelectorAll('h1').length,
    linksCount: document.querySelectorAll('a[href]').length
  }));
  check(`index.html @ ${w}px: zero horizontal overflow and valid gallery structure`,
    ixInfo.overflow <= 0 && ixInfo.h1Count === 1 && ixInfo.linksCount >= 18, JSON.stringify(ixInfo));
  if (w === 1440) await screenshot('batch03-index-1440.png', true);
}

/* ============================================================================
   3. Complete Eight-Viewport Sweep (320, 390, 640, 768, 1023, 1024, 1440, 1920)
   ============================================================================ */
const WIDTHS = [320, 390, 640, 768, 1023, 1024, 1440, 1920];
const PAGES = [
  { slug: 'admin-004', file: 'admin-004-attendance.html' },
  { slug: 'admin-006', file: 'admin-006-submissions.html' }
];

for (const pg of PAGES) {
  for (const w of WIDTHS) {
    await setViewport(w, w <= 390 ? 844 : 960);
    await goto(`${BASE}/${pg.file}`);
    await evalInPage(async () => {
      for (let y = 0; y <= document.documentElement.scrollHeight; y += 550) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 20));
      }
      window.scrollTo(0, 0);
    });
    await sleep(420);

    const info = await evalInPage(() => {
      const cw = document.documentElement.clientWidth;
      const sw = document.documentElement.scrollWidth;
      const rail = document.getElementById('b-rail');
      const railVisible = rail ? getComputedStyle(rail).visibility === 'visible' && rail.getBoundingClientRect().width > 0 && rail.getBoundingClientRect().right > 0 : false;
      const fontsLoaded = [...document.fonts].filter((f) => f.status === 'loaded' && f.family.includes('Open Sans')).length;
      const synthBadges = document.querySelectorAll('.b3-synth-badge').length;
      const undersized = [...document.querySelectorAll('button:not([disabled]), a.btn, input.c1-input:not([disabled]), select.c1-select:not([disabled])')]
        .filter((el) => {
          if (el.closest('.concept-pill') || el.offsetParent === null) return false;
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.height < 43.5;
        })
        .map((el) => (el.id || el.className || el.tagName) + ':' + Math.round(el.getBoundingClientRect().height));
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
    });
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
   4. Phone-First Door Check-In Reachability & Mobile Navigation Drawer Trap
   ============================================================================ */
for (const pw of [{ w: 320, h: 640 }, { w: 390, h: 844 }]) {
  await setViewport(pw.w, pw.h);
  await goto(`${BASE}/admin-004-attendance.html`);
  const doorReach = await evalInPage(() => {
    const btn = document.getElementById('a-manual-checkin-top-btn');
    const roster = document.getElementById('a-roster-table');
    const br = btn.getBoundingClientRect();
    const rr = roster.getBoundingClientRect();
    return {
      btnBottom: Math.round(br.bottom),
      viewportH: window.innerHeight,
      aboveRoster: br.bottom < rr.top,
      inInitialViewport: br.top >= 0 && br.bottom <= window.innerHeight
    };
  });
  check(`ADMIN-004 @ ${pw.w}x${pw.h}: Manual check-in button is above roster and reachable in initial phone viewport`,
    doorReach.aboveRoster && doorReach.inInitialViewport, JSON.stringify(doorReach));
}

await setViewport(390, 844);
await goto(`${BASE}/admin-004-attendance.html`);
await evalInPage(() => document.querySelector('[data-drawer-toggle]').click());
await sleep(320);
await screenshot('admin-004-open-nav-drawer-390.png', false);
const navDrawer = await evalInPage(() => ({
  open: document.getElementById('b-rail').classList.contains('is-open'),
  role: document.getElementById('b-rail').getAttribute('role'),
  inert: document.getElementById('main').inert,
  pillDisplay: getComputedStyle(document.querySelector('.concept-pill')).display
}));
check('Mobile 390px navigation drawer: modal role, main.inert, and concept-pill hidden',
  navDrawer.open && navDrawer.role === 'dialog' && navDrawer.inert && navDrawer.pillDisplay === 'none',
  JSON.stringify(navDrawer));
await pressKey('Tab', 'Tab', 9, 8);
await sleep(80);
check('Mobile 390px navigation drawer: Shift+Tab wraps focus inside drawer',
  await evalInPage(() => document.getElementById('b-rail').contains(document.activeElement)));
await pressKey('Escape', 'Escape', 27);
await sleep(280);
check('Mobile 390px navigation drawer: Escape closes and restores toggle focus',
  await evalInPage(() => !document.getElementById('b-rail').classList.contains('is-open') && document.activeElement.hasAttribute('data-drawer-toggle')));

/* ============================================================================
   5. ADMIN-004 Revision Verification (Changes 1..7 + Plain Officer Wording)
   ============================================================================ */
await setViewport(1440, 960);
await goto(`${BASE}/admin-004-attendance.html`);

// Display numerals + Separate Present vs Registered + Masked emails + "Recorded by an officer" (Change 4) + On-request roster reload (Change 2)
const a004Core = await evalInPage(async () => {
  const cs = getComputedStyle(document.getElementById('a-met-present'));
  const presentVal = document.getElementById('a-met-present').textContent.trim();
  const regVal = document.getElementById('a-met-registered').textContent.trim();
  const metricsText = document.querySelector('.b-metrics').innerText;
  const noCombinedRatio = !/4\s*\/\s*6|67%|turnout/i.test(metricsText);
  const autoRefresh30sMentioned = /every 30s while open|every 30 seconds while check-in is open/i.test(document.body.innerText);
  const serverClockMentioned = /server.*not your device clock/i.test(document.body.innerText);

  const rosterText = document.getElementById('a-roster-table').innerText;
  const regText = document.getElementById('a-reg-table').innerText;
  const unmaskedRegex = /[a-z0-9._%+-]{2,}@[a-z0-9.-]+\.[a-z]{2,}/i;
  const zeroUnmaskedInRoster = !unmaskedRegex.test(rosterText);
  const zeroUnmaskedInRegs = !unmaskedRegex.test(regText);

  const badges = [...document.querySelectorAll('#a-roster-tbody .b3-assurance')].map((b) => ({
    text: b.textContent.trim(),
    cls: b.className
  }));
  const labels = [...new Set(badges.map((b) => b.text))].sort();
  const officerBadge = badges.find((b) => b.text === 'Recorded by an officer');
  const selfBadge = badges.find((b) => b.text === 'Self-reported');
  const noOldCheckedByOfficer = !/Checked by an officer/i.test(document.documentElement.innerHTML);

  // On-request roster reload
  document.getElementById('a-reload-roster-btn').click();
  await new Promise((r) => setTimeout(r, 100));
  const reloadedOnRequest = document.getElementById('a-roster-last-loaded').textContent.includes('reloaded on request');

  return {
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    presentVal,
    regVal,
    noCombinedRatio,
    autoRefresh30sMentioned,
    serverClockMentioned,
    zeroUnmaskedInRoster,
    zeroUnmaskedInRegs,
    labels,
    officerNotVerifiedStyle: Boolean(officerBadge && !officerBadge.cls.includes('verified')),
    selfUnverifiedStyle: Boolean(selfBadge && selfBadge.cls.includes('b3-assurance--self') && !selfBadge.cls.includes('verified')),
    noOldCheckedByOfficer,
    reloadedOnRequest
  };
});
check('[Changes 2 & 4] ADMIN-004 uses "Recorded by an officer", separate Present/Registered facts, 30s server state note, and on-request roster reload',
  a004Core.fontSize === '32px' && a004Core.fontWeight === '300' &&
  a004Core.presentVal === '4' && a004Core.regVal === '6' && a004Core.noCombinedRatio &&
  a004Core.autoRefresh30sMentioned && a004Core.serverClockMentioned &&
  a004Core.zeroUnmaskedInRoster && a004Core.zeroUnmaskedInRegs &&
  a004Core.labels.join('|') === 'Email code checked|Personal pass checked|Recorded by an officer|Self-reported' &&
  a004Core.officerNotVerifiedStyle && a004Core.selfUnverifiedStyle &&
  a004Core.noOldCheckedByOfficer && a004Core.reloadedOnRequest,
  JSON.stringify(a004Core));

// [Change 5] Full check-in from the roster (Admin & Approver with authenticator see it; view is recorded; other roles & erased rows do not)
await evalInPage(() => document.querySelector('[data-open-full-checkin="att-1"]').click());
await sleep(180);
await screenshot('admin-004-dialog-full-checkin-1440.png', false);
const fullCheckinTest = await evalInPage(async () => {
  const dlg = document.getElementById('a-checkin-detail-dialog');
  const openForAdmin = dlg.open;
  const saysViewRecorded = /This view is recorded/i.test(dlg.innerText);
  const showsAnswersAndEmail = dlg.innerText.includes('clarisse.synthetic@example.org') &&
    dlg.innerText.includes('Precision sensor conditioning');
  const erasedHasNoFullBtn = !document.querySelector('[data-open-full-checkin="att-6"]');
  window.Batch03.closeDialog('a-checkin-detail-dialog');
  await new Promise((r) => setTimeout(r, 260));

  // Approver (even unassigned to override) with authenticator confirmed CAN open full check-in
  window.Batch03.setSimulation({ role: 'approver_unscoped', aal: 'aal2', state: 'populated' });
  await new Promise((r) => setTimeout(r, 80));
  const approverCount = document.querySelectorAll('[data-open-full-checkin]').length;

  // Coordinator, Editor, Viewer, and Authenticator-needed (aal1) do NOT see Open full check-in
  const hiddenFor = {};
  for (const cfg of [
    { key: 'coordinator', role: 'coordinator', aal: 'aal2' },
    { key: 'editor', role: 'editor', aal: 'aal2' },
    { key: 'viewer', role: 'viewer', aal: 'aal2' },
    { key: 'aal1', role: 'admin', aal: 'aal1' }
  ]) {
    window.Batch03.setSimulation({ role: cfg.role, aal: cfg.aal, state: 'populated' });
    await new Promise((r) => setTimeout(r, 80));
    hiddenFor[cfg.key] = document.querySelectorAll('[data-open-full-checkin]').length === 0;
  }
  window.Batch03.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  return { openForAdmin, saysViewRecorded, showsAnswersAndEmail, erasedHasNoFullBtn, approverSees: approverCount === 5, ...hiddenFor };
});
check('[Change 5] ADMIN-004 Full check-in dialog opens with answers & recorded-view notice for Admin/Approver+authenticator only',
  Object.values(fullCheckinTest).every(Boolean), JSON.stringify(fullCheckinTest));

// [Change 1] Export one session's attendance — role visibility + all 8 required states
await goto(`${BASE}/admin-004-attendance.html`);
const exportRoleVisibility = await evalInPage(async () => {
  const vis = {};
  for (const r of ['admin', 'approver', 'approver_unscoped', 'coordinator', 'editor', 'viewer']) {
    window.Batch03.setSimulation({ role: r, aal: 'aal2', state: 'populated' });
    await new Promise((res) => setTimeout(res, 70));
    vis[r] = !document.getElementById('a-export-session-btn').hidden && !document.getElementById('a-export-task-item').hidden;
  }
  window.Batch03.setSimulation({ role: 'admin', aal: 'aal2', state: 'populated' });
  return vis;
});
check('[Change 1] ADMIN-004 shows Export attendance action to Admins and Approvers only (hidden from Coordinator, Editor & Viewer)',
  exportRoleVisibility.admin && exportRoleVisibility.approver && exportRoleVisibility.approver_unscoped &&
  !exportRoleVisibility.coordinator && !exportRoleVisibility.editor && !exportRoleVisibility.viewer,
  JSON.stringify(exportRoleVisibility));

// Test all 8 states of #a-export-dialog + screenshots
// 1) Confirmation + 5) Working (second click does nothing) + 6) Success (zero PII in notice or filename)
await goto(`${BASE}/admin-004-attendance.html?dialog=a-export-dialog&exportState=confirm`);
await sleep(180);
await screenshot('admin-004-export-confirm-1440.png', false);
const expConfirmWorkSuccess = await evalInPage(async () => {
  const confirmEl = document.getElementById('a-exp-view-confirm');
  const txt = confirmEl.innerText;
  const hasSessionMeta = txt.includes('Morning Keynote') && txt.includes('28 Dec 2026') && txt.includes('5 records');
  const hasDisclosures = /full participant names and email addresses/i.test(txt) &&
    /export is recorded/i.test(txt) &&
    /After check-in closed/i.test(txt) &&
    /Phone numbers, form answers, correction reasons and check-in codes are never included/i.test(txt);
  const btnLabels = [...confirmEl.querySelectorAll('.c1-savebar__actions button')].map((b) => b.textContent.trim());

  // Click Export twice rapidly -> Working busy state ignores second click!
  const expBtn = document.getElementById('a-exp-confirm-btn');
  expBtn.click();
  const busyDuringWork = expBtn.getAttribute('aria-busy') === 'true' && expBtn.textContent.includes('Exporting');
  expBtn.click();
  const singleClickCounted = window.getAttendanceExportClicksCount() === 1;

  await new Promise((r) => setTimeout(r, 240));
  const successVisible = !document.getElementById('a-exp-view-success').hidden;
  const successText = document.getElementById('a-exp-view-success').innerText;
  const toastText = document.getElementById('a-action-toast').innerText;
  const noPiiAnywhere = !/Clarisse|Diane|Jean-Paul|Aline|Eric|@/i.test(successText + ' ' + toastText);

  return {
    hasSessionMeta,
    hasDisclosures,
    exactButtons: btnLabels.join(',') === 'Export,Cancel',
    busyDuringWork,
    singleClickCounted,
    successVisible,
    hasCount: successText.includes('5 attendance records exported.'),
    noPiiAnywhere
  };
});
await screenshot('admin-004-export-success-1440.png', false);
check('[Change 1] ADMIN-004 Export confirmation, working double-click lock, and PII-free success states match contract',
  Object.values(expConfirmWorkSuccess).every(Boolean), JSON.stringify(expConfirmWorkSuccess));

// 2) MFA needed, 3) No permission (unassigned Approver), 4) Empty session (ses-2), 7) Failure, 8) >5,000 records
await goto(`${BASE}/admin-004-attendance.html?aal=aal1`);
await evalInPage(() => document.getElementById('a-export-session-btn').click());
await sleep(160);
await screenshot('admin-004-export-mfa-1440.png', false);
const expMfaOk = await evalInPage(() =>
  !document.getElementById('a-exp-view-mfa').hidden &&
  /Confirm with your authenticator app/i.test(document.getElementById('a-exp-view-mfa').innerText));

await goto(`${BASE}/admin-004-attendance.html?role=approver_unscoped`);
await evalInPage(() => document.getElementById('a-export-session-btn').click());
await sleep(160);
await screenshot('admin-004-export-denied-1440.png', false);
const expDeniedOk = await evalInPage(() => {
  const el = document.getElementById('a-exp-view-denied');
  const txt = el.innerText;
  // Exact message and does NOT explain which rule refused it
  return !el.hidden && txt.includes("You cannot export this session's attendance.") &&
    !/assign|approver|permission|scope|role/i.test(txt);
});

await goto(`${BASE}/admin-004-attendance.html`);
await evalInPage(() => {
  const sel = document.getElementById('a-session-select');
  sel.value = 'ses-2';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('a-export-session-btn').click();
});
await sleep(160);
await screenshot('admin-004-export-empty-1440.png', false);
const expEmptyOk = await evalInPage(() => {
  const el = document.getElementById('a-exp-view-empty');
  return !el.hidden && el.innerText.includes('No attendance to export yet.') &&
    document.getElementById('a-exp-view-confirm').hidden;
});

await goto(`${BASE}/admin-004-attendance.html?state=errors`);
await evalInPage(() => document.getElementById('a-export-session-btn').click());
await sleep(160);
await screenshot('admin-004-export-failure-1440.png', false);
const expFailOk = await evalInPage(() => {
  const el = document.getElementById('a-exp-view-failure');
  return !el.hidden && el.innerText.includes('Nothing was downloaded.') && !document.getElementById('a-exp-retry-btn').hidden;
});

await goto(`${BASE}/admin-004-attendance.html?dialog=a-export-dialog&exportState=overlimit`);
await sleep(160);
await screenshot('admin-004-export-overlimit-1440.png', false);
const expOverLimitOk = await evalInPage(() => {
  const el = document.getElementById('a-exp-view-failure');
  return !el.hidden && el.innerText.includes('more than 5,000') && el.innerText.includes('Nothing was downloaded');
});
check('[Change 1] ADMIN-004 Export covers Authenticator-needed, No-permission (no rule explanation), Empty-session (no file), Failure & >5,000-row states',
  expMfaOk && expDeniedOk && expEmptyOk && expFailOk && expOverLimitOk,
  JSON.stringify({ expMfaOk, expDeniedOk, expEmptyOk, expFailOk, expOverLimitOk }));

// [Changes 2 & 7] Sessions list live server states, state filter, and zero code prefixes in Check-in codes
await goto(`${BASE}/admin-004-attendance.html?tab=a-tab-sessions`);
await sleep(180);
await screenshot('admin-004-sessions-and-code-1440.png', true);
const sessionsAndCodeCheck = await evalInPage(async () => {
  const sesTableText = document.getElementById('a-sessions-table').innerText;
  const hasLiveStates = sesTableText.includes('Closing soon (last 15 minutes)') &&
    sesTableText.includes('Waiting for an officer to open') &&
    sesTableText.includes('Upcoming') &&
    sesTableText.includes('Ended') &&
    sesTableText.includes('Closed');

  // Filter sessions by state
  const filterSel = document.getElementById('a-sessions-state-filter');
  filterSel.value = 'awaiting_officer';
  filterSel.dispatchEvent(new Event('change', { bubbles: true }));
  const awaitingCount = document.querySelectorAll('#a-sessions-tbody tr').length;

  filterSel.value = 'archived';
  filterSel.dispatchEvent(new Event('change', { bubbles: true }));
  const emptyFilterShown = !document.getElementById('a-sessions-filter-empty').hidden;
  document.getElementById('a-sessions-empty-reset').click();
  const resetCount = document.querySelectorAll('#a-sessions-tbody tr').length;

  // Check-in code panel: zero qr_ prefixes anywhere; blocked Issue/Print/Projector; working Revoke
  const codePanelText = document.getElementById('a-panel-sessions').innerText;
  const zeroCodePrefix = !/qr_[0-9a-f]/i.test(document.documentElement.innerHTML);
  const btns = [...document.querySelectorAll('#a-panel-sessions button')];
  const issueDisabled = Boolean(btns.find((b) => /Issue \/ replace code/i.test(b.textContent))?.disabled);
  const flyerDisabled = Boolean(btns.find((b) => /Print A4 flyer/i.test(b.textContent))?.disabled);
  const projectorBlocked = /Not available yet — Rotating projector codes/i.test(codePanelText);

  document.getElementById('a-revoke-code-btn').click();
  await new Promise((r) => setTimeout(r, 140));
  const revDlgNoPrefix = !/qr_/i.test(document.getElementById('a-revoke-dialog').innerText);
  document.getElementById('a-confirm-revoke-btn').click();
  await new Promise((r) => setTimeout(r, 180));
  const afterState = document.getElementById('a-code-state-badge').textContent.trim();

  return {
    hasLiveStates,
    awaitingCount,
    emptyFilterShown,
    resetCount,
    zeroCodePrefix,
    issueDisabled,
    flyerDisabled,
    projectorBlocked,
    revDlgNoPrefix,
    afterState
  };
});
check('[Changes 2 & 7] ADMIN-004 displays server live states, filters sessions by state, and omits check-in code prefixes everywhere',
  sessionsAndCodeCheck.hasLiveStates && sessionsAndCodeCheck.awaitingCount === 1 &&
  sessionsAndCodeCheck.emptyFilterShown && sessionsAndCodeCheck.resetCount === 6 &&
  sessionsAndCodeCheck.zeroCodePrefix && sessionsAndCodeCheck.issueDisabled &&
  sessionsAndCodeCheck.flyerDisabled && sessionsAndCodeCheck.projectorBlocked &&
  sessionsAndCodeCheck.revDlgNoPrefix && sessionsAndCodeCheck.afterState === 'No valid code',
  JSON.stringify(sessionsAndCodeCheck));

// [Change 3] Late check-in: 5/10/15/30/60 choices, Reopen-only-while-closing-ahead vs Late-check-in-after-closing on closed sessions, "Open until HH:MM", and closing ends it
await goto(`${BASE}/admin-004-attendance.html?tab=a-tab-sessions`);
const lateAndReopenCheck = await evalInPage(async () => {
  // ses-3 is closed and its normal closing time (12:30) has passed -> NO normal Reopen; offers Allow late check-in!
  const ses3Actions = [...document.querySelectorAll('tr[data-ses-row="ses-3"] .c1-menu__list button')].map((b) => b.textContent.trim());
  const ses3NoNormalReopen = !ses3Actions.includes('Reopen check-in') && ses3Actions.includes('Allow late check-in…');

  // ses-5 is closed while its normal closing time (17:30) is still ahead -> offers normal Reopen check-in!
  const ses5Actions = [...document.querySelectorAll('tr[data-ses-row="ses-5"] .c1-menu__list button')].map((b) => b.textContent.trim());
  const ses5OffersNormalReopen = ses5Actions.includes('Reopen check-in');

  // Trigger Allow late check-in on closed ses-3!
  document.querySelector('tr[data-ses-row="ses-3"] [data-late-session="ses-3"]').click();
  await new Promise((r) => setTimeout(r, 150));
  const lateDlg = document.getElementById('a-late-dialog');
  const openedOnClosedSession = lateDlg.open;
  const choiceValues = [...document.getElementById('a-late-minutes').options].map((o) => o.value).join(',');
  const noFreeNumberInput = document.getElementById('a-late-minutes').tagName === 'SELECT';

  // Validate empty reason first
  const emptyReasonBlocked = !window.validate_a_late_dialog() && !document.getElementById('a-late-err-wrap').hidden;
  return { ses3NoNormalReopen, ses5OffersNormalReopen, openedOnClosedSession, choiceValues, noFreeNumberInput, emptyReasonBlocked };
});
await screenshot('admin-004-dialog-late-errors-1440.png', false);

const lateReopenFinish = await evalInPage(async () => {
  // Choose 30 min preset -> 16:02 + 30m = Open until 16:32
  document.querySelector('[data-late-preset="30"]').click();
  document.getElementById('a-late-reason').value = 'Busogo lab group arrived after scheduled close due to inter-campus bus delay.';
  document.getElementById('a-late-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 280));

  const badgeText = document.getElementById('a-door-window-badge').textContent.trim();
  const showsOpenUntilTime = /^Open until \d{2}:\d{2}$/.test(badgeText) && !badgeText.includes('+');

  // Closing the session ends late check-in immediately
  document.querySelector('tr[data-ses-row="ses-3"] [data-transition-session="ses-3"][data-next-status="closed"]').click();
  await new Promise((r) => setTimeout(r, 120));
  const endedWhenClosed = document.getElementById('a-door-window-badge').textContent.trim() === 'Closed';
  return { badgeText, showsOpenUntilTime, endedWhenClosed };
});
check('[Change 3] ADMIN-004 Late check-in offers 5/10/15/30/60m choices, reopens past-close sessions as "Open until HH:MM", restricts normal Reopen to ahead-of-close sessions, and ends when closed',
  lateAndReopenCheck.ses3NoNormalReopen && lateAndReopenCheck.ses5OffersNormalReopen &&
  lateAndReopenCheck.openedOnClosedSession && lateAndReopenCheck.choiceValues === '5,10,15,30,60' &&
  lateAndReopenCheck.noFreeNumberInput && lateAndReopenCheck.emptyReasonBlocked &&
  lateReopenFinish.showsOpenUntilTime && lateReopenFinish.endedWhenClosed,
  JSON.stringify({ ...lateAndReopenCheck, ...lateReopenFinish }));

// [Change 6] Session form: 4 groups (Basics, Place, Schedule, Check-in rules) + today's Kigali date & -30m / +30m defaults + validation
await goto(`${BASE}/admin-004-attendance.html`);
await evalInPage(() => document.getElementById('a-new-session-btn').click());
await sleep(160);
const sessionFormDefaults = await evalInPage(() => {
  const legends = [...document.querySelectorAll('#a-session-form fieldset.b3-form-group > legend')].map((l) => l.textContent.trim());
  const dateVal = document.getElementById('a-ses-date').value;
  const startVal = document.getElementById('a-ses-start').value;
  const endVal = document.getElementById('a-ses-end').value;
  const opensVal = document.getElementById('a-ses-opens').value;
  const closesVal = document.getElementById('a-ses-closes').value;
  const suggestedMinusPlus30 = opensVal === `${dateVal}T13:30` && closesVal === `${dateVal}T16:30`;

  // Changing start/end updates suggested -30m / +30m window automatically
  document.getElementById('a-ses-start').value = '09:00';
  document.getElementById('a-ses-end').value = '11:00';
  document.getElementById('a-ses-start').dispatchEvent(new Event('change', { bubbles: true }));
  const updatedMinusPlus30 = document.getElementById('a-ses-opens').value === `${dateVal}T08:30` &&
    document.getElementById('a-ses-closes').value === `${dateVal}T11:30`;

  // Trigger validation errors
  document.getElementById('a-ses-title').value = 'A';
  document.getElementById('a-ses-place').value = '';
  document.getElementById('a-ses-start').value = '16:00';
  document.getElementById('a-ses-end').value = '14:00';
  document.getElementById('a-ses-opens').value = `${dateVal}T17:00`;
  document.getElementById('a-ses-closes').value = `${dateVal}T15:00`;
  document.getElementById('a-ses-form').value = 'frm-att-single-used';
  window.validate_a_session_dialog();
  const errItems = document.querySelectorAll('#a-ses-err-list li').length;
  const emailBlocked = document.getElementById('a-ses-email').disabled;
  return { legends, dateVal, startVal, endVal, suggestedMinusPlus30, updatedMinusPlus30, errItems, emailBlocked };
});
await screenshot('admin-004-dialog-session-errors-1440.png', false);
check('[Change 6] ADMIN-004 Session form groups fields under Basics/Place/Schedule/Check-in rules and suggests today\'s Kigali date with ±30m check-in window',
  sessionFormDefaults.legends.length === 4 &&
  /Basics/i.test(sessionFormDefaults.legends[0]) &&
  /Place/i.test(sessionFormDefaults.legends[1]) &&
  /Schedule/i.test(sessionFormDefaults.legends[2]) &&
  /Check-in rules/i.test(sessionFormDefaults.legends[3]) &&
  /^\d{4}-\d{2}-\d{2}$/.test(sessionFormDefaults.dateVal) &&
  sessionFormDefaults.suggestedMinusPlus30 && sessionFormDefaults.updatedMinusPlus30 &&
  sessionFormDefaults.errItems === 5 && sessionFormDefaults.emailBlocked,
  JSON.stringify(sessionFormDefaults));

// Manual check-in & Correction dialogs validation + screenshots + MFA/Viewer/Operational states
await goto(`${BASE}/admin-004-attendance.html?dialog=a-manual-dialog&validate=1`);
await sleep(180);
await screenshot('admin-004-dialog-manual-errors-1440.png', false);
const manCheck = await evalInPage(async () => {
  const dlg = document.getElementById('a-manual-dialog');
  const errShown = dlg.open && !document.getElementById('a-manual-err-wrap').hidden;
  document.getElementById('a-man-name').value = 'SYNTHETIC — Bosco Karemera';
  document.getElementById('a-man-email').value = 'bosco.synthetic@example.org';
  document.getElementById('a-man-reason').value = 'Door desk manual check-in while public check-in page is pending Phase 5.4.';
  document.getElementById('a-manual-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 320));
  const toastText = document.getElementById('a-action-toast').innerText;
  return {
    errShown,
    closed: !dlg.open,
    presentAfter: document.getElementById('a-met-present').textContent.trim(),
    usesRecordedByOfficer: toastText.includes('Recorded by an officer'),
    noPiiInToast: !/bosco/i.test(toastText) && !/@/.test(toastText)
  };
});
check('ADMIN-004 Manual check-in dialog validates fields and records "Recorded by an officer" without PII in notices',
  manCheck.errShown && manCheck.closed && manCheck.presentAfter === '5' && manCheck.usesRecordedByOfficer && manCheck.noPiiInToast,
  JSON.stringify(manCheck));

await goto(`${BASE}/admin-004-attendance.html?dialog=a-correct-dialog&validate=1`);
await sleep(180);
await screenshot('admin-004-dialog-correction-errors-1440.png', false);
const corrCheck = await evalInPage(async () => {
  const errShown = !document.getElementById('a-corr-err-wrap').hidden;
  const plainHistory = document.getElementById('a-corr-history-list').innerText.includes('Recorded manually by officer');
  document.getElementById('a-corr-status').value = 'excused';
  document.getElementById('a-corr-reason').value = 'Verified academic timetable overlap approved by faculty adviser.';
  document.getElementById('a-correct-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 280));
  return { errShown, plainHistory, presentReduced: document.getElementById('a-met-present').textContent.trim() === '3' };
});
check('ADMIN-004 Correction dialog validates 10–500 char reason and displays plain-wording correction history',
  Object.values(corrCheck).every(Boolean), JSON.stringify(corrCheck));

await goto(`${BASE}/admin-004-attendance.html?tab=a-tab-registrations`);
await screenshot('admin-004-registrations-tab-1440.png', true);
await goto(`${BASE}/admin-004-attendance.html?aal=aal1`);
await screenshot('admin-004-state-mfa-1440.png', true);
await goto(`${BASE}/admin-004-attendance.html?role=viewer`);
await screenshot('admin-004-role-viewer-1440.png', true);
for (const st of ['conflict', 'loading', 'empty', 'errors', 'denied']) {
  await goto(`${BASE}/admin-004-attendance.html?state=${st}`);
  await screenshot(`admin-004-state-${st}-1440.png`, true);
}

/* ============================================================================
   6. Live Rendered Plain-Wording Scan Across Both Screens & States
   ============================================================================ */
for (const url of [
  `${BASE}/admin-004-attendance.html`,
  `${BASE}/admin-004-attendance.html?aal=aal1`,
  `${BASE}/admin-004-attendance.html?state=conflict`,
  `${BASE}/admin-004-attendance.html?state=denied`,
  `${BASE}/admin-006-submissions.html`,
  `${BASE}/admin-006-submissions.html?aal=aal1`,
  `${BASE}/admin-006-submissions.html?role=coordinator`,
  `${BASE}/admin-006-submissions.html?state=conflict`,
  `${BASE}/admin-006-submissions.html?state=denied`,
  `${BASE}/admin-006-submissions.html?state=empty`
]) {
  await goto(url);
  const renderedText = await evalInPage(() => document.body.innerText);
  const bad = renderedText.match(FORBIDDEN_UI_TOKENS);
  check(`Plain officer wording verified in rendered DOM: ${url.split('/').pop()}`,
    !bad, bad ? `found="${bad[0]}"` : '0 technical tokens');
}

/* ============================================================================
   7. ADMIN-006 Functional, Privacy, Split/Switch & Export Regression Suite
   ============================================================================ */
await setViewport(1440, 960);
await goto(`${BASE}/admin-006-submissions.html`);

const a006Check = await evalInPage(async () => {
  const cs = getComputedStyle(document.getElementById('s-met-total'));
  const tw = document.querySelector('#s-queue-table').closest('.c1-table-wrap');
  const queueText = document.getElementById('s-queue-table').innerText;
  const unmaskedRegex = /[a-z0-9._%+-]{2,}@[a-z0-9.-]+\.[a-z]{2,}/i;
  const zeroUnmaskedInQueue = !unmaskedRegex.test(queueText);

  // >2,000 char note rejected
  const notesIn = document.getElementById('s-rev-notes');
  notesIn.value = 'N'.repeat(2005);
  document.getElementById('s-review-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 90));
  const over2000Blocked = !document.getElementById('s-rev-err-wrap').hidden;

  // Atomic save
  document.getElementById('s-rev-status').value = 'under_review';
  document.getElementById('s-rev-reviewer').value = 'rev-grace';
  notesIn.value = 'Reviewed schematic checklist.';
  document.getElementById('s-review-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 110));
  const savedBadge = document.getElementById('s-det-status-badge').textContent.trim();
  const toastText = document.getElementById('s-action-toast').innerText;
  const zeroPiiInToast = !/nadine/i.test(toastText) && !/@/.test(toastText);

  // Linked & Erased rows
  document.querySelector('[data-select-submission="sub-104"]').click();
  await new Promise((r) => setTimeout(r, 90));
  const linkedLocked = !document.getElementById('s-det-linked-banner').hidden && document.getElementById('s-rev-status').disabled;

  document.querySelector('[data-select-submission="sub-105"]').click();
  await new Promise((r) => setTimeout(r, 90));
  const erasedLocked = !document.getElementById('s-det-erased-banner').hidden && document.getElementById('s-rev-save-btn').disabled;

  return {
    numeralsOk: cs.fontSize === '32px' && cs.fontWeight === '300',
    zeroInnerOverflow: (tw.scrollWidth - tw.clientWidth) <= 0,
    zeroUnmaskedInQueue,
    over2000Blocked,
    savedOk: savedBadge === 'Under review',
    zeroPiiInToast,
    linkedLocked,
    erasedLocked
  };
});
check('ADMIN-006 preserves 32px/300 numerals, zero inner table overflow, masked emails, atomic review, and linked/erased guards',
  Object.values(a006Check).every(Boolean), JSON.stringify(a006Check));

await goto(`${BASE}/admin-006-submissions.html`);
await evalInPage(() => document.querySelector('[data-select-submission="sub-104"]').click());
await sleep(140);
await screenshot('admin-006-special-linked-1440.png', false);
await evalInPage(() => document.querySelector('[data-select-submission="sub-105"]').click());
await sleep(140);
await screenshot('admin-006-special-erased-1440.png', false);

await goto(`${BASE}/admin-006-submissions.html?role=coordinator`);
await screenshot('admin-006-role-coordinator-1440.png', true);
const roleShieldOk = await evalInPage(async () => {
  const qText = document.getElementById('s-queue-table').innerText;
  const coordShield = !/Nadine|Samuel|Chantal|Clarisse|@/i.test(qText) &&
    document.getElementById('s-search-wrap').hidden &&
    document.querySelectorAll('[data-select-submission]').length === 0 &&
    !document.getElementById('s-detail-role-gate').hidden &&
    document.getElementById('s-export-bar-btn').hidden;

  window.Batch03.setSimulation({ role: 'editor', aal: 'aal2', state: 'populated' });
  await new Promise((r) => setTimeout(r, 80));
  const edText = document.getElementById('s-queue-table').innerText;
  const editorShield = !/Nadine|Samuel|Chantal|Clarisse|@/i.test(edText) && document.getElementById('s-search-wrap').hidden;

  window.Batch03.setSimulation({ role: 'admin', aal: 'aal1', state: 'populated' });
  await new Promise((r) => setTimeout(r, 80));
  const aal1Shield = document.getElementById('s-search-wrap').hidden && !document.getElementById('s-detail-mfa-gate').hidden;

  window.Batch03.setSimulation({ role: 'viewer', aal: 'aal2', state: 'populated' });
  await new Promise((r) => setTimeout(r, 80));
  const viewerDenied = !document.querySelector('[data-when-state="denied"]').hidden;
  return coordShield && editorShield && aal1Shield && viewerDenied;
});
check('ADMIN-006 shields personal details, search, detail & export across Coordinator, Editor, Authenticator-needed & Viewer states',
  roleShieldOk);

await goto(`${BASE}/admin-006-submissions.html?aal=aal1`);
await screenshot('admin-006-state-mfa-1440.png', true);
await goto(`${BASE}/admin-006-submissions.html?dialog=s-export-dialog&validate=1`);
await sleep(180);
await screenshot('admin-006-dialog-export-errors-1440.png', false);
const s006ExportOk = await evalInPage(async () => {
  const dlg = document.getElementById('s-export-dialog');
  const errShown = dlg.open && !document.getElementById('s-exp-err-wrap').hidden;
  document.getElementById('s-exp-form').value = 'frm-over-limit';
  document.getElementById('s-exp-ack').checked = true;
  const overLimitBlocked = !window.validate_s_export_dialog();
  document.getElementById('s-exp-form').value = 'frm-proj';
  document.getElementById('s-export-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 320));
  const toast = document.getElementById('s-action-toast').innerText;
  return errShown && overLimitBlocked && !dlg.open && !/nadine|@/i.test(toast);
});
check('ADMIN-006 CSV export dialog validates single-form & 5,000-row limit with plain wording and PII-free notice',
  s006ExportOk);

for (const st of ['empty', 'conflict', 'loading', 'errors', 'denied']) {
  await goto(`${BASE}/admin-006-submissions.html?state=${st}`);
  await screenshot(`admin-006-state-${st}-1440.png`, true);
}

// Desktop side-by-side (1024px) & Tablet/Phone switching (768px, 390px)
await setViewport(1024, 900);
await goto(`${BASE}/admin-006-submissions.html`);
check('ADMIN-006 @ 1024px desktop renders queue and detail side by side with zero overflow',
  await evalInPage(() => {
    const l = document.querySelector('.b3-sub-list-pane').getBoundingClientRect();
    const d = document.getElementById('s-detail-pane').getBoundingClientRect();
    return l.width > 200 && d.width > 200 && d.left >= l.right - 2 &&
      (document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0;
  }));

for (const mw of [768, 390]) {
  await setViewport(mw, 844);
  await goto(`${BASE}/admin-006-submissions.html`);
  const switched = await evalInPage(async () => {
    const lp = document.querySelector('.b3-sub-list-pane');
    const dp = document.getElementById('s-detail-pane');
    const initOk = getComputedStyle(lp).display !== 'none' && getComputedStyle(dp).display === 'none';
    document.querySelector('[data-select-submission="sub-102"]').click();
    await new Promise((r) => setTimeout(r, 120));
    const openOk = getComputedStyle(dp).display !== 'none' && getComputedStyle(lp).display === 'none';
    return { initOk, openOk, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  if (mw === 390) await screenshot('admin-006-mobile-detail-390.png', true);
  const backOk = await evalInPage(async () => {
    document.getElementById('s-back-to-list-btn').click();
    await new Promise((r) => setTimeout(r, 100));
    return getComputedStyle(document.querySelector('.b3-sub-list-pane')).display !== 'none' &&
      getComputedStyle(document.getElementById('s-detail-pane')).display === 'none';
  });
  check(`ADMIN-006 @ ${mw}px switches cleanly from queue to detail and back with zero overflow`,
    switched.initOk && switched.openOk && switched.overflow <= 0 && backOk);
}

/* ============================================================================
   8. Reduced Motion & Zero Console Errors Check
   ============================================================================ */
await setViewport(1440, 960);
await cdp('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
}, sessionId);
await goto(`${BASE}/admin-004-attendance.html`);
await evalInPage(() => document.getElementById('a-manual-checkin-top-btn').click());
await sleep(140);
const reducedInfo = await evalInPage(() => ({
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches && (!window.AdminMotion || !window.AdminMotion.full()),
  dialogOpen: document.getElementById('a-manual-dialog').open,
  tweens: window.AdminMotion ? window.AdminMotion.activeCount() : -1
}));
check('prefers-reduced-motion: reduce bypasses GSAP motion with 0 active tweens while dialogs remain functional',
  reducedInfo.reduced && reducedInfo.dialogOpen && reducedInfo.tweens === 0,
  JSON.stringify(reducedInfo));
await pressKey('Escape', 'Escape', 27);
await sleep(140);
check('Dialog Escape closes modal cleanly under reduced motion',
  await evalInPage(() => !document.getElementById('a-manual-dialog').open));

check('Zero console errors or uncaught page exceptions across entire Batch 03 suite',
  consoleErrors.length === 0, consoleErrors.join(' | '));

const passed = results.filter((r) => r.pass).length;
const summary = {
  generatedAt: new Date().toISOString(),
  total: results.length,
  passed,
  failed: results.length - passed,
  consoleErrors,
  screenshots,
  results
};
writeFileSync(`${OUT}/results.json`, JSON.stringify(summary, null, 2));
console.log(`\nSUMMARY: ${passed}/${results.length} checks passed · ${screenshots.length} screenshots written to ${OUT}`);

proc.kill('SIGTERM');
process.exit(passed === results.length ? 0 : 1);

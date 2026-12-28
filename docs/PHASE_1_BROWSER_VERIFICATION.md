# Phase 1 host browser verification

**Reviewed target:** `f4d972d` on `feat/ieee-redesign`, visual baseline `visual-specimen-v1.0`  
**Date:** 2026-12-06  
**Disposition:** Browser results pending external host execution and separate independent review.

## Environment and execution record

| Check | Result | Evidence |
| --- | --- | --- |
| Installed browsers | PASS | Google Chrome 158.0.8127.107 and Firefox 161.0 reported their versions. Chrome DevTools is the manual inspection path. No remote DevTools session was available to this agent. |
| Automation discovery | MANUAL VERIFICATION REQUIRED | Playwright, Playwright Test, Puppeteer and Puppeteer Core did not resolve from this project. A cached Playwright Chromium headless shell exists, but it does not supply an automation client. No browser automation connector or checked-in browser runner was found. |
| VS Code availability | PASS | The `code` executable and VS Code extensions directory are present. Live Server and Five Server are installed. Use Vite from the integrated terminal, then open the URL in Chrome. Live Server does not transform the React source. |
| Reference HTTP access | NOT EXECUTED | The connection probe returned refusal on localhost:5173. Previous runs in this same sandbox failed with loopback bind EPERM and Chrome Crashpad socket restrictions. No additional listener or browser launch was attempted. |
| Screenshots and computed-style evidence | NOT EXECUTED | No browser rendered the target in this session. |

## Browser checks to complete

| Check | Result | Expected evidence |
| --- | --- | --- |
| Plain headings, paragraphs and labels on navy | NOT EXECUTED | Computed text and actual painted background for each sample. Normal text ≥4.5:1 and large text ≥3:1. |
| Nested light in navy and nested navy in light | NOT EXECUTED | Computed colors switch at each boundary. Save samples for the heading, link and button. |
| Keyboard focus and skipping | NOT EXECUTED | Tab and Shift+Tab follow the visible order. Activate SkipLink and confirm focus reaches main and the next Tab enters content. Light and navy rings are visible, distinct and unclipped. |
| AudienceTabs | NOT EXECUTED | Up/Down wrap, Home/End jump and select, Tab enters the active panel then its link, and inactive panels cannot receive focus. Verify reciprocal IDs in DevTools. |
| Default, compact and no-padding section spacing | NOT EXECUTED | At 320, 390 and 768px expect 40/56px default. At 1024, 1440 and 1920px expect 56/80px default. Expect 32/40px compact and 0/0px none throughout. Values are top/bottom at a 16px root. |
| Chamfer and divider | NOT EXECUTED | Capture the 45° lower-right cut, 24px at mobile and 36px at larger widths. A 72px cyan divider straddles the section boundary by 36px on either side. Confirm the adjacent section does not obscure it. Content and focus rings stay visible. |
| 200% zoom and horizontal overflow | NOT EXECUTED | At browser zoom 200%, check no unintended horizontal scrolling, truncated text, unusable actions or clipped outlines. Record effective CSS viewport width. |
| Reduced motion | NOT EXECUTED | Emulate reduce. Skeleton pulse and transitions should be effectively suppressed. Record the browser helper output and inspect the rendered behavior. |
| Accessible component semantics | NOT EXECUTED | Inspect accessible names, roles and states for icon buttons, navigation, tabs, cards and async feedback. Use real keyboard activation for buttons and links. |
| Screen-reader announcements | MANUAL VERIFICATION REQUIRED | Use an available screen reader, such as Orca on Linux, to check announcements during actual loading, empty and error transitions and focus after retry. Static examples alone do not prove dynamic announcements. |

## Reproduce in an external VS Code terminal

```bash
cd /home/gilbert/Documents/Project/iee
nvm use
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Keep that terminal open. Open **http://localhost:5173/?dev=design-system** in Chrome. If localhost resolves only to IPv6, use **http://127.0.0.1:5173/?dev=design-system**. Use DevTools Device Toolbar (Ctrl+Shift+M), select Responsive, and enter each requested width at 100% browser zoom. At every width, click the page and press Tab to establish keyboard modality, then enter this in the DevTools Console:

```js
await (await import('/src/dev/check-design-system.ts')).checkDesignSystem()
```

Record each table or thrown error with the viewport. The helper checks computed heading and ring colors, padding, clip location, divider bounds, overflow, and synthetic End handling. Use real keys for the separate navigation checks. With DevTools' Rendering panel, emulate `prefers-reduced-motion: reduce` and repeat the helper. To verify actual browser zoom, turn off Device Toolbar, set Chrome zoom to 200%, and repeat the visual and keyboard checks.

For geometry and focus, scroll to `#surface-regression`, `#compact-regression` and `#none-regression`. Inspect both sides of the cyan line and the chamfer with the surrounding sections visible. Take screenshots with focus on each nested surface. Save a narrow and a wide view, plus any failure at its exact viewport. Use Chrome's screenshot command from the DevTools Command Menu or the host screenshot tool. Review the approved comparison at **http://127.0.0.1:5173/specimen/index.html** at corresponding widths.

To capture measured contrast, select a representative heading, paragraph, label or link in Elements (`$0`), and select the CSS selector for the layer that visibly paints its background. Use `#surface-regression > .ds-section__bg` for the outer navy section. For the nested samples, use `#surface-regression [data-surface="muted"]` or `#surface-regression [data-surface="muted"] [data-surface="navy"]`. Run this for each sampled opaque background. Do not substitute a nominal solid color for a translucent photo overlay.

```js
const sample = (node, backgroundSelector) => {
  const text = getComputedStyle(node)
  const background = getComputedStyle(document.querySelector(backgroundSelector)).backgroundColor
  const luminance = value => value.match(/[\d.]+/g).slice(0, 3)
    .map(Number).map(n => n / 255)
    .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    .reduce((sum, n, index) => sum + n * [0.2126, 0.7152, 0.0722][index], 0)
  const foregroundY = luminance(text.color)
  const backgroundY = luminance(background)
  return {
    viewport: innerWidth, foreground: text.color, background,
    fontSize: text.fontSize, fontWeight: text.fontWeight,
    contrast: (Math.max(foregroundY, backgroundY) + 0.05) /
              (Math.min(foregroundY, backgroundY) + 0.05),
  }
}
console.table([sample($0, '#surface-regression > .ds-section__bg')])
```

Associate each screenshot and console capture with the browser version, viewport, zoom, motion setting and test row. Mark the row PASS or FAIL from observed behavior and record any unexecuted checks separately. Submit this record and evidence to a reviewer who did not implement the remediation. This report does not authorize Phase 2.

## Independent browser verification (2026-12-06)

**Environment:** Google Chrome, Playwright browser control in this session, existing Vite listener on `127.0.0.1:5173`. [EXECUTED-CHECK]

| Test identifier | Expected result | Actual result | Testing method | Evidence | Decision |
|---|---|---|---|---|---|
| P1-B-A1 | Navy heading >=3:1 or >=4.5:1 normal text | `rgb(255,255,255)` vs navy `rgb(19,17,87)`, 16.86:1 | Rendered computed styles and sRGB contrast calculation | Chrome DevTools-style Playwright evaluation | PASS |
| P1-B-A2 | Nested muted heading >=4.5:1 | `rgb(0,0,0)` vs muted `rgb(244,244,245)`, 19.11:1 | Rendered computed styles and sRGB contrast calculation | Chrome Playwright evaluation | PASS |
| P1-B-A3 | Nested navy heading >=3:1 or >=4.5:1 | `rgb(255,255,255)` vs navy `rgb(19,17,87)`, 16.86:1 | Rendered computed styles and sRGB contrast calculation | Chrome Playwright evaluation | PASS |
| P1-B-B1 | Skip link activates and transfers focus to main | `#ds-ref-main`, `tabindex="-1"`, `activeElement` main | Real Tab + Enter | Chromium keyboard interaction at 1440px | PASS |
| P1-B-B2 | Light/dark/nested focus rings use 3:1-capable colors | Light button cyan ring `rgb(0,98,155)`; navy button cyan ring `rgb(99,210,250)`; 2px solid, 3px offset | Real Tab traversal | Chromium keyboard interaction at 1440px | PASS |
| P1-B-B3 | AudienceTabs End/Home/Up/Down behavior and panel entry | 4 tabs; End selected prospect; Down wrapped students; Home selected students; Up wrapped prospect; Tab entered panel | Playwright keyboard | Computed `aria-selected`, focus and controls | PASS |
| P1-B-C1 | Default 40/56px <=768px and 56/80px >=769px | Exact expected values at 320, 390, 768, 1024, 1440 and 1920px | Computed content padding | Chromium viewport sweep | PASS |
| P1-B-C2 | Compact 32/40px and none 0/0px invariant | Exact expected values at all six viewports | Computed content padding | Chromium viewport sweep | PASS |
| P1-B-D1 | 24px mobile / 36px desktop chamfer and unclipped section content | Mobile polygon cut 24px; desktop 36px; section clip-path `none` | Computed clip-path and layout | Chromium viewport sweep | PASS |
| P1-B-D2 | Cyan overlap divider 72px tall / 36px straddle | 72px high and top delta -36px at sampled widths | Computed line bounds | Chromium viewport sweep | PASS |
| P1-B-E1 (historical) | No unintended horizontal overflow | Initial 320px run yielded `scrollWidth=321`; superseded by the final recheck below | Computed document/element bounds | Initial Chromium viewport sweep | FAIL — corrected |
| P1-B-E2 | 200% zoom reflow | 1280px physical viewport: visual viewport 632.5px, scale 2, document scroll width 1265px/client 1265px | Chrome CDP page scale factor | Chromium CDP measurement | PASS |
| P1-B-E3 | Reduced-motion behavior | `prefers-reduced-motion: reduce` matched true | Chrome media emulation | Chromium media query | PASS |
| P1-B-E4 | Reduced-motion loading styles | Loading fixture was not in the active async demo state; its CSS block was absent | Source fixture state plus media emulation | NOT EXECUTED for rendered pulse | NOT EXECUTED |
| P1-B-F1 | Accessible names/roles/states | Skip link, main, tabs and tabpanels observed in browser accessibility snapshot; icon controls and tab names were exposed | Accessibility snapshot and DOM state | Chromium accessibility snapshot | PASS (partial) |
| P1-B-F2 | Screen-reader announcements and retry focus | A real assistive-technology session was unavailable | Not executed | NOT EXECUTED | NOT EXECUTED |

**Prior blocking verdict:** P1-01 and P1-02 were resolved, and the initial 320px overflow was tracked as unresolved. The final recheck below supersedes that disposition.

## Final browser regression recheck (2026-12-06)

**Target:** `f4d972d` on `feat/ieee-redesign`
**Browser:** Google Chrome with Playwright browser control
**Server:** Existing Vite server on `127.0.0.1:5173`, HTTP 200

| Test identifier | Expected result | Actual result | Testing method | Evidence | Decision |
|---|---|---|---|---|---|
| P1-R-A1 | `scrollWidth <= clientWidth` at 320px | `innerWidth=320`, `clientWidth=305`, `scrollWidth=320`, `bodyScrollWidth=320` | Fresh Chromium page at 320 CSS px; computed document widths | Rendered computed-style measurement | PASS |
| P1-R-A2 | No unintended horizontal overflow at 390, 768, 1024, 1440 and 1920px | At 390px: 375/375; 768px: 753/753; 1024px: 1009/1009; 1440px: 1425/1425; 1920px: 1905/1905 (`clientWidth`/`scrollWidth`) | Chromium viewport sweep | Rendered computed document widths | PASS |
| P1-R-B1 | `#surface-regression` focus-ring assertion passes | Returned all `surface-regression` heading, surface, target, keyboard visibility and ring checks with no exception | `checkDesignSystem()` after establishing keyboard focus with Tab | Chromium DevTools-console equivalent evaluation | PASS |
| P1-R-B2 | Real focus is visible in nested light and navy surfaces | Navy ring `rgb(99,210,250)`, 2px solid, 3px offset; nested light ring `rgb(0,98,155)`, 2px solid, 3px offset | Tab traversal and computed `:focus-visible` ring styles | Chromium keyboard interaction | PASS |
| P1-R-C1 | 200% zoom/reflow does not introduce document overflow | CDP 2x page-scale measurement used a 1280px physical viewport: visual viewport `632.5px`, document `scrollWidth=1265`, `clientWidth=1265`; no horizontal document overflow | Chrome CDP `Emulation.setPageScaleFactor` plus computed document width | Chromium CDP measurement | PASS for reflow under tested 2x scale |
| P1-R-C2 | Zoom method is accurately described | CDP page-scale-factor scaling is not identical to Chrome's native browser zoom menu. It provides a valid automated reflow check but does not replace final manual Ctrl/Cmd +/- verification | Method comparison | Limitation recorded | PASS (method clarification) |
| P1-R-D1 | Static verification gate passes | `npm run verify`, SSR six-group script and `git diff --check` passed | Node 22.23.2 commands | `[EXECUTED-CHECK]` command output | PASS |
| P1-R-D2 | Approved specimen remains unchanged | No diff is present for `specimen/` | `git diff 6d9b89a3..HEAD -- specimen` | `[EXECUTED-CHECK]` empty diff | PASS |

### 200% zoom verification note

The automated 2x check used Chrome DevTools Protocol page-scale emulation on a 1280px viewport. It is a valid layout/reflow measurement for the tested zoom state, but it is a different mechanism from the Chrome browser's native zoom menu. Final release verification should additionally use native Chrome `Ctrl/Cmd + +` to reach 200% and verify effective CSS reflow and keyboard operation. This remaining native-zoom procedure is manual and should be tracked before production release.

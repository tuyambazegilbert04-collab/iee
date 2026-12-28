# Phase 3 independent engineering review

Date: 2026-12-07 · Reviewer: GPT · Branch: `feat/ieee-redesign`

Implementation: `775c89a5b60d690f4107abd1a529c89690bb2f4a` · Comparison: `88d6824` · Visual baseline: `visual-specimen-v1.0`

**Decision: APPROVED.** No blocking engineering defect was found. The minor findings below are follow-up items, not prerequisites for this engineering approval. This decision does not grant Gilbert's final visual acceptance, certify accessibility or authorize Phase 4. Copilot owns the detailed independent browser/visual comparison; Gilbert retains phase approval authority.

## Scope and evidence

[SOURCE-OBSERVED] Read AGENTS.md, Phase 3 implementation handoff, Phase 2 final review, design system, content governance, content inventory, visual approval and QA report. Inspected the implementation diff from `88d6824` to `775c89a`, homepage source/data/CSS, SmartLink and its four consuming primitives, shell route effects, public pages, search catalog and all three requested regression scripts. Initial working tree was clean at the requested commit. No production source, dependencies, shared records, branches or history were modified; this report is the sole repository edit. No changes were staged or committed.

## Engineering assessment

| Area | Assessment |
|---|---|
| Architecture and types | [SOURCE-OBSERVED] HomePage owns only manual slide state; typed, readonly content is separate in homepageData. Existing shared primitives render sections and cards. The long JSX remains understandable by section; extraction is optional rather than a gate. No stack or routing architecture change. |
| SmartLink | [SOURCE-OBSERVED] Uses router Link only for root-relative paths inside router context, excludes protocol-relative URLs and `_blank`, and falls back to native anchors outside context. Preserves attributes and click handlers. Current internal card, button and tab CTAs use SPA navigation. External links retain their requested target, safe rel and new-tab hints through the consuming primitives. Disabled Button links lose href and prevent navigation. |
| Focus and history | [SOURCE-OBSERVED] Existing shell pathname effects focus main with preventScroll after route commit; ScrollRestoration remains in place. Query-only search changes retain input focus. No weakening of these mechanisms was found. Browser history/focus evidence is recorded below. |
| Shared compatibility | [EXECUTED-CHECK] Existing design-system SSR groups pass, including native fallback and disabled semantics. [SOURCE-OBSERVED] The 19 public exports are unchanged; SmartLink remains an implementation helper. |
| Hero | [SOURCE-OBSERVED] Static initial photo, explicit dimensions, async decode and high initial fetch priority; manual switch with descriptive accessible name, no autoplay/timer. Switching retains button focus and changes image alt and selection name. No additional live announcement is claimed without assistive-technology testing. |
| AudienceTabs | [SOURCE-OBSERVED] Stable useId-based tab/panel pairs, vertical orientation, one selected tab, roving tabindex, hidden inactive panels and ArrowUp/Down/Home/End support. Existing primitive is preserved. Browser runner exercises ArrowDown and Home; it does not cover every key. |
| Responsive CSS | [SOURCE-OBSERVED] Uses centralized tokens and existing grids; consolidated 1024px and 768px homepage breakpoints, normal-flow content and mobile stacked controls. No competing homepage breakpoint blocks or fixed viewport-height content traps found. Detailed visual fidelity remains Copilot's review. |
| Content and routes | [SOURCE-OBSERVED] No fabricated project records, member counts, officer identities or stale registration fixtures. Innovation subtitle explicitly describes engineering domains; cards describe forums, regional sessions and field observation. `/projects` is planning/resource content, not a completed-project catalog. Global communities and regional collaborations are labeled separately, with explicit local charter verification notice. SIGHT is visibly labeled Global IEEE Program, though it shares the broader global-society type bucket. No local chapter or affinity group is claimed as confirmed. |
| Attribution | [SOURCE-OBSERVED] developer.ts preserves Gilbert Tuyambaze, Lead Developer & Web Architect, biography and `https://tuyambaze-gilbert.vercel.app/`. Global footer uses the centralized name/URL with new-tab protection. README.md and CONTRIBUTORS.md remain intact. Full clickable About profile remains a Phase 4 requirement. |

## Findings and acceptance criteria

### P3-E01 — Low: font loading description overstates the change

[SOURCE-OBSERVED] `docs/PHASE_3_IMPLEMENTATION.md` describes migration to a “non-blocking” stylesheet. `index.html:9–12` uses an ordinary head `rel="stylesheet"`, which still blocks rendering while the CSS is fetched. Preconnect and moving away from CSS import improve discovery; `display=swap` controls font display, not stylesheet blocking. This is an evidence/documentation defect, not evidence of a measured performance regression.

Acceptance: correct that statement in the coordinated documentation update. No font-loading redesign is required by this review.

### P3-E02 — Low: Phase 3 test coverage is narrower than the handoff claims

[SOURCE-OBSERVED] `scripts/phase-3-check.mjs:78–85` counts tabs and selected states but does not verify reciprocal panel references. The existing Phase 1 suite does verify reciprocity for its component fixture. The Phase 3 script also checks route matching after stripping fragments, so it cannot establish that fragment targets exist. Its society loop checks the global tier enum, not all four governance tiers or rendered local-status wording. The implementation itself contains the correct relationships and governance labels on inspection.

Acceptance: describe the existing assertions accurately in the coordinated handoff; future strengthening should test actual homepage panel reciprocity, fragment existence and rendered classification wording. No existing assertion was removed: the sole Phase 2 browser edit replaces the old H1 expectation with the production H1. History, focus, Escape, scroll cleanup, unforced clicks and responsive assertions are preserved.

## Production composition and images

[EXECUTED-CHECK] Fresh Vite builds using the same installed dependencies:

| Build | JavaScript | JS gzip | CSS | CSS gzip |
|---|---:|---:|---:|---:|
| `88d6824`, archived under `/tmp` | 351.17 kB | 110.22 kB | 35.50 kB | 6.93 kB |
| `775c89a`, `npm run verify` | 377.52 kB | 116.50 kB | 40.93 kB | 7.64 kB |
| Increase | 26.35 kB | 6.28 kB | 5.43 kB | 0.71 kB |

[SOURCE-OBSERVED] package.json and package-lock.json have no Phase 3 diff. Growth is consistent with the new homepage and newly reachable shared primitives, rather than a new dependency. Production output has one application JS/CSS pair; no development reference or Supabase string was found in emitted JS. No arbitrary size threshold is imposed.

[EXECUTED-CHECK] Both builds emit the same 12 JPEG assets, without quarantined portraits or the institutional seal. [SOURCE-OBSERVED] Below-fold homepage images use lazy loading, async decoding and dimensions. The initial hero uses the original 991.86 kB JPEG with no srcset/sizes alternatives; the separate campus image is 994.53 kB. Emission alone does not mean every image downloads on homepage load. Responsive image variants remain a reasonable performance follow-up; no cold-cache timing, Lighthouse, LCP or CLS measurement was executed, so this review does not claim optimized delivery or a measured performance failure.

## Executed verification

[EXECUTED-CHECK] Node 22.23.2:

- `npm run verify`: PASS (typecheck, lint, production build).
- `node scripts/design-system-check.mjs`: PASS, all six groups.
- `node scripts/phase-2-check.mjs`: PASS, all four groups.
- `node scripts/phase-3-check.mjs`: PASS, all three reported groups. Initial restricted execution reached the final Git child-process call and failed with EPERM; approved retry completed successfully without changing the script.
- `git diff --check`: PASS.
- `git diff visual-specimen-v1.0 -- specimen/index.html specimen/specimen.css`: empty. SHA-256 values match VISUAL_APPROVAL.md: HTML `680150d26fb4a1387fb9558eab4e05eeae81277fddad78e6d20dbae90c488153`; CSS `0d416a4b7205cdf9c9ff9ad14e7e9ea4a70863f027729df9d16e32248047cac9`.
- `scripts/phase-2-browser.mjs`: PASS in a fresh Playwright Chromium context with sandbox enabled, using the pre-existing temporary Playwright installation. Includes route refresh, legacy redirects, history focus/scroll, dialog lifecycle, search, unforced/keyboard CTA activation, 404 and responsive widths.
- `scripts/phase-3-browser.mjs`: PASS. Computed tokens, manual hero switching, tab keyboard selection, SPA navigation/history focus and CTA hit tests passed. At 320, 390, 640, 768, 1024, 1440 and 1920px, innerWidth/clientWidth/scrollWidth each equaled the requested width at visual scale 1, with zero broken images. Homepage and reference screenshots were generated under `/tmp/iee-phase3-screenshots`; detailed visual comparison is left to Copilot.

Initial Vite loopback binding failed with EPERM; an approved retry provided the local server. No package installation was performed. Browser screenshots are test artifacts, not a completed independent visual comparison.

## Remaining acceptance boundaries

[UNVERIFIED-ENV] Native 200% browser zoom, live screen-reader testing, external destination reachability, production hosting rewrites and institutional permissions remain tracked release requirements. A 640px viewport is reflow evidence, not native browser zoom evidence. This review performs no hosted database operations and does not certify backend readiness.

[APPROVED-SPECIMEN] The locked v1.0 specimen is preserved; existing visual approval remains authoritative. Copilot's detailed visual result and Gilbert's final acceptance remain separate from this engineering decision. Phase 4 is not authorized by this report.

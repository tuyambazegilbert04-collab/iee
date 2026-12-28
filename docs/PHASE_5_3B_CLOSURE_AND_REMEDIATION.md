# Phase 5.3B — Owner Closure and Targeted Remediation

Owner authority: Gilbert Tuyambaze, Lead Developer & Web Architect, December 10, 2026. Implementation/evidence completed December 11, 2026. **Remediation implementation record, awaiting independent verification; not a rewritten QA verdict.**

## Formal closure

Gilbert accepts/closes Phase 5.3B for local development, preserving all recorded conditions. B1–B6 are completed; ADM-B01–ADM-B10 are independently accepted under [Copilot's APPROVED WITH NONBLOCKING CONDITIONS report](PHASE_5_3B_INDEPENDENT_VERIFICATION.md). Eight responsive viewport tests passed: 320, 390, 640, 768, 1023, 1024, 1440 and 1920px. Concept B and the GSAP component foundation are accepted. **Final production-screen visual acceptance remains pending.** The cream synthetic laboratory/workbench is not a completed production administration interface.

The independent report and original B evidence remain intact. Its SHA-256 before remediation is recorded in [qa-preservation.json](evidence/phase-5-3b-remediation/qa-preservation.json) and checked again at handoff. All fifteen database migrations, six manifests, accepted RLS/RBAC/MFA/publication/operational/recovery contracts and prior 110/92/11 accepted database baseline remain preserved. No new SQL or live service integration occurred.

## PRESERVATION-01 — Exact frozen artifact restored

[EXECUTED-CHECK] The original `visual-specimen-v1.0` reference is an **annotated tag object**, not a lightweight alias:

| Item | Verified object ID |
|---|---|
| Tag object (`git rev-parse visual-specimen-v1.0`) | `e055a2ec168927da075771a2ae518a0a74fb39b7` |
| Resolved commit (`git rev-parse visual-specimen-v1.0^{}`) | `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` |

`git cat-file -t` returns `tag`; its object body names that commit and the original December 6 visual approval. This is object/reference verification, **not a claim of cryptographic signature validation**. The reference, object, commit and Git history were not modified.

Only `specimen/index.html` and `specimen/specimen.css` were restored using the exact bytes from the resolved frozen commit. [preservation.json](evidence/phase-5-3b-remediation/preservation.json) records prior/restored SHA-256 and frozen Git blob IDs. `git diff visual-specimen-v1.0 --` these two files is empty after restoration. No retagging, assertion bypass, visual reinterpretation or new frozen version was used.

The original Phase 3 preservation assertion remains unchanged. The newer component check's checkpoint-wide specimen assertion was legitimately reconciled with this explicit owner restoration: it still protects the accepted administration specimen against c734dbf, and now separately enforces the **original tag** for both public frozen files. Its database preservation check is unchanged. This strengthens the correct authorities rather than accepting a changed frozen baseline.

### Historical artifact versus current institutional identity

The frozen public specimen is an immutable **historical design/approval artifact** with the CST-oriented working wording it contained on December 6. Its text is not today's application identity or proof of a historic official charter/co-branding authorization. Do not edit that file to add a current-identity disclaimer: doing so would break exact preservation again. Use this external record and current content governance instead.

The current application's centralized proposed display strings remain **IEEE University of Rwanda Student Branch** / **IEEE Univ-Rwanda Student Branch**, with whole-university scope. `src/types/governance.ts`, current public application content and the accepted Concept B specimen were not changed in this remediation. Actual CST campus/archived event/photo attribution remains intact; there was no global replacement or reattribution. Neither frozen nor current working text constitutes official IEEE/University branding permission. See [content governance](CONTENT_GOVERNANCE.md).

## DEPENDENCY-01 — Targeted security maintenance

[EXECUTED-CHECK] Before/after npm metadata, raw audit reports, dependency chain and exact lockfile changes are retained in [the remediation evidence](evidence/phase-5-3b-remediation/README.md). The before audit reported **two high-severity dependency entries** (Vite/source-map-js). This is not two individual vulnerabilities: Vite's entry includes several advisory paths.

| Package | Before | Selected after | Selection rationale |
|---|---|---|---|
| Vite | 8.3.0 | **8.3.8**, exact devDependency | Latest verified stable 8.3 patch; no 8.4 minor/major upgrade. Covers later primary advisory fixes as well as the npm audit's earlier range. Node 22.23.2 and plugin-react 6.1.1 meet declared requirements. |
| source-map-js | 1.2.1 | **1.2.4**, transitive override | Patched 1.2 line, avoids an unnecessary 1.3 upgrade/direct dependency; satisfies updated PostCSS's `^1.2.2` range. Explicit override keeps the narrow patched resolution reproducible. |
| GSAP | 3.15.1 | **3.15.1**, exact | Package/integrity preserved; no animation dependency replacement. |

Primary-source review matters because npm's before report did not list every later Vite issue. The [Vite virtual-module RCE advisory](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) covers 8.3.0–8.3.6, identifies 8.3.7 as patched, and requires the Rolldown fix. Selected Vite resolves **Rolldown 1.2.19**, beyond the required 1.2.17 fix. The [source-map-js indexed-offset DoS advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) affects versions below 1.2.2; selected 1.2.4 is outside that range. Earlier Vite file-serving paths are documented in [the primary advisory](https://github.com/vitejs/vite/security/advisories/GHSA-rq7h-c2jc-7f22).

Only Vite, the targeted source-map override and their necessary toolchain dependency graph changed: PostCSS 8.5.28→8.5.34, nanoid 3.3.19→3.3.20, Rolldown 1.2.9→1.2.19, its matching platform bindings/types and optional WASM support. These are dependency edges of the selected patch, not blanket upgrades. [dependency-changes.json](evidence/phase-5-3b-remediation/dependency-changes.json) enumerates every lock package change. No unrelated top-level dependency or runtime library was upgraded; no `npm audit fix --force` was used. Installation disabled lifecycle scripts, followed by actual build/native-toolchain verification.

Both development and preview defaults are explicitly `127.0.0.1` in Vite configuration; all verification servers used that address. No public interface, hosted project, provider operation or deployment was enabled.

**After audit:** **0 vulnerabilities reported; npm audit exited 0** (fresh December 11 registry response). Before: two high-severity dependency entries; after: zero across all severities. This describes the audit database response, not universal exploit resistance. Upstream advisory/version checks and regressions are additional evidence; no exploit PoC, hosted security scan, Node/OS audit or production certification was claimed. Linux/x64 was exercised; other native/optional WASM platforms were not runtime-tested. The override should be reviewed during future approved toolchain maintenance, not removed blindly.

## Actual verification and read-only handoff

[EXECUTED-CHECK] All **16 recorded verification entries returned 0**, including the tag-identity rerun. Full logs/exit codes are in [results.json](evidence/phase-5-3b-remediation/results.json).

| Command/boundary | Actual result |
|---|---|
| npm audit | PASS: 0 reported vulnerabilities |
| npm run verify | PASS: typecheck, lint and patched production build |
| design-system, Phase 2, Phase 3, Phase 4 SSR | All PASS; original Phase 3 frozen-specimen assertion is unchanged |
| Phase 5.3B SSR/component and exact tag-identity checks | PASS; original tag object/type/commit, frozen public files, accepted admin specimen and database preservation enforced |
| Phase 2/3/4 public Chromium suites | All PASS on localhost production preview |
| Phase 5.3B Chromium suite | PASS: eight widths, keyboard/dialog/motion/access/resource checks, strict console/network assertions and production fixture exclusion |
| All six manifests / frozen diff / whitespace | All PASS; fifteen migrations unchanged |
| Cleanup | Only the two owned localhost server process groups stopped; no other server/browser was stopped |

Fresh eight-width screenshots are separate from the accepted original evidence. No new production-screen visual approval or live screen-reader/native-zoom certification is claimed. Database suites were not rerun because no SQL/auth service contract changed; the accepted 110/92/11 baseline remains governing.

The corrected Phase 3 check must pass without editing its original assertion. The component runner must protect both restored frozen files against the tag and accepted admin specimen against its checkpoint. All fifteen migrations/six manifests must remain unchanged; accepted database suites are not rerun merely for a documentation/build-tool patch. Genuine Auth/provider/production behavior remains separately gated.

Independent QA should read this record and unchanged original QA report, then reproduce the commands recorded in `results.json` and associated logs. Read-only inspection commands:

```sh
git cat-file -t visual-specimen-v1.0
git cat-file -p visual-specimen-v1.0
git rev-parse visual-specimen-v1.0 'visual-specimen-v1.0^{}'
git diff --exit-code visual-specimen-v1.0 -- specimen/index.html specimen/specimen.css
npm ls vite source-map-js gsap rolldown --all
npm audit --json
npm run verify
node scripts/phase-3-check.mjs
node scripts/phase-5-3b-check.mjs
```

For Chromium use the existing runners, an installed Playwright module and localhost-only dev/preview servers. Place QA outputs in a separate directory, not over the accepted B or implementer remediation evidence. No code, dependency, assertion, migration, tag, commit, push, provider or deployment repair is delegated to Copilot. Record discrepancies for an authorized implementation engineer.

## Phase 5.3C preparation and limits

[The master screen plan](PHASE_5_3C_ADMIN_SCREEN_IMPLEMENTATION_PLAN.md) maps ADMIN-002–013 to the established identifiers, seven hubs, proposed routes, permissions, layouts, components, motion, states, integration contracts, accessibility and per-screen acceptance/dependencies. It addresses typography, forms/filters, compact mobile records, controlled widths, action hierarchy and complete overlay-state evidence without introducing a different identity.

Proposed C.1 specifications/design, C.2 implementation and C.3 independent acceptance retain the approved 5.4 Auth/forms/attendance, 5.5 media, 5.6 CCC/full-hub integration and 5.7 release gates. No twelve-screen code/design artifact generation or live workflow was performed here. Final screen visual approval remains Gilbert's gate.

HEAD remains c734dbf with only the two previously authorized commits. The existing unrelated empty IDE scratch file `specimen/admin-concepts/n` was preserved untouched. This work remains uncommitted, with no push, hosted operation, database change or deployment. **Stop at independent remediation verification and Gilbert's review of the 5.3C plan.**

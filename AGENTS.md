# AGENTS.md — IEEE UR-CST Student Branch

## Project mission

Develop and maintain a professional IEEE Student Branch website aligned with the official IEEE digital experience and brand guidelines.

## Working institutional identity

- Proposed full display name: **IEEE University of Rwanda — College of Science and Technology Student Branch**
- Proposed short display name: **IEEE UR-CST Student Branch**
- *Note:* Treat both display strings and any graphical lockup as proposed working identifiers until official IEEE Student Branch branding and University of Rwanda co-branding permissions are formally confirmed by Gilbert and Branch leadership.

## Source of truth

- Official design reference: https://www.ieee.org/
- Official branding reference: https://brand-experience.ieee.org/
- **Authoritative local visual baseline:** **Master Visual Specimen `v1.0`** ([`specimen/index.html`](specimen/index.html) and [`specimen/specimen.css`](specimen/specimen.css), frozen at commit `6d9b89a3b2850fe3c3176608c8396b6da760c7c1`, tag `visual-specimen-v1.0`; formal approval recorded in [`docs/VISUAL_APPROVAL.md`](docs/VISUAL_APPROVAL.md) and [`docs/VISUAL_SPECIMEN.md`](docs/VISUAL_SPECIMEN.md)).
- Approved reference screenshots.
- Existing verified institutional content (see `docs/CONTENT_INVENTORY.md` and `docs/CONTENT_GOVERNANCE.md`).
- Project documentation in `docs/` (including `docs/INDEPENDENT_REVIEW.md`, `docs/PHASE_0_REMEDIATION.md`, `docs/VISUAL_APPROVAL.md`, and `docs/PHASE_0_FINAL_REVIEW.md`).

## Engineering roles

- **Gemini Carbon:** Primary implementation engineer.
- **GPT:** Independent architecture, code quality and visual reviewer.
- **Gilbert:** Project decision-maker and phase approval authority.

## Mandatory rules

1. Read existing project documentation before starting any task.
2. Inspect Git status before editing files.
3. Preserve unrelated changes and existing functionality.
4. Never modify the same files concurrently with another agent.
5. Follow the centralized design system.
6. Never invent institutional content.
7. Never expose secrets or credentials.
8. Never perform destructive database operations without authorization.
9. Never push, deploy or merge without authorization.
10. Verify functionality before declaring a task completed.
11. Record decisions and progress in `docs/`.
12. Report actual testing results.
13. Obtain approval before changing the architecture or technology stack.
14. Do not introduce visual styles that conflict with the approved IEEE reference or the approved `Master Visual Specimen v1.0` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`). Do not introduce alternative typography, colors, component geometry, layout patterns, or visual treatments without Gilbert's explicit approval, and do not request another visual approval unless a material design change is proposed.
15. Follow official IEEE Student Branch brand requirements.

## Approved visual foundation & scope boundaries

- **Approved Visual Baseline:** On December 6, 2026, Gilbert Tuyambaze formally approved **Master Visual Specimen `v1.0`** across all 10 visual assessment categories (recorded in `docs/VISUAL_APPROVAL.md`). Both **Gemini Carbon** and **GPT** must treat `specimen/index.html` and `specimen/specimen.css` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`, tag `visual-specimen-v1.0`) as the binding local visual foundation for Phase 1–7 implementation and review, alongside `https://www.ieee.org/` and official IEEE brand guidelines.
- **Preservation Rule:** Preserve `specimen/index.html` and `specimen/specimen.css` unmodified as the versioned `v1.0` visual baseline.
- **Non-Certification Boundary:** Visual approval covers visual direction only; it does **not** certify WCAG accessibility compliance, application/database security, runtime functional correctness, or official IEEE / University of Rwanda institutional branding authorization.

## Shared agent workflow & coordination protocol

### 1. Repository & branch discipline
- Dedicated project repository root: `/home/gilbert/Documents/Project/iee` (isolated from parent `/home/gilbert/Documents/Project/.git`).
- `main`: Preserved pre-remediation baseline snapshot (`ac0e171`). Do not rewrite history or force-push.
- `feat/ieee-redesign`: Active development branch for Phase 0 remediation and subsequent authorized phases.
- `docs/INDEPENDENT_REVIEW.md` is an independent review record authored by GPT; Gemini Carbon must preserve it intact and record responses/reconciliations in `docs/PHASE_0_REMEDIATION.md` and `docs/QA_REPORT.md` (with clear attribution).

### 2. Standardized runtime & verification commands
- Required runtime: **Node.js `>=22.12.0`** (pinned to **`22.23.2`** in `.nvmrc`; `npm@10.9.8`). System `/usr/bin/node` (`v18.19.1`) is incompatible with `vite@8.3.0` (`rolldown`) and `@supabase/supabase-js@2.116.0`.
- When running inside non-interactive shells where NVM is not preloaded onto `PATH`, prepend `/home/gilbert/.nvm/versions/node/v22.23.2/bin` to `PATH` or invoke the Node 22 binary directly.
- Standard checks:
  - Typecheck: `npm run typecheck` (`tsc -b --pretty false`)
  - Lint: `npm run lint` (`oxlint -c .oxlintrc.json src vite.config.ts`)
  - Production build: `npm run build` (`tsc -b && vite build`)
  - Combined static gate: `npm run verify`

### 3. Evidence & claim tagging discipline
All documentation and review reports must distinguish:
- `[BRAND-RULE]` — Verified official IEEE brand/identity rule with primary source citation.
- `[SCREENSHOT-SAMPLED]` — Visual observation or pixel coordinate measurement from supplied reference captures (noting capture filename and `(x, y)` or bounding region).
- `[APPROVED-SPECIMEN]` — Visual token, typography, geometry, or layout pattern formally approved by Gilbert Tuyambaze in `Master Visual Specimen v1.0` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`; `docs/VISUAL_APPROVAL.md`).
- `[PROPOSED-TOKEN]` — Unapproved engineering proposal awaiting phase or design sign-off.
- `[SOURCE-OBSERVED]` — Verified directly from checked-in repository code/CSS/SQL without claiming live browser or deployed DB execution.
- `[EXECUTED-CHECK]` — Command or test actually run in the current environment with recorded output.
- `[UNVERIFIED-ENV]` — Runtime browser rendering, external URL reachability, or hosted Supabase state that could not be executed due to sandbox/network/tooling limits.

### 4. Phase gate rule
Do not begin implementation of the next phase until **GPT** completes independent review and **Gilbert** issues explicit phase approval. *(Current gate status: Phase 0 is **APPROVED** via Gilbert's `docs/VISUAL_APPROVAL.md` and GPT's `docs/PHASE_0_FINAL_REVIEW.md`, authorizing Phase 1 within the centralized design tokens and accessible UI primitives scope.)*

## Definition of done

A task is complete only when the implementation is functional, visually consistent, responsive, accessible, documented, tested, and independently reviewed.

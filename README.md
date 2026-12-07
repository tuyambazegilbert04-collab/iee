# IEEE UR-CST Student Branch Website

Web platform for the **IEEE University of Rwanda — College of Science and Technology Student Branch** (*working display name pending final institutional identifier confirmation*).

Gilbert Tuyambaze leads the website redesign and engineering as **Lead Developer & Web Architect**. See the [project contributors](CONTRIBUTORS.md).

---

## 1. Prerequisites & Toolchain

This project requires **Node.js `>=22.12.0`** and **`npm >=10.0.0`** (satisfied by `vite@8.3.0`, `@vitejs/plugin-react@6.1.1`, `oxlint@1.83.0`, and `@supabase/supabase-js@2.116.0`).

- **Pinned Node version:** `22.23.2` (see [`.nvmrc`](.nvmrc))
- **Pinned package manager:** `npm@10.9.8` (enforced via [`.npmrc`](.npmrc) `engine-strict=true` and [`package.json`](package.json) `engines`)

> **Important (Linux host note):** If your default shell `node` points to `/usr/bin/node` (`v18.19.1`), Vite 8 (`rolldown`) will fail with `SyntaxError: The requested module 'node:util' does not provide an export named 'styleText'`. Always activate Node 22 via NVM first:
> ```bash
> nvm use
> # Or explicitly prepend NVM Node 22 in non-interactive shells:
> export PATH="/home/gilbert/.nvm/versions/node/v22.23.2/bin:$PATH"
> ```

---

## 2. Clean Installation & Environment Setup

1. **Install exact locked dependencies:**
   ```bash
   nvm use
   npm ci
   ```

2. **Configure optional public Supabase environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` only when testing against a staging/development Supabase project.
   - **Security boundary:** All `VITE_*` variables are bundled into browser code. Never place `SUPABASE_SERVICE_ROLE_KEY`, database credentials, or private tokens into `.env*` files in this repository.
   - When `.env.local` is omitted or empty, `src/lib/supabase.ts` safely exports `supabase = null` and disables live message submission.

---

## 3. Development, Build & Static Verification Commands

| Task | Command | Description |
| :--- | :--- | :--- |
| **Start dev server** | `npm run dev` | Starts local Vite dev server (default `http://localhost:5173`). |
| **TypeScript check** | `npm run typecheck` | Runs `tsc -b --pretty false` across `tsconfig.app.json` and `tsconfig.node.json`. |
| **Scoped source lint** | `npm run lint` | Runs `oxlint -c .oxlintrc.json src vite.config.ts` (excludes `node_modules/`, `dist/`, `specimen/`). |
| **Production build** | `npm run build` | Compiles TypeScript and emits production bundle to `dist/`. |
| **Preview production build** | `npm run preview` | Serves `dist/` locally via `vite preview` (default `http://localhost:4173`). |
| **Full static gate** | `npm run verify` | Runs `typecheck` + `lint` + `build` sequentially. |

*(Automated unit/E2E test runner such as Vitest/Playwright is not yet installed in `package.json` to avoid unapproved dependency changes during Phase 0; see Manual Browser Verification below.)*

---

## 4. Visual Specimen & Dev-Only Component Reference

- **Locked Master Visual Specimen (`v1.0`):** [`specimen/index.html`](specimen/index.html) & [`specimen/specimen.css`](specimen/specimen.css) (frozen at commit `6d9b89a3b2850fe3c3176608c8396b6da760c7c1`, tag `visual-specimen-v1.0`; see [`docs/VISUAL_APPROVAL.md`](docs/VISUAL_APPROVAL.md)).
- **Phase 1 Interactive Component Reference (Development Only):**
  ```bash
  nvm use
  npm run dev
  # Open: http://localhost:5173/?dev=design-system
  ```
  Renders the 19 live production components from `src/components/ui/` and is statically excluded from `npm run build` (`dist/`) via `import.meta.env.DEV`.

---

## 5. Manual Browser Verification Procedure

When running in an environment with interactive browser access (outside restricted agent sandboxes):

1. Start a clean production preview:
   ```bash
   nvm use
   npm run build
   npm run preview -- --host 127.0.0.1 --port 4173
   ```
2. Verify routes/fragments (`#home`, `#about`, `#team`, `#events`, `#updates`, `#contact`, and an unknown hash `#nonexistent`), Back/Forward history, and console cleanliness (`0` runtime errors).
3. Inspect responsive behavior at `320px`, `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px` CSS widths, plus `200%` browser zoom.
4. Test keyboard-only traversal (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`), visible focus indicators, reduced-motion (`prefers-reduced-motion: reduce`), and offline/unconfigured contact form fallback.
5. Record browser version, viewport dimensions, URL, console output, and Lighthouse / Core Web Vitals metrics in [`docs/QA_REPORT.md`](docs/QA_REPORT.md).

---

## 6. Engineering Documentation (`docs/`)

- [`AGENTS.md`](AGENTS.md) — Shared rules & coordination protocol for Gemini Carbon, GPT, and Gilbert.
- [`docs/INDEPENDENT_REVIEW.md`](docs/INDEPENDENT_REVIEW.md) — Independent Phase 0 review findings & Phase 1 gate criteria.
- [`docs/PHASE_0_REMEDIATION.md`](docs/PHASE_0_REMEDIATION.md) — Item-by-item remediation register (`IR-01`–`IR-13`).
- [`docs/VISUAL_SPECIMEN.md`](docs/VISUAL_SPECIMEN.md) — Master IEEE UR-CST visual specimen documentation & token provenance.
- [`docs/CONTENT_GOVERNANCE.md`](docs/CONTENT_GOVERNANCE.md) — Institutional naming, asset quarantine, publication lifecycle, and contact security policies.
- [`docs/PROJECT_AUDIT.md`](docs/PROJECT_AUDIT.md) — Existing codebase & asset audit.
- [`docs/IEEE_REFERENCE_ANALYSIS.md`](docs/IEEE_REFERENCE_ANALYSIS.md) — Official IEEE reference screenshot & brand analysis.
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — Proposed design system tokens & component specifications.
- [`docs/WEBSITE_ARCHITECTURE.md`](docs/WEBSITE_ARCHITECTURE.md) — Simplified 4-pillar IA, launch route scope, and backend architecture.
- [`docs/CONTENT_INVENTORY.md`](docs/CONTENT_INVENTORY.md) — Source copy & image inventory with verification statuses.
- [`docs/IMPLEMENTATION_ROADMAP.md`](docs/IMPLEMENTATION_ROADMAP.md) — Phased implementation roadmap & approval gates.
- [`docs/DECISION_LOG.md`](docs/DECISION_LOG.md) — Architecture & governance decision register.
- [`docs/PROGRESS.md`](docs/PROGRESS.md) — Phase status & blocker tracking.
- [`docs/QA_REPORT.md`](docs/QA_REPORT.md) — Historical and current verification results.

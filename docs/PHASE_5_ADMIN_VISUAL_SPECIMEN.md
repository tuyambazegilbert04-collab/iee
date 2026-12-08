# PHASE 5.3 — MASTER ADMINISTRATION DASHBOARD VISUAL SPECIMEN

- **Project:** IEEE University of Rwanda Digital Platform *(whole-university scope; preserving historical Univ-Rwanda provenance)*
- **Assignment:** Phase 5.3 — Master Administration Dashboard Visual Specimen (`ADMIN-001` through `ADMIN-013`)
- **Author:** Antigravity Gemini Carbon
- **Approval Authority:** Gilbert Tuyambaze (Project Owner & Lead Developer & Web Architect)
- **Status:** `[PROPOSED-TOKEN]` Isolated Static Visual Specimen — Submitted for Gilbert Tuyambaze's Visual Approval Gate Before Production Dashboard Implementation
- **Isolated Specimen Workspace:**
  - [`specimen/admin/index.html`](../specimen/admin/index.html)
  - [`specimen/admin/admin-specimen.css`](../specimen/admin/admin-specimen.css)
  - [`specimen/admin/admin-specimen.js`](../specimen/admin/admin-specimen.js)
- **Authoritative Baselines Preserved Untouched:**
  - Public `Master Visual Specimen v1.0`: [`specimen/index.html`](../specimen/index.html) & [`specimen/specimen.css`](../specimen/specimen.css) (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`)
  - Remediated Phase 5 Architecture: [`docs/PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md`](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md), [`docs/PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md`](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md), [`docs/PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md`](PHASE_5_FINAL_ARCHITECTURE_VERIFICATION.md)

---

## 1. Preview Instructions

The administration visual specimen is self-contained and isolated from `src/` so it adds zero bytes to production builds and requires no database connection or backend credentials.

1. **Via Local Vite Development Server (Recommended):**
   ```bash
   nvm use
   npm run dev
   ```
   Open `http://localhost:5173/specimen/admin/index.html` (or deep-link directly to any screen via `#ADMIN-001` through `#ADMIN-013`, e.g., `http://localhost:5173/specimen/admin/index.html#ADMIN-007`).
2. **Direct Offline Filesystem Open (Zero Server Required):**
   Open `file:///home/gilbert/Documents/Project/iee/specimen/admin/index.html` directly in Chrome or Firefox. Authentic gallery previews resolve cleanly via relative paths (`../../src/GALLERY/...`).
3. **Interactive Specimen Inspector Controls (Top Bar):**
   - **Screen Switcher:** Jump immediately between `ADMIN-001` and `ADMIN-013` (synchronized with the left 7-hub navigation rail and URL hash).
   - **Role Simulator:** Toggle between `ADMIN (MFA aal2)`, `APPROVER (MFA aal2)`, `EDITOR`, `COORDINATOR`, and `VIEWER` to inspect permission-aware navigation dimming, scoped coordinator notices, and disabled privilege/destructive buttons.
   - **Canonical 5-State Runtime Switcher (`AsyncResourceStatus`):** Preview `populated`, `loading` (accessible `aria-busy` skeleton), `empty` (honest `0`-row state that never resurrects static archive fixtures), `error` (fail-closed Supabase pause/outage recovery), and `unconfigured`.

---

## 2. Design Rationale & Continuity With `Master Visual Specimen v1.0`

1. **Unified IEEE Brand Identity (Zero Generic Admin Kits):**
   - Reuses the exact `Master Visual Specimen v1.0` palette and typography (`Open Sans` `300` Light screen headings, `400` body, `600`/`700` UI labels and uppercase tracked pill buttons; `#131157` Deep Indigo-Navy navigation rail with `#FAE043` gold active accent and `#2AB5E8` `2px` architectural cyan rules; `#00629B` primary brand blue actions on `#FFFFFF` and `#F4F4F5` cool-gray surfaces).
   - Avoids dark hacker themes, neon gradients, or dense technical jargon on primary surfaces so incoming nontechnical Student Branch officers across all University of Rwanda colleges (`CST`, `CMHS`, `CBE`, `CAVM`, `CE`, `CASS`) can operate the platform confidently on day one.
2. **One Cohesive Master Shell Across All 13 Screens:**
   - Rather than 13 disconnected mockups, every screen renders inside one persistent master shell: skip link (`Skip to administration workspace`), `#131157` 7-hub navigation rail with nested screen links, `#FFFFFF` sticky top bar with hierarchical breadcrumb (`IEEE UR Admin / <Hub> / <Screen>`), global search input, signed-in officer + MFA (`aal2`) session chip, and a permanent synthetic-demo disclosure strip.
3. **Responsive Reflow From `1920px` Desktop Down to `320px` Mobile:**
   - **Desktop (`> 960px`):** Persistent `276px` left navigation rail alongside fluid multi-column KPI, split-editor, and 3-column form-builder layouts (`max-width: 1376px`).
   - **Tablet (`681px–960px`):** Left rail converts into an off-canvas modal drawer triggered by `☰ Menu` (`aria-expanded`, `Escape` and backdrop close, focus restoration); multi-column editors stack cleanly.
   - **Mobile (`320px–680px`):** Essential for on-site event coordinators projecting/rotating QR tokens or performing manual check-ins. Data tables reflow automatically into labeled vertical cards (`td[data-label]::before`) eliminating horizontal page overflow while maintaining `>= 44px` (`2.75rem`) primary touch targets.
4. **Strict Synthetic Demonstration Data Policy:**
   - Every sample KPI, quota gauge, schedule, and participant row carries an explicit `[DEMO]` / `Synthetic Demo Data` badge so mock figures are never mistaken for verified IEEE University of Rwanda institutional statistics.

---

## 3. Complete 7-Hub & 13-Screen Inventory (`ADMIN-001` – `ADMIN-013`)

The baseline **7 approved management hubs** organize all 13 required visual specimens without top-level menu clutter:

| Hub | Specimen ID | Screen Title | Critical Architecture & Owner-Decision Representations (`Q1`–`Q9`, `R1`–`R5`) |
| :--- | :--- | :--- | :--- |
| **1. Overview** | **`ADMIN-001`** | Master Dashboard Overview | University-wide operational pulse, priority review/triage table, authentic ImageKit (`3 GB`), Brevo (`300/day UTC`), and Supabase (`500 MB`) quota meters, external watchdog backup age (`7h`), and whole-university UR scope notice. |
| **2. Public Website** | **`ADMIN-002`** | Public Website Content Management | WAI-ARIA tabs for News & Photo Reports (live keyword/status filter, milestone revisions, detail-page `>=120` char check), Leadership & Portrait Consent gate (`historical_owner_authorized`, `verified_consented`, `missing` -> neutral placeholder), 4-tier Technical Communities charter gate (`0` invented college chapters), and Projects/Research/Directories. |
| **3. Events, Attendance & Gallery** | **`ADMIN-003`** | Events Management | Multi-campus UR & Region 8 scheduled events vs. `documented_undated_archive` (`registration_mode = 'none'` enforced), advance registration counts strictly separated from session attendance. |
| **3. Events, Attendance & Gallery** | **`ADMIN-004`** | Native Attendance Management | Revocable `SHA-256` `session_qr_tokens` (`static_window` + honestly framed `rotating_projector`), IEEE A4 flyer download, mobile `/attend/:token` preview (**mandatory Full Name + Email**, **optional Phone**, UR college selector), personal pass / 6-digit HMAC OTP anti-impersonation breakdown (`ticket_verified` vs `self_asserted_walkin`), manual officer check-in modal, and audited `attendance_corrections` modal requiring a mandatory reason. |
| **3. Events, Attendance & Gallery** | **`ADMIN-009`** | Media Library | Dual-provider catalog: immutable separate-file ImageKit assets (`v2` current, `v1` retained, active reference lock badge), `isPrivateFile = true` restricted assets (`<=300s` signed URL minting), and keyless URL-based IEEE Rwanda Flickr import (`/photos/ieeerwanda/` owner check, `0 B` ImageKit quota, non-destructive local detachment). |
| **3. Events, Attendance & Gallery** | **`ADMIN-010`** | Media Storage, Recycle Bin & Cleanup | Real ImageKit usage (`3 GB` DAM including in-flight `declared_bytes`, `20 GB` bandwidth, `0/500` cache purges), configurable retention form (**locked manual-only Recycle Bin purge**, **`current + 1` version target overridden by pinned references**, **`168-hour` / 7-day abandoned upload cleanup**, auto eligible orphan cleanup), and Recycle Bin table with destructive purge confirmation dialog. |
| **4. Forms & Submissions** | **`ADMIN-005`** | Unified Form Creation Center | 3-column builder (`draft r4` alongside live `published v2`), 6 institutional templates (**zero anonymous mode**), locked Section 1 (**mandatory visible Full Name + Email**, optional Phone), UR multi-college options, single-controller conditional visibility, Kigali windows, capacity/waitlist, and tab-scoped `sessionStorage` shared-device draft safety. |
| **4. Forms & Submissions** | **`ADMIN-006`** | Form Submissions Management | Live search/status filter across `/contact` inquiries (`confidential_pii`, `12m` expiry anchored to `resolved_at`), project proposals (`public_candidate` -> draft conversion), formula-safe CSV export (`aal2`), and 1:1 Brevo reply handoff. |
| **5. Communications** | **`ADMIN-007`** | Communication Creation Center (CCC) | Atomic UTC `email_daily_quota_ledger` strip (`P0` `50` + `10` emergency reserve, `P1` `100`, `P2/P3/[TEST]` `140` auto-spillover, conservative `unknown_in_flight` carry-over), **institution-owned Auth (`auth_officer_invite`, `2× P0` `auth_email_change_dual`) + application templates**, multi-day campaigns, declarative JSON workflows, and scoped suppressions (marketing opt-out never blocks `P0`/`P1`). |
| **5. Communications** | **`ADMIN-008`** | Email Template Editor & Preview | Visual block + HTML import/export editor, context-typed variable badges (HTML-escaped text vs. HTTPS-allowlisted URLs), pinned `f-jpg` ImageKit banner, `[TEST]` dispatch (counted in quota), and scriptless CSP-locked preview with interactive **Desktop (`600px`) / Mobile (`375px`)** toggle. |
| **6. People & Access** | **`ADMIN-011`** | People, Teams & Access Management | Side-by-side separation of 5-role Officer Team (`ADMIN`/`APPROVER` `aal2` badges, scoped `COORDINATOR` assignments, 7-day email-bound invitations, self-edit & last-admin lock notices) vs. account-free deduplicated UR Participants & Subscribers directory. |
| **7. Analytics, Audit & Settings** | **`ADMIN-012`** | Analytics & Audit Activity | UR multi-college participation distribution bars (`SECURITY INVOKER` SQL aggregation, `[DEMO]` labeled) and cursor-paginated append-only `audit_activity_logs` (scrubbed of tokens/PII). |
| **7. Analytics, Audit & Settings** | **`ADMIN-013`** | System Settings | Governed `site_settings` (`IEEE University of Rwanda Student Branch` live-text gate, mailbox verification gate, `Q8` retention schedule) and `R5` recovery custody status (daily `age`-encrypted `pg_dump`, write-ahead private GitHub erasure journal `Head Seq #42`, and external operations-host hourly watchdog with non-email critical alarm). |

---

## 4. Accessibility & Executed Verification Summary

- **`[EXECUTED-CHECK]` Programmatic WCAG 2.2 Contrast Audit (`13/13` Token Pairs Passed):**
  - `#00629B` on `#FFFFFF` (`6.52:1` AA), `#131157` on `#FFFFFF` (`16.86:1` AAA), `#E2E8F5` on `#131157` (`13.73:1` AAA), `#63D2FA` on `#131157` (`9.74:1` AAA), `#FAE043` on `#131157` (`13.41:1` AAA), `#22509E` on `#FFFFFF` (`7.75:1` AAA), `#4B5058` on `#FFFFFF`/`#F4F4F5` (`8.12:1` / `7.38:1` AAA), semantic badges (`#065F46`/`#ECFDF5` `7.35:1`, `#92400E`/`#FFFBEB` `7.02:1`, `#991B1B`/`#FEF2F2` `7.52:1`, `#1E40AF`/`#EFF6FF` `7.89:1`), and control borders (`#6B7280`/`#FFFFFF` `4.83:1` `> 3:1` SC 1.4.11).
- **`[EXECUTED-CHECK]` Structural & Semantic Integrity (`Node 22.23.2`):**
  - Verified all `13` `ADMIN-001`..`ADMIN-013` sections and unique `H1` headings, `33` explicit `<label for="...">` associations, WAI-ARIA `tablist`/`tab` keyboard arrow navigation (`ArrowLeft`/`ArrowRight`), `6` native modal `<dialog>` confirmations (`Escape` dismiss & backdrop), valid local gallery image paths, `node --check` JS syntax, and `0` trailing-whitespace defects.
- **`[UNVERIFIED-ENV]` Host Browser Visual Review Note:**
  - Interactive host browser inspection across desktop, tablet, mobile (`320px`), and `200%` native zoom is ready for Gilbert Tuyambaze using the preview steps in Section 1.

---

## 5. Visual Approval Gate Checklist (For Gilbert Tuyambaze)

Production `/admin` React implementation remains **strictly gated** until Gilbert reviews [`specimen/admin/index.html`](../specimen/admin/index.html) and confirms:

1. Master shell visual fidelity with `Master Visual Specimen v1.0` (`#131157` rail, `#FFFFFF`/`#F4F4F5` workspace, `Open Sans` hierarchy, pill CTAs).
2. Clarity and nontechnical usability of the **7 approved management hubs** across `ADMIN-001` through `ADMIN-013`.
3. Representation of whole-university **IEEE University of Rwanda** scope alongside accurate historical Univ-Rwanda attribution.
4. Accurate UI workflows for Brevo CCC quota/Auth templates (`ADMIN-007`/`008`), ImageKit + keyless Flickr + manual Recycle Bin (`ADMIN-009`/`010`), and mandatory-identity UFCC forms & anti-impersonation QR attendance (`ADMIN-004`/`005`/`006`).

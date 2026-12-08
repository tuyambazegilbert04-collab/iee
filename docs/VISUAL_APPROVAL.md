# Official Visual Specimen Approval — IEEE Univ-Rwanda Student Branch

**Document Status:** Authoritative Visual Baseline Record
**Approval Authority:** Gilbert Tuyambaze (Project Owner & Phase Approval Authority)
**Approval Date:** December 6, 2026
**Approved Version:** Master Visual Specimen `v1.0`
**Decision:** **APPROVED**

---

## 1. Versioned Baseline & Cryptographic Reference

The approved **Master Visual Specimen `v1.0`** is preserved intact in the repository as an immutable local visual baseline:

- **Git Branch:** `feat/ieee-redesign`
- **Exact Specimen Baseline Commit:** `6d9b89a3b2850fe3c3176608c8396b6da760c7c1` (short: `6d9b89a`)
- **Version Tag:** `visual-specimen-v1.0` (points directly to `6d9b89a3b2850fe3c3176608c8396b6da760c7c1`)
- **Preserved Specimen Artifacts:**
  - [`specimen/index.html`](../specimen/index.html)
    - Git Blob SHA-1: `d21b62f510275524d6bf355131d0875a059374d0`
    - SHA-256: `680150d26fb4a1387fb9558eab4e05eeae81277fddad78e6d20dbae90c488153` (`41,318` bytes)
  - [`specimen/specimen.css`](../specimen/specimen.css)
    - Git Blob SHA-1: `557bcae29a674daa50ee61b8ffc5bbdc13809e49`
    - SHA-256: `0d416a4b7205cdf9c9ff9ad14e7e9ea4a70863f027729df9d16e32248047cac9` (`28,676` bytes)
- **Companion Specimen Specification:** [`docs/VISUAL_SPECIMEN.md`](VISUAL_SPECIMEN.md)

---

## 2. Approved Visual Assessment Categories (10 / 10 Approved)

Gilbert Tuyambaze reviewed `Master Visual Specimen v1.0` and approved all ten visual assessment categories:

| # | Visual Assessment Category | Decision | Locked Specimen Reference |
| :--- | :--- | :--- | :--- |
| 1 | **Header and utility navigation** | **APPROVED** | Two-tier shell: Global IEEE utility bar with `45°` cyan accent underline + transparent-over-hero / white-scrolled main header (`specimen/index.html`, `specimen/specimen.css`). |
| 2 | **Hero composition and photographic treatment** | **APPROVED** | Full-bleed authentic branch photography (`16:10` stacked on mobile) with lower-left `#131157` + `#FFFFFF` two-tier split card, static-first presentation, manual photo switch control, and `36px` `45°` bottom-right chamfer. |
| 3 | **Typography, font weights and heading sizes** | **APPROVED** | `Open Sans` (`300` Light display headings with `-0.01em` tracking, `300 italic` pathway prompt, `400` Regular body/card titles, `600` nav, `700` bold uppercase kickers & pill CTAs). |
| 4 | **Colors and editorial content panels** | **APPROVED** | `#00629B` IEEE Master Brand Blue, `#131157` Deep Indigo-Navy panels, `#22509E` Action Blue, `#FFFFFF` & `#F4F4F5` alternating surfaces, `#FEEECC` warm cream innovation bodies, `#FAE043` gold kickers on dark blue overlays, `#2AB5E8` `1px` decorative cyan lines. |
| 5 | **News and event card proportions** | **APPROVED** | `4px` border-radius photographic cards with bottom `rgba(29, 77, 143, 0.92)` (`#1D4D8F` base) translucent overlay panels, gold kickers, and `28px` desktop grid gaps. |
| 6 | **Cyan dividers and angular section transitions** | **APPROVED** | Centered `1px` `#2AB5E8` vertical section-bridging hairlines, `45°` angled cyan rules, `45°` bottom-right section chamfers, and full-width `#2AB5E8` footer top hairline. |
| 7 | **Interactive audience selection panels** | **APPROVED** | `5fr : 7fr` *"Find your path at IEEE Univ-Rwanda"* vertical tab list with inline SVG `45°` cyan connector extending into the `#131157` deep-navy content panel. |
| 8 | **Buttons, spacing and content alignment** | **APPROVED** | `9999px` outlined pill buttons (`1.5px solid #22509E`, uppercase tracked `700` text, `#00629B` hover inversion), bold `> Action` chevron links, `1320px` max container width, and fluid `clamp(1.25rem, 4vw, 3.5rem)` gutters. |
| 9 | **Footer design** | **APPROVED** | Clean `#FFFFFF` institutional footer beneath a vertical + full-width `#2AB5E8` cyan hairline, 4-category sitemap columns, working branch identity block, and IEEE policy links. |
| 10 | **Mobile and tablet presentation** | **APPROVED** | Content-driven heights (zero `100vh` traps or pinned card links), `2×2` / `1fr` collapsible 4-category drawer, `2`-col (`lead` full-width) tablet innovation grid, and `1fr` mobile stacking with `16:10` hero media above the split card. |

---

## 3. Binding Design Lock & Change-Control Policy

1. **Authoritative Local Reference:** `Master Visual Specimen v1.0` (`6d9b89a3b2850fe3c3176608c8396b6da760c7c1`) is now the binding local visual reference for the IEEE Univ-Rwanda Student Branch website redesign alongside `https://www.ieee.org/` and official IEEE brand guidelines.
2. **No Unapproved Visual Deviations:** Neither Gemini Carbon nor GPT may introduce alternative typography, color palettes, component geometry, border radii, layout patterns, or decorative treatments during Phase 1–7 implementation without explicit approval from Gilbert Tuyambaze.
3. **No Redundant Visual Re-Approval Requests:** Engineering must not request another visual approval unless a material design change is proposed and justified.
4. **Baseline Preservation:** `specimen/index.html` and `specimen/specimen.css` must remain preserved intact in the repository as the versioned `v1.0` visual baseline (`0` unapproved modifications).

---

## 4. Explicit Scope Boundaries & Phase 1 Gate Status

1. **Scope of Visual Approval:**
   - This approval covers **visual direction and layout presentation only**.
   - It does **not** independently certify:
     - Rendered WCAG 2.2 AA accessibility compliance (`[UNVERIFIED-ENV]` browser/assistive-tech checks remain required).
     - Application or Supabase database security (`IR-04`, `IR-05` server-side controls remain required before Phase 5 live operations).
     - Runtime functional correctness across routes, forms, and deployment rewrites.
     - Official IEEE Organizational Unit branding lockup or University of Rwanda seal co-branding authorization (`IR-03`; working live-text identity remains governed by [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md)).
2. **Phase 1 Authorization Gate:**
   - Visual Gate (Gilbert Tuyambaze): **APPROVED** (`2026-12-06` — this document).
   - Engineering Gate (GPT Independent Review): **APPROVED** (`2026-12-06` — see [`docs/PHASE_0_FINAL_REVIEW.md`](PHASE_0_FINAL_REVIEW.md)).
   - **Phase 1 (Master Design System Tokens & Accessible UI Primitives)** is now authorized within the design-system and accessible-primitives scope per [`docs/IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md).

# Specimen vendor assets (isolated)

These files exist only for the offline Phase 5.3 administration specimen. They are **not** dependencies of the production application: nothing here is imported by `src/`, and `package.json` / `package-lock.json` are unchanged.

| Asset | Version | Source | Files kept | License |
|---|---|---|---|---|
| GSAP Core | 3.15.1 | `npm pack gsap@3.15.1` | `gsap/gsap.min.js` | GSAP Standard "no charge" license — https://gsap.com/standard-license |
| GSAP Flip | 3.15.1 | same package | `gsap/Flip.min.js` | same |
| Open Sans | @fontsource/open-sans 5.3.1 | `npm pack @fontsource/open-sans` | latin 300, 300 italic, 400, 600, 700 (`.woff2`) | SIL Open Font License 1.1 (`open-sans/LICENSE`) |

When the admin interface moves into production, GSAP should be added through `package.json` with the same pinned version and approved through the normal dependency gate. These vendored copies should not be imported.

# IEEE UR-CST Student Branch — Content & Asset Inventory (`Phase 0 Remediated`)

**Date:** 2026-12-06 (Reconciled post-Independent Review `IR-02`, `IR-03`, `IR-12`)  
**Governance Reference:** See [`docs/CONTENT_GOVERNANCE.md`](CONTENT_GOVERNANCE.md) for binding quarantine, naming, and publication rules.

---

## 1. Institutional Identity, Milestones & Contact Verification Status (`IR-02`, `IR-03`)

Existing repository strings are distinguished strictly from externally verified facts:

| Attribute | Value in Repo / Public Sources | Evidence & Discrepancy Notes | Verification Status & Action Required |
| :--- | :--- | :--- | :--- |
| **Working Full Name** | `IEEE University of Rwanda — College of Science and Technology Student Branch` | Standardized working identity from Phase 0 remediation brief (§5); `src/App.tsx` previously mixed `IEEE URSB` and `IEEE University of Rwanda Student Branch`. | **PROPOSED WORKING NAME** (Pending formal OU name confirmation by Gilbert) |
| **Working Short Name** | `IEEE UR-CST Student Branch` | Standardized short display name (§5). | **PROPOSED WORKING NAME** |
| **Establishment Timeline** | March 2023 press report vs. 2024 IEEE vTools notice | Public press coverage ([Africa-Press / UR report, March 2023](https://www.africa-press.net/rwanda/culture-and-art/ur-empowers-future-innovators-with-launch-of-ieee-students-branch-stempower-center)) describes launching an IEEE Students Branch at UR-CST, whereas a later [2024 IEEE vTools public notice (#151505)](https://enotice.vtools.ieee.org/public/151505) references Student Branch establishment activities. | **UNVERIFIED MILESTONE DATE** — Do **not** publish a single hard charter/inauguration date until Gilbert confirms the official IEEE OU formation date. |
| **IEEE Geographic Unit** | IEEE Region 8 · IEEE Rwanda Subsection | Referenced in `src/App.tsx:123` and visible on `TECHX2.jpg` (`IEEE Rwanda` logo). | **PLAUSIBLE / PENDING FORMAL SIGN-OFF** |
| **Contact Mailbox** | `ieeeursb@ur.ac.rw` | Hardcoded in `src/App.tsx:79, 96, 126, 135`. Active inbox routing and officer access have not been tested. | **UNVERIFIED MAILBOX OWNERSHIP** — Confirm active monitoring with Gilbert/Webmaster before relying on it in production (`IR-02`). |
| **External Join URL** | `src/App.tsx:43` deep `createwebaccount` URL (`ShowMGAMarkeatbilityOptIn=true`) | Points to `ieee.org`, but query params/redirects and student grade selection were not tested in a live browser (`[UNVERIFIED-ENV]`). | **REPLACE WITH CANONICAL `https://www.ieee.org/membership/join`** & verify redirect manually before release (`IR-12`). |

---

## 2. Existing Source Copy Audit (`src/App.tsx`)

| Source Location | Summary of Copy | Classification | Remediation / Usage Rule |
| :--- | :--- | :--- | :--- |
| `App.tsx:123` (*About intro & Why the branch exists*) | Narrative connecting UR academic theory with IEEE engineering practice across Rwanda's energy, connectivity, infrastructure, and digital sectors. | **`[REPO-SOURCE-COPY]`** | Suitable as draft `/about` narrative pending Gilbert review; makes no numeric claims. |
| `App.tsx:123` (*Who we are and our status*) | States operation under IEEE Constitution & Bylaws and recognition as a University of Rwanda student organization. | **`[REPO-SOURCE-COPY — Governance Claim]`** | Require Branch Counselor / Gilbert confirmation of exact governance wording before final publication. |
| `App.tsx:123` (*Mission, Vision & 3 Commitments*) | Branch Mission, Vision (referencing IEEE Region 8), and *01 Join / 02 Put knowledge to work / 03 Lead with impact*. | **`[REPO-SOURCE-COPY]`** | Preserve draft text for Gilbert sign-off. |
| `App.tsx:28–32` (*3 Event Tracker items*) | `12 APR 2026` (*Build your first IoT prototype*, Huye campus, `"Registration open"`), `25 APR 2026` (*Careers that cross borders*, `"Planned"`), `07 MAY 2026` (*IEEE student leadership forum*, `"Save the date"`). | **`[STALE / UNCONFIRMED REPO FIXTURES]`** | **Critical (`IR-02`):** Relative to December 2026, April/May 2026 dates are in the past. Must **not** display as open/planned. Confirmed held events move to `Past Events`; unconfirmed placeholders are omitted. |
| `App.tsx:124` (`.event-template`) | Public code block showing `scope: URSB \| IEEE`, `status: Planned`, `date: YYYY-MM-DD`. | **`[INTERNAL AUTHORING NOTE]`** | Remove from public UI in Phase 4; move authoring rules to `docs/CONTENT_GOVERNANCE.md`. |
| `App.tsx:125` (*3 Updates items*) | `06.09.25` (*First IEEE Day*), `18.08.25` (*Student projects on campus*), `02.08.25` (*Meet the students behind our next chapter*) — all linking to `#contact`. | **`[REPO-SOURCE-COPY — Broken CTAs]`** | Confirm whether full article text exists; remove `#contact` link mismatch (`IR-01`, `IR-02`). |

---

## 3. Brand, Gallery & Portrait Asset Inventory (`[SOURCE-OBSERVED]`)

### 3.1 Brand & Starter Assets

| File | Dimensions & Size | Source Findings | Governance Disposition (`IR-03`, `IR-11`) |
| :--- | :--- | :--- | :--- |
| `src/GALLERY/logo.PNG` | `1774×887` RGB (`861.1 KB`; `881.81 kB` built) | Combines circular **University of Rwanda** seal + `"University of Rwanda \| IEEE Student Branch"` on opaque white background; also used as `<link rel="icon">`. | **PRESERVE FILE ON DISK; DO NOT ASSUME APPROVED.** Use live-text working identity (`IEEE UR-CST Student Branch`) + lightweight favicon until official IEEE lockup & UR seal permission are confirmed. |
| `src/assets/*` & `public/*.svg` | 5 files (`hero.png`, `react.svg`, `vite.svg`, `favicon.svg`, `icons.svg`) | Unused Vite starter template files. | **PRESERVE ON DISK** until cleanup is authorized. |

### 3.2 `src/GALLERY/` Event & Campus Photographs (`12` JPEG files)

*Note: All 12 photographs are authentic event/campus images checked into the repository; publication permission/photographer credit and exact event dates should be confirmed by Gilbert (`IR-02`).*

| File(s) | Dimensions & Size | Visible Scene & Banners (`[SOURCE-OBSERVED]`) | Recommended Placement (Subject to Permission Sign-Off) |
| :--- | :--- | :--- | :--- |
| `TECHX1.jpg`–`TECHX4.jpg` | `800×500` to `800×640` (`86`–`162 KB`) | Group & speaker photos at **"IEEE COMPUTER SOCIETY SYP TECHX RWANDA 2026 — Rethinking Career Growth in a Digital Age"**; backdrop (`TECHX2.jpg`) displays `IEEE \| UR Student Branch`, `CMU-Africa IEEE SB`, `IEEE Rwanda`, `IEEE Young Professionals`, `IEEE Computer Society`, `IEEE Foundation`, `IEEE SPAx`, `Adaption Labs`; `TECHX4.jpg` shows speaker with IEEE table flag. | Hero, Gallery (`TechX Rwanda`), Activities/Updates recaps (labeled accurately as documented regional symposium activity). |
| `INDUSTRIAL VISIT1.jpg`, `INDUSTRIALVISIT2.jpg`, `INDUSTRIALVISIT3.jpg` | `2048×1366` (`968.6 KB`), `800×607` (`189.7 KB`), `800×534` (`133.7 KB`) | Students in white IEEE / IEEE YP / IEEE CS shirts at **Zipline Muhanga — Flight Operations** apron and maintenance bay (`INDUSTRIAL VISIT1.jpg` currently unused in `App.tsx`). | Hero (`INDUSTRIAL VISIT1.jpg` with responsive sizing), Gallery (`Industrial Visits`), Activities recaps. |
| `START1.jpg`, `START 2.jpg`, `START4.jpg`, `START5.jpg` | `799×534` to `800×600` (`79`–`105 KB`) | Campus presentations & panel discussions alongside **IEEE ComSoc Rwanda** banner (`START1.jpg`), **CMU-Africa IEEE SB** societies banner (`START 2.jpg`), and **`IEEE \| UR — University of Rwanda IEEE Student Branch`** roll-up banner (`START4.jpg`, `START5.jpg`). | Communities (ecosystem collaboration context), Membership, Gallery (`Campus & Joint Forums`). |
| `START3.jpg` | `1536×2048` (`971.2 KB`) | Outdoor monument sign reading **"UNIVERSITY of RWANDA — COLLEGE OF SCIENCES AND TECHNOLOGY — SCHOOL OF MINING & GEOLOGY"**. | `/about` and `/contact` campus context (with compression/lazy-loading). |

### 3.3 `src/team profile/` Portraits (`6` files) — **Strict Quarantine & Consent Matrix (`IR-03`)**

| File | Role in `App.tsx` | Dimensions & Size | Visual Findings | Binding Governance Action |
| :--- | :--- | :--- | :--- | :--- |
| `chairman.png` | `Chairman` | `328×349` RGBA (`76.1 KB`) | Real student portrait on dark cutout background; officer name & consent unrecorded in repo. | **HOLD PENDING NAME & CONSENT CONFIRMATION** (Use neutral placeholder until Gilbert confirms current officer & consent). |
| `vice chairman.png` | `Vice Chairman` | `1254×1254` PNG (`526.1 KB` / `538.75 kB` built) | Studio portrait in suit with Rwandan flag lapel pin before national flag — resembles an official public/government portrait rather than a verified student officer headshot. | **QUARANTINED PENDING IDENTITY VERIFICATION** — Exclude from public officer UI unless explicitly verified with consent. |
| `secretary.jpeg` | `Secretary` | `165×123` JPEG (`12.1 KB`) | **3D white robot stock illustration.** | **QUARANTINED — NEVER RENDER PUBLICLY** (Preserve file on disk; render neutral SVG placeholder). |
| `webmaster.jpeg` | `Webmaster` | `389×554` JPEG (`99.1 KB`) | Real student headshot; officer name & consent unrecorded in repo. | **HOLD PENDING NAME & CONSENT CONFIRMATION.** |
| `media lead.jpeg` | `Media Lead` | `553×762` JPEG (`210.0 KB`) | Real student portrait taken at Zipline apron; officer name & consent unrecorded in repo. | **HOLD PENDING NAME & CONSENT CONFIRMATION.** |
| `treasurer (2).jpeg` | `Treasurer` | `330×220` JPEG (`13.0 KB`) | **Vecteezy-watermarked AI cyborg/robot stock image.** | **QUARANTINED — NEVER RENDER PUBLICLY** (Preserve file on disk; render neutral SVG placeholder). |

---

## 4. Phase 3 Production Homepage Asset & Content Allocation (`2026-12-07`)

All homepage content in [`src/app/homepageData.ts`](../src/app/homepageData.ts) and [`src/app/HomePage.tsx`](../src/app/HomePage.tsx) adheres strictly to Sections 1–3 above:

- **Hero (`2` authentic branch photographs, static-first manual switcher):** `INDUSTRIAL VISIT1.jpg` (`2048×1366`, default slide, `fetchPriority="high"`) and `TECHX1.jpg` (`800×500`, manual toggle slide).
- **Happening Across Our Student Branch (`3` documented activities):** `TECHX1.jpg` (`800×500`), `INDUSTRIALVISIT2.jpg` (`800×607`), and `START4.jpg` (`800×600`), labeled `Documented Activity` with `IEEE Region 8` / `UR-CST SB` scope markers (zero stale April/May 2026 `"Registration open"` fixtures).
- **Latest Innovations & Technical Focus (`3` cream editorial cards):** `TECHX4.jpg` (`800×640`), `START1.jpg` (`799×534`), and `INDUSTRIALVISIT3.jpg` (`800×534`), illustrating verified UR-CST engineering focus domains without fabricating student project records.
- **Technical Communities & Opportunities:** Categorizes `IEEE Computer Society`, `IEEE ComSoc`, `IEEE PES`, and `IEEE SIGHT` under `Global IEEE Community` / `Global IEEE Program`, lists documented `Regional Ecosystem Collaborations`, claims `0` unconfirmed local chapters/affinity groups, and routes official enrollment to `https://www.ieee.org/membership/join`.
- **Executive Leadership (`6` roles):** Renders `ProfilePlaceholder` (`Official Portrait Pending` / `Officer Name Pending Verification`) for `Chairman`, `Vice Chairman`, `Secretary`, `Treasurer`, `Webmaster`, and `Media Lead` (`0` imports from `src/team profile/`).
- **Community Gallery (`4` authentic photographs):** `TECHX2.jpg` (`800×640`), `TECHX3.jpg` (`800×640`), `START 2.jpg` (`800×600`), and `START5.jpg` (`800×450`) (`START3.jpg` `1536×2048` campus monument sign remains preserved for `/gallery`, `/about`, and `/contact`).


## Phase 3 final historical portrait authorization — 2026-12-07

[SOURCE-OBSERVED] Gilbert’s final handover authorizes restoring chairman.png, webmaster.jpeg and media lead.jpeg in their historical source roles, confirmed in ac0e171:src/App.tsx. All six original assets remain unchanged. This narrowly supersedes the earlier blanket homepage placeholder allocation: three historical photographs and three neutral placeholders now render. Individual names, current-term identities and publication consent are still pending Gilbert’s confirmation; no personal names are invented. Secretary/treasurer robot or watermarked assets and unverified Vice Chairman remain excluded. See the [provenance matrix](PHASE_3_REMEDIATION.md).

Developer recognition now appears separately immediately after Leadership using centralized developer.ts and a neutral GT monogram. No supplied developer portrait is assumed, and no officer image is reused as the developer identity.


## Developer portrait supplied by Gilbert — 2026-12-07

[SOURCE-OBSERVED] Gilbert supplied portfolio `https://tuyambaze-gilbert.vercel.app/` and two portrait URLs under `/images/`: `gilbert-tuyambaze-dark.jpeg` and `gilbert-tuyambaze-light.jpeg`. Both were downloaded and inspected. The light variant (719×1080, 69,177 bytes) is stored unchanged at `src/assets/developer/gilbert-tuyambaze-light.jpeg` and selected for the white developer card through centralized developer.ts. The dark variant remains an alternative source, not an additional browser download. This supersedes the earlier GT-only presentation; GT remains the reusable component fallback. No officer portrait is reused as the developer image.


## Phase 4 public-page allocation — 2026-12-07

[SOURCE-OBSERVED] Institutional pages reuse existing mission/aspirational vision, six leadership roles and historical photograph mappings, and global/regional community taxonomy. About reuses the supplied authentic developer portrait and centralized profile. No new officer identity or charter is claimed. Activity pages reuse the three documented archive entries and all 12 original gallery photographs, with intrinsic dimensions inspected locally. News copy describes visible photographic context, without invented event dates or long-form article claims. Projects explicitly has no verified published project records; technical focus tracks are described as learning/exposure, not completed projects. Research uses general engineering-reading guidance; global opportunities and official resource links come from the existing catalog. Membership separates official enrollment from campus participation. Contact publishes only existing campus context and official IEEE support; unconfirmed mailbox/phone/current officer details remain absent. Local privacy/terms routes are operational website notices linked to official IEEE policies, not legal or institutional certification. Full hosting/privacy disclosures remain a release requirement.

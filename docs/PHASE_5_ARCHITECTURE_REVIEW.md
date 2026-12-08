# Phase 5.1 — Focused independent architecture review

**Date:** 2026-12-07 · **Reviewer:** GPT · **Decision: REJECTED**

Implementation approval is withheld pending the technical corrections below. The approved stack, static/dynamic partition and unified form/media/communications direction remain suitable foundations. This review does not authorize Phase 5.2.

Reviewed proposals: [Master specification](PHASE_5_MASTER_ENGINEERING_SPECIFICATION.md) (**M**), [Database/security architecture](PHASE_5_DATABASE_AND_SECURITY_ARCHITECTURE.md) (**D**), and [Implementation/acceptance plan](PHASE_5_IMPLEMENTATION_AND_ACCEPTANCE_PLAN.md) (**P**). Section references below use these abbreviations.

[SOURCE-OBSERVED] Findings concern proposed contracts and SQL fragments, not deployed vulnerabilities. Scope was the three documents, the existing AsyncResourceStatus definition and focused provider documentation checks. No complete repository audit, SQL execution, provider-account inspection, production change or external mutation was performed. Pre-existing working-tree changes are preserved.

## Authoritative owner decisions and documentation corrections

Gilbert's final instructions supersede conflicting proposal defaults:

- **Q6:** Recycle-bin permanent deletion is manual only. Retain current plus one previous version as the target; referenced/protected versions always survive, including older pinned versions. Abandoned-upload eligibility begins at **168 hours**, not 30 minutes. Automatic eligible orphan cleanup is enabled. Settings are configurable; configuration cannot bypass reference/protection safeguards. Recycling an asset is not authorization to auto-purge it after 14 days.
- **Q7:** Full name and email are mandatory for participant/form intake. Anonymous attendance, feedback and applicable institutional submissions are prohibited. Phone is optional by default; additional fields are configurable. Public browsing remains unauthenticated, and ordinary submissions require **no Supabase account**. Necessary identity verification and server-side PII authorization remain required. Later controlled anonymization for retention is distinct from anonymous intake.
- **Communications:** Every authentication and application-generated email must use institution-owned templates and Brevo delivery. This includes Auth invitations/recovery/email changes, tests, confirmations, alerts and campaigns.
- **Canonical runtime correction:** **Five-state AsyncResourceStatus:** `unconfigured | loading | empty | populated | error`. The existing TypeScript union already has all five. M §1.1 and P §§3–5 incorrectly call this four-state; the diagram and AC-02 need the same terminology. Configured empty/error states must never resurrect static fixtures. This report supplies the correction without editing the three submitted documents.

All nine owner questions have an established direction per Gilbert. They are not reopened here. Account provisioning, evidence capture and technical/privacy verification remain implementation prerequisites, not unanswered product-direction questions.

## Table and workflow reconciliation

[EXECUTED-CHECK] A distinct-name enumeration of D §2 identifies **40 tables**, not 28 numbered entries:

| Domain | Actual tables |
|---|---:|
| Identity/governance | 5 |
| Institutional content/revisions | 8 |
| Media/gallery | 5 |
| Events/attendance | 6 |
| Forms | 3 |
| Communications/notifications | 7 |
| Operations/audit | 6 |
| **Total** | **40** |

The headings' advertised counts total 36; neither count equals the actual inventory. There is no demonstrated 28-table implementation. Forty tables are not inherently excessive: version rows, queues and audit records have legitimate lifecycles. Approval requires an accurate entity/key/workflow map, not compression to an arbitrary count. The seven dashboard hubs cover the requested module breadth, but the missing enforcement relationships below prevent a completeness verdict. References to the original owner brief are not a substitute for workflow-to-schema/permission/acceptance traceability.

## Blocking issues

### B1 — Publication and public-media access contradict the required security contract

**Evidence:** M §3; D §4. Public predicates explicitly allow `published_at IS NULL`; site_settings omits the timestamp gate altogether. gallery_items has no published_at column although the generic policy requires it. Child visibility does not consistently require a visible parent. The media predicate equates deletion protection with public eligibility: an active confidential template/revision asset can be protected without being public. Its unqualified `id` inside the reference subquery can bind to the inner reference row. Access to the reference table is otherwise revoked, so that policy also lacks an executable privilege contract.

**Required correction:** Public visibility requires published status, a non-null timestamp no later than now, and the applicable parent/consent conditions. Add a published-status/non-null timestamp constraint; keep scheduling visibility time-dependent in policy. Define gallery-item publication explicitly. Use qualified keys and a narrowly authorized public-media predicate based on public owners, never is_protected alone. Expose public column allowlists; prove views/search RPCs preserve authorization rather than bypassing base-table RLS. Supabase documents the view/service-role caveats in its [RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security).

**Acceptance:** Null/future timestamps, draft parents, private template assets and internal consent fields remain inaccessible through tables, views, search and media APIs.

### B2 — The schema cannot enforce its advertised ownership relationships

**Evidence:** D §§2.3–2.7. media_references.owner_id and content_revisions.entity_id are UUIDs, but site_settings has a text primary key. Polymorphic owner keys have no foreign keys or specified comprehensive equivalent. M uses email_template where D permits email_template_version. A version reference is not constrained to belong to the referenced asset; current-version pointers likewise lack an ownership relationship. The verified-publication URL CHECK accepts SQL NULL. Several event/form/submission/template links are only annotations or unbound version integers. institutional_blocks is promised but has no defined storage contract.

**Required correction:** Choose enforceable typed ownership or a validated registry/trigger contract, including owner creation/update/deletion and text-key settings. Bind version pointers to their parent and attendance registrations to the correct session event. Complete the declared FKs, supported entity types and detail-page completeness checks; require non-null evidence where verification depends on it. Map institutional blocks and communication preferences explicitly to their chosen tables/JSON fields. Do not add tables solely to match prose nouns.

**Acceptance:** Missing/wrong owners, cross-asset versions, cross-event registrations, nonexistent published form versions and null verification URLs are rejected transactionally.

### B3 — RBAC/MFA intentions are insufficiently specified at the actual mutation boundaries

**Evidence:** D §§3–5. The role matrix is useful, but per-operation USING/WITH CHECK, grant/column restrictions, function execution privileges and assigned-event/submission scopes are absent. Multiple permissive policies combine with OR, so publishing protection cannot depend on an informal second policy. SECURITY DEFINER and service-role calls need explicit caller/actor boundaries. Supabase Auth API provisioning plus separate application writes is not automatically one PostgreSQL transaction.

**Required correction:** Define executable transition rules, trusted subject resolution, inactive-user rejection, sensitive aal2 checks, restricted function ownership/search_path/EXECUTE and non-user-writable privilege columns. Store or deterministically derive scoped assignments. Cover user deletion and deactivation in last-admin locking. Specify atomic invitation consumption, verified invitation-email binding, bootstrap/recovery, expired-invite replacement and idempotent provisioning/reconciliation. UI hiding is not authorization. See PostgreSQL's [policy-combination rules](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

**Acceptance:** Direct API/RPC attempts, forged actor IDs, stale/revoked roles, aal1 sensitive requests, cross-event staff access and concurrent invitation/last-admin mutations cannot bypass policy.

### B4 — Media deletion remains racy; version pruning can destroy retained content

**Evidence:** M §§4.2–4.3/Q6; D §§2.4/5.2. Rechecking zero references before HTTP DELETE does not stop attachment immediately afterward. A PostgreSQL lock cannot span independent Edge/PostgREST calls implicitly. ON DELETE SET NULL on a pinned version loses its binding. Hard latest-plus-one pruning conflicts with retained revisions/templates/campaigns, and queued email bodies are not represented as reference owners. Native ImageKit versions versus separately uploaded immutable files are not distinguished.

**Required correction:** Prepare deletion transactionally under an asset/version lock and durable deletion state; every attachment path must take the same lock and reject deleting/purged targets. Perform remote I/O after commit, with leases, retries and recovery for remote-success/DB-failure. Preserve pinned versions and their exact delivery URLs; define protection for queued/sent communications. Choose native-version or separate-file semantics and the corresponding provider identifiers/deletion operation; a cache-busting query alone does not pin historical bytes. ImageKit describes its [asset-version behavior](https://imagekit.io/docs/dam/asset-versioning).

Apply final Q6: manual trash purge only, 168-hour abandoned uploads, automatic eligible orphans, configurable settings, protection overriding pruning targets. Test attachment **after the worker's preflight**, not only before worker startup. Flickr/static_repo must never enter remote deletion. Private draft/submission files also need delivery protection: database RLS does not secure a public CDN URL. Define private uploads and authorized delivery using [ImageKit security controls](https://imagekit.io/docs/media-delivery-basic-security), including transformation access.

### B5 — Auth SMTP and parallel senders bypass the claimed Brevo reservations

**Evidence:** M §7.1; D §5; P §2.1. Supabase Auth sends directly through SMTP, outside the application outbox. Separate queue-row locks do not serialize the daily account-wide budget. Provider snapshots are not atomic reservations. Proposed campaign caps conflict: 150 versus 140; the day/reset timezone is inconsistent. P0 cannot be guaranteed uninterrupted under an exhausted account quota.

**Required correction:** All Auth/application/test/alert/campaign channels must use institution-owned approved templates, Brevo and one enforceable budget authority. Specify an Auth email hook or controlled relay path, prohibit unaccounted dashboard/API sends, and reserve/reconcile recipient units atomically across workers and unknown provider outcomes. Supabase's [Send Email Hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook) can replace SMTP delivery; its feasibility and token-expiry behavior must be verified. Auth secrets require restricted, short-lived handling, not ordinary retained email logs. Define reset boundaries, priority budgets, expiry, failure feedback, provider idempotency/reconciliation and separate marketing opt-out from requested/security mail suppression. The [Brevo Free FAQ](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) confirms 300 daily sends and bounded transactional overflow; overflow is not a security-email delivery guarantee.

**Acceptance:** Concurrent Auth, test, reminder and campaign traffic cannot exceed the configured global allowance or send generic/non-institutional templates; delayed Auth jobs cannot deliver expired credentials.

### B6 — Email matching does not establish participant identity or physical presence

**Evidence:** M §5.2; D §2.5. A shared QR plus self-entered email can impersonate a registrant and corrupt attendance/conversion metrics. Rotating QR reduces replay duration but still permits forwarding. The combined phone duplicate policy has no corresponding enforcement. Email case-insensitivity does not trim whitespace. Session/token/registration/form checks need one transactional admission contract.

**Required correction:** Apply final Q7: mandatory name/email, no anonymous intake, optional-default phone, no ordinary Supabase account requirement. Verify identity where needed through a purpose-bound verification/capability or audited officer process before associating a person with registration/attendance. State the assurance level honestly. Enforce canonical email/phone handling, defined duplicate semantics, idempotency, capacity, correct-event registration linkage, and revocation/window checks under coordinated locks.

**Acceptance:** Knowing another attendee's email is insufficient to claim their record; expiry/revocation races and concurrent duplicate/capacity requests are tested. Public browsing and normal submissions remain account-free.

### B7 — Legacy preservation and recovery are not yet a safe cutover plan

**Evidence:** D §6; P §§2–3. An early UUID events definition conflicts with an existing bigint events table unless naming/order is resolved before migration 0009. Copying only “real non-fixture” rows does not preserve all legacy data; an events backup/mapping is not specified. Weekly encrypted pg_dump lacks an encryption/key/access/restore contract.

**Required correction:** Inventory and preserve **all** legacy rows in restricted storage, classify separately, record legacy-ID mappings, reconcile counts/checksums, and rehearse restartable expand/backfill/cutover plus recovery before retiring anything. Resolve name/type collisions first. Define backup scope (data, schema, RLS/functions/roles and Auth dependencies), an export role that actually sees all required rows, encryption before upload, separately controlled recovery keys, restricted destination/access, expiry and failed-backup alerts. External media and secrets need their own recovery inventory. Require a clean-environment restore rehearsal and owner-established RPO/RTO. Weekly cadence is acceptable only for an accepted up-to-seven-day recovery-point exposure. Supabase recommends [off-site exports for Free projects](https://supabase.com/docs/guides/platform/backups).

## High-priority corrections before implementation

1. **Forms and tokens — M §6; D §2.6:** Remove the proposed anonymous modes/email-only intake and prevent configurable schemas from removing mandatory name/email. Enforce published-version ownership/immutability, conditional-rule validity, bounded field/schema/payload sizes, hidden-answer rejection, atomic capacities and duplicate policies. Clarify whether public_share_token is merely a public identifier or a bearer capability; hash/revoke protected capabilities. Define double-opt-in/preference token purpose, rotation and expiry rules without breaking unsubscribe. Seven-day browser drafts must not silently persist confidential PII on shared devices.
2. **CCC and automation — M §7.2 versus D §2.7:** Trigger/action enums disagree; waitlist, configurable offsets/post-event feedback and reviewer assignment lack consistent representations. Define a durable, deduplicated execution/correlation contract for delayed steps, cancellation/rescheduling, replies and notification delivery; pin approved template versions. If “assign reviewer role” means submission routing, it must not mutate administrative RBAC. Validate interpolated URL/header contexts, not HTML escaping alone; sanitize final output and restrict CSS/image network sources as well as preview scripts. Prove retries do not silently duplicate sends.
3. **PII lifecycle — M §6.2; D §5.1:** Resolution-relative contact expiry needs a reliable resolved_at transition, not only submitted_at/retention_expires_at. Define erasure/redaction across responses, duplicate attendance JSON, correction snapshots, reviewer notes, emails, notifications, exports, revisions and backups. Preserve only justified suppression evidence and genuinely aggregate statistics; linkable hashes are not automatically anonymous. Restore must reapply deletion decisions. Immutable records must not become permanent stores of mandatory intake PII.
4. **Provider/free-tier operations — P §2.1:** ImageKit's [published plan](https://imagekit.io/plans/) confirms 3 GB DAM, 20 GB monthly bandwidth and 500 purges; concurrent upload reservations, actual-file validation and plan-specific API availability still need verification. Flickr's [new-key Pro prerequisite](https://www.flickrhelp.com/hc/en-us/articles/4404070036884-Flickr-API) makes existing authorized-key provisioning or a genuinely keyless reduced workflow necessary; oEmbed must not be promised as full album enumeration. Validate fixed owner identity/licensing and tolerate withdrawn CDN images. Vercel [Hobby eligibility](https://vercel.com/docs/plans/hobby) must be confirmed for the institution's ownership/use; non-commercial labeling alone is insufficient proof of personal-plan suitability.
5. **Backup/keep-alive availability — D §6; P §2.1:** A 48-hour health check is useful monitoring, not an anti-pause guarantee. Supabase describes [low activity over seven days](https://supabase.com/docs/guides/platform/free-project-pausing), not a contractual exemption for a periodic ping. GitHub [scheduled workflows can be delayed/dropped and public schedules disabled after inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Monitor backup age independently, support manual recovery and pausing/degraded states, and budget encrypted 90-day retention against [actual Actions storage/compute allowances](https://docs.github.com/en/actions/reference/limits). Release assets require their own deletion/access policy; Actions artifact retention does not establish one for releases.

## Nonblocking recommendations

- Retain the seven-hub IA and existing technology stack. Use one explicit module → capability → resource-scope → API/RPC → acceptance-test matrix; dedicated per-feature tables or services are not automatically necessary.
- Keep simple contact preferences in validated JSON if adequate; the ER diagram and schema must describe the same choice. Reconcile table names/counts and worker names after substantive fixes.
- Keep rotating projector QR optional unless the verified attendance assurance requirement requires it. Do not equate rotation with proof of physical presence.

## Proposed implementation order and gate

1. Revise these contracts against final Q6/Q7/email directions; close B1–B7 and obtain a focused architecture recheck plus Gilbert's approval.
2. Rehearse backup/restore and non-destructive legacy mapping in disposable staging; establish grants, scoped RBAC/MFA and negative publication tests before live data access.
3. Implement immutable forms/mandatory identity and transactional registration/attendance admissions, with the quota-controlled Auth/template foundation available before enabling invitation or confirmation sends.
4. Add media/version attachment and deletion fencing before automated cleanup; then communications workflows, complete dashboard modules and provider-failure tests. Retain the separate approved dashboard visual gate.
5. Execute adversarial/concurrency, privacy-erasure/restore and free-tier failure tests before staged activation. Retain all Phase 1–4 regressions and existing release conditions.

## Owner decisions and review limits

**Unresolved owner-direction questions: none**, per the final owner message. Do not reopen Q1–Q9. Link their established directions into the revised specifications, including reuse authorization, sender ownership, roles/IA, budgets, retention and Flickr provisioning. Actual credentials/ownership evidence, plan eligibility, privacy controls and recovery/identity assurance tests remain outstanding technical verification.

This review creates only this file. It does not update the proposals, implement migrations, authorize Phase 5.2, send email, upload media, commit, push or deploy. The architecture approval gate remains closed until corrected proposals pass review.

## Final targeted remediation re-review — 2026-12-07

**Decision: REJECTED — the five material corrections below remain unresolved.**

[SOURCE-OBSERVED] Reviewed PHASE_5_ARCHITECTURE_REMEDIATION.md against the corresponding revised M/D/P sections, rather than repeating the repository audit. The preceding review is retained as history. This is architecture verification only: no SQL, migrations, Auth/provider calls or executable security tests were run. Only this review file was edited.

### Finding closure assessment

| Findings | Re-review result |
|---|---|
| **B1** | Timestamp constraints, parent visibility and explicit public-media eligibility are corrected; the public-view privilege contradiction remains **open (R1)**. |
| **B2** | UUID settings identity, composite asset/form/template/event keys and non-null publication evidence are corrected. Concurrent polymorphic ownership integrity remains **open (R2)**. |
| **B3** | Architectural direction addressed: trusted DB roles, sensitive aal2 checks, consolidated transition checks, restricted privilege writes, scoped assignments, last-admin deletion/deactivation locking and invitation reconciliation. Executable bypass/concurrency tests remain mandatory; no runtime closure is claimed. |
| **B4** | Separate immutable files, durable deletion fences, pinned references, queued-email ownership and final Q6 are incorporated. Owner-reference synchronization depends on **R2**. |
| **B5** | Shared UTC ledger, Auth Hook, institution-owned templates, conservative timeout reservations and suppression separation are incorporated. Auth delivery-unit/coverage contract remains **open (R3)**. |
| **B6** | Account-free ticket/OTP/officer assurance and honest walk-in classification address raw-email registration claiming. OTP security and conditional duplicate enforcement remain **open (R4)**. |
| **B7 / HP3 / HP5** | Legacy-first preservation, encrypted off-site backups, offline recovery keys and restore tests are substantial improvements. Erasure-journal freshness, legacy PII and independent monitoring remain **open (R5)**. |
| **HP1 / HP2** | Mandatory identity, immutable versions, bounded schemas, hashed capabilities, draft-storage controls, context-aware sanitization and durable scoped automations are incorporated as architecture contracts. Execution remains unverified. |
| **HP4** | In-flight upload accounting, restricted-file delivery, honest keyless Flickr scope and hosting eligibility gates are incorporated. Actual account/API/quota behavior remains a staging/release prerequisite. |
| **TR-1** | Static enumeration confirms **45 distinct numbered public tables**. Five additions to the former 40—scoped assignments, attendance challenges, automation executions, daily quota ledger and erasure ledger—each address a required control. No unnecessary new subsystem is evident. Inventory prose still incorrectly says 44 and Domain G says 7; correct those labels. |
| **TR-2 / IS-1** | Closed architecturally: all three proposals use the five-state contract; campus/college and host-campus fields support University of Rwanda-wide participation without inventing college-level IEEE units. Historical CST provenance and the separate public branding-approval boundary remain intact. |
| **Q1–Q9** | Owner directions are recorded in M §10 and preserved. Q6/Q7, account-free access, mandatory identity and institution-owned Brevo mail are not reopened. Provider, privacy and authorization evidence remain verification gates. |

### Unresolved material blockers and closure tests

**R1 — Public media view cannot meet its stated privilege contract (B1).** M §3.1 and D §§3.3/6.1 specify security-invoker views while revoking all anonymous SELECT on media_assets/media_references. A security-invoker view does not supply missing underlying SELECT rights; a boolean SECURITY DEFINER visibility predicate does not supply projected media columns either. Select one executable boundary: narrowly granted columns with enforced row policies, or an explicitly restricted privileged projection/RPC. Include an explicit is_public predicate for settings. **Test both positive and negative access:** published public media/settings must return the expected safe projection, while private settings, future/draft owners, private files and internal columns remain inaccessible. Blanket permission errors do not prove a functioning public read path.

**R2 — Existence-check triggers are not yet FK-equivalent under concurrent owner deletion (B2/B4).** D §§2.2–2.4 describe BEFORE existence checks and AFTER DELETE cleanup, but only asset/version locks are specified. An owner can be deleted after existence validation; its cleanup can miss another transaction's uncommitted reference. Specify a common owner-lock/registry or equivalent serialization contract for media_references, content_revisions and scoped assignments, including direct owner media fields. **Test owner-delete versus reference/revision/assignment insertion in both interleavings**, with no surviving orphan or detached direct reference. Distinguish version-only pruning from whole-asset fencing so pruning an old version never purges/disables the referenced current asset.

**R3 — Auth Hook coverage and quota units remain underspecified (B5).** D §5.1 hardcodes a claim of **one** P0 unit per hook. Secure email-change flows can require two recipient deliveries. Define the Auth action/notification coverage matrix, template mapping and actual recipient-unit reservation; prove no enabled Auth path falls back to generic templates/unaccounted SMTP. Bind hook-event/recipient idempotency to reservations before sending. Extend secret-exclusion rules beyond rendered_html to rendered_text, subject, headers, errors, traces and webhook payloads. **Test two-recipient changes, signed-hook replay/retries, all enabled Auth mail types and mixed Auth/OTP/app/test/campaign concurrency**, including timeout and expiry behavior. Retain Brevo-only institution-owned delivery and the account-wide ceiling.

**R4 — New attendance proof mechanisms need a complete abuse/replay contract (B6).** D §2.5 has a six-digit code, expiry and a per-row attempt counter, but no defined issuance/resend limits, cumulative retry protection across replacement challenges, atomic single consumption, personal-pass revocation/validity contract or short ticket-code verification rules. General rate-limit prose is insufficient for a public endpoint consuming the critical email reserve. Specify keyed protection for low-entropy codes, purpose/session/registration binding, neutral responses, coordinated issue/verify/admit locking and P0 reservation for every verification delivery. Also correct the unconditional unique phone index: it applies to every session regardless of duplicate_policy; an RPC cannot make that existing index conditional. **Test concurrent OTP use, expired/replaced/revoked proofs, challenge-reset brute force, resend floods/quota use, forged assurance claims, QR revocation and both phone-policy modes.** Mandatory name/email and ordinary account-free submission remain unchanged.

**R5 — Recovery can still resurrect erased PII or lose its only alerting channel (B7/HP3/HP5).** M §6.2 introduces a separate encrypted erasure artifact, but its durable update/checkpoint and recovery-source contract are unspecified. Replaying the ledger from the same older dump cannot recover later erasures. Define independently durable current tombstones and refuse to reopen traffic when completeness cannot be established. Extend erasure to legacy raw/quarantined source copies and linked notifications/free text, not only the five currently enumerated ledger targets. D §6.2's watchdog runs inside the Supabase instance whose pause/loss it must detect; it does not fulfill M §9's independent dead-man monitoring claim. **Test recovery from an older dump after later erasures, including legacy contact PII, and alerting with both Supabase unavailable and the backup schedule stopped.** Treat 24-hour RPO/two-hour RTO as rehearsed targets, not guarantees from cron scheduling.

### Inventory clarification and next gate

The intended four legacy preservation tables are three raw snapshots plus id_mappings. D §6.1 additionally moves three original tables into legacy_archive, while §1.1 gives different quarantine names. Document these as transitional retained objects (or define an authorized, reconciled retirement step); do not delete preserved originals merely to force the four-table count. M §3.2 and D §2.3 also disagree on whether site_settings.key or id is the primary key, although both now provide a usable unique UUID. These are consolidation corrections, not reasons to redesign the 45-table model.

**No Phase 5.2 implementation milestone is authorized by this re-review.** Amend R1–R5 and their acceptance tests, then perform a focused gate recheck. The proposed local disposable backup/restore and legacy-preservation foundation remains an appropriate starting milestone after approval. Local architecture approval would still require executable FK/RLS/MFA/last-admin, ownership/deletion-race, quota/Auth/OTP and erasure-restore tests before any live activation. Owner directions remain closed; operational evidence, institutional/privacy permissions and provider/free-tier checks remain outstanding.

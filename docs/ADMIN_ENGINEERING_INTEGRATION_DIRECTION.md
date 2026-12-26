# Administration Engineering Integration Direction

**Date:** 2026-12-26. **PROPOSAL — for Gilbert's review.** It authorizes no screen, adapter, migration or provider work. It adds to the [Phase 5.3C screen plan](PHASE_5_3C_ADMIN_SCREEN_IMPLEMENTATION_PLAN.md), which remains the source for each screen's scope.

## Current position

[SOURCE-OBSERVED] The seven hubs are defined once, in `src/admin/auth/access.ts`, and the shell, drawer, search and harness all read that list. Overview uses the shared shell, boundaries, ledger, attention panel, badge and dialog; no duplicate implementation was found. `src/admin` has no network, credential, browser-storage or development-code dependency. `scripts/admin-001-check.mjs` now enforces this.

## Boundaries every screen keeps

| Layer | Owns | Must not |
|---|---|---|
| Screen (`src/admin/screens`) | Layout, wording, local draft state | Fetch data, read environment variables, decide authority |
| Adapter (injected) | Loading, abort, mapping to the five resource states | Substitute fixtures for an empty or failed result |
| Access snapshot (injected) | Which controls to present | Be treated as authorization |
| Database and trusted server routes | Permission, scope, MFA, audit | Be bypassed because a screen lacks a read contract |

The database decides the role from `current_active_role()`, never from client claims. A denied call must appear as restricted, not as empty.

## Work needed before live screens

1. **Nested routes.** Add one shared path-to-hub resolver. Exact matching is currently repeated in `AdminShell` and `AdminHarness`, and `/admin/events/:eventId` would resolve to Overview. Unknown paths need a not-found state.
2. **Provenance.** Add a required `synthetic` or `live` origin to `Resource`. Screens derive their labels from it, so fixtures cannot appear unlabelled and live data cannot be called synthetic. Move Overview's preview wording behind it.
3. **Restricted results.** `useCollection` turns every rejection into a generic error. Adapters need a way to report permission denied, MFA required and expired session.
4. **Access adapter (Phase 5.4).** Build the snapshot from the verified session and database role. Changing identity, role or assurance must clear data and abort requests, as `useCollection` already does by scope.
5. **Production mount.** Replace the "no admin in production" assertions deliberately when a production `/admin` route is approved: lazy-loaded, separate from the public bundle, with `src/dev` still excluded. The new build guard already covers `src/dev` only, so it can stay as it is.
6. **Forms.** Extract the submit, abort, duplicate-click and error-focus logic from `ReviewForm` into a shared hook before a second form copies it.
7. **Tables.** `DataTable` filters and pages in the browser, three rows at a time. Real collections need server-side paging and sorting.

Steps 1–3 and 6 are frontend-only and could go first. Steps 4 and 5 need Phase 5.4 authorization. Step 7 depends on approved read contracts.

## Carbon handover

Carbon owns the refinement sheet, ADMIN-011 and ADMIN-013 specimens; no specimen file was edited here. Implementation starts only after Gilbert approves the visuals. At handover, engineering checks for: no page overflow at the eight widths, every resource and access state shown, open dialogs captured, existing tokens only, and each control mapped to a permission in the SQL contract.

Carbon was updating Batch 01 during this session. The two overflows recorded by QA (ADMIN-011 at 1024px, ADMIN-013 at 320px) were present at first and gone after Carbon's change. [EXECUTED-CHECK] All three pages now have no document overflow at the eight widths. Only overflow was checked; full review waits until Carbon declares the batch ready.

Suggested order after approval: shared refinements, then ADMIN-011, then ADMIN-013. ADMIN-011 exercises MFA, scope assignment and last-administrator protection, which the later screens reuse.

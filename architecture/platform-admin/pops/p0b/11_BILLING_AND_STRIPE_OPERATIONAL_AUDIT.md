# POPS-P0B — Billing and Stripe operational audit

**Verdict:** **BILLING_AUTHORITY_VERDICT=COUNTS_ONLY_INCIDENTS_DIAGNOSTICS_IN_BILLING_DOMAIN**  
**Stripe operational audit:** **CODE_VERIFIED** — Owner count observations **OWNER_REPORTED / UNVERIFIED** in runtime.

## Scope

Stripe webhook failures, reconciliation discrepancies, KPI port vs live billing admin, incident representation in `buildDashboardIncidents()`.

## Verified (code)

- Billing-related incidents derived from **admin billing overview counts** (`getOverview()` path), not persisted Stripe event entities in POPS.
- `detectionTime` / age uses **evaluation/compose time** with `onsetAuthoritative: false` → “0 seconds ago” (see `08_TEMPORAL_INTEGRITY_AND_HISTORY_AUDIT.md`).
- Diagnostics for billing incidents **not** composed in POPS — canonical detail in Billing admin workstreams.

## Owner observations (not independently reproduced)

| Observation | P0B status |
|-------------|------------|
| Four failed Stripe webhooks | **UNVERIFIED** — semantic may be cumulative vs open |
| Seven open reconciliation discrepancies | **UNVERIFIED** |
| Critical reconciliation + empty diagnostics | **CONFIRMED_CAPABILITY_GAP** in POPS presentation |

## Authority

| Concern | Canonical owner |
|---------|-----------------|
| Webhook processing / retry | Billing / Stripe integration |
| Reconciliation rules | Billing SaaS / CBE |
| KPI port for Dashboard | Billing Dashboard KPI workstream |
| Incident card in POPS | Shared projection consumer |

## Cross-workstream

`06_MASTER_DASHBOARD_CROSS_AUTHORITY_AUDIT.md` — billing KPI input divergence (port blocked vs `BillingAdminService`).

## Prohibitions observed

No webhooks retried, no reconciliation mutations, no new billing logic in P0B.
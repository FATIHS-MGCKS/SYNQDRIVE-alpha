# P7-PR5 — Historical trend read APIs

| Field | Value |
|-------|-------|
| Inventory | P7-PR5 |
| Predecessor | P7-PR4 DAG closed on `main` @ `fbcd1a906` |
| Governance | **GOVERNANCE_REFRESH=V1.2** · **MCE_V1_3** preflight on certify HEAD · fragments-only attest/closeout |
| Feature PR | (pending) |

## Delivered (feature PR)

- Published contract `sections/historical-series.schema.json` + fixture `fixtures/historical-series.v1.json`.
- Read route `GET /api/v1/admin/dashboard/read-model/v2/historical/trend` (MasterBillingGuard / `RequireMasterBilling`).
- Trend policy (`master-dashboard-historical-trend.policy.ts`): 400-point cap; window clamped to 24-month operational retention.
- Query service + repository over `platform_dashboard_historical_aggregate`; fail-closed `CONTRACT_DISABLED` when `MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED` is off.
- Prisma migration `20261217150000_master_dashboard_historical_p7_pr5_trend_index` (composite trend-series index).
- Tests: `master-dashboard-historical.p7-pr5.spec.ts`, `master-dashboard-historical-trend.http-security.p7-pr5.spec.ts`; MD v2 contract validation for series fixture.

## Explicit non-goals

- P7-PR6 scheduler leadership certification (**P7-SCHED-01** / `GATE_PHASE_P7_EXIT`).
- Master Dashboard UI trend charts (P8-PR6).
- Production deploy or enabling historical contract flags in any environment.

Independent review: pending feature certification HEAD (inventory `independentReview: true`).
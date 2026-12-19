# P8-PR6 — Historical charts UI

| Field | Value |
|-------|-------|
| Inventory | P8-PR6 |
| Predecessors | P8-PR1, P7-PR5 on `main` |
| Regression | **P8-UX-01** |
| FEUX screen ID | `master.dashboard.v2.technical` (historical charts section) |
| Governance | **MCE V1.3** · MOI OPEN fragment-only · no `PROGRESS_LEDGER` on feature |
| Gate | Playwright desktop-1280 + vitest `master-dashboard-v2-historical.p8-pr6*` |

## Delivered (feature PR — target)

- **`frontend/src/master/dashboard-v2/historical/`** — Recharts line charts on Technical hub consuming `GET /api/v1/admin/dashboard/read-model/v2/historical/trend` (P7 historical-series v1.0.0).
- Org scope via first `GET /admin/organizations` row; fail-closed empty/contract-disabled/insufficient-data copy (no fabricated points).
- Nine-locale keys; `api.admin.dashboardReadModelV2HistoricalTrend`.

## Non-goals

- Responsive/a11y phase exit (**P8-PR7**), production deploy, enabling `MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED` in production.

## Verification

```bash
cd frontend && npx vitest run master-dashboard-v2-historical.p8-pr6
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr6-historical-charts.spec.ts --project=desktop-1280
```

## Status

- Feature [#2837](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2837) merged → `main` @ **`1d0933db3`** (certified HEAD **`0570df9e2`**, MD **75/75**).
- Independent review: [`P8_PR6_INDEPENDENT_REVIEW_2026-12-19.md`](P8_PR6_INDEPENDENT_REVIEW_2026-12-19.md) **PASS**.
- Attest [#2841](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2841) → `main` @ **`171187d28`** (certified HEAD **`373b96a0e`**, MD **40/40**).
- **DAG closed** (MAD-83/MAD-84): [`P8_PR6_MERGE_COMPLETION_2026-12-19.md`](P8_PR6_MERGE_COMPLETION_2026-12-19.md).
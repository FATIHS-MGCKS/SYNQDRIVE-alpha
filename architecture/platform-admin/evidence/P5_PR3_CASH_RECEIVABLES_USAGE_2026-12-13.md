# P5-PR3 — Cash + receivables + usage financial read DTO

| Field | Value |
|-------|-------|
| Phase | P5 |
| Inventory | P5-PR3 |
| Acceptance | P5-FIN-03, P5-FIN-04, P5-FIN-05, P5-KPI-08, P5-GATE-01 (regression) |
| Base | `main` @ `75ccb0336` (post P5-PR2 attest #2671) |
| PR | [#2672](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2672) |
| Verified PR HEAD | `c8eb4cdc6` |
| Merge on `main` | `7cb514596` |
| Production | **DENIED** |

## Deliverables

- Extend `billing_snapshot` financial payload to **v1.1.0** (usage estimate, collected cash, receivables, reconciliation drift count).
- Consumer `BillingDashboardKpiPort` amendment: `getReconciliationDriftCount(asOf)` (contract SHA `6a3d3e01…`).
- `financial.schema.json` + fixture; `master-dashboard-financial.p5-pr3.spec.ts`.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
# 25 suites / 73 tests
bash backend/scripts/ops/update-production-database-guard-bundle-manifest.sh  # when package.json scripts change
```

Producer remains **BLOCKED_EXTERNAL** until Billing workstream certifies the port.
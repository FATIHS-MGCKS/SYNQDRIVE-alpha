# P5-PR5 — Product attribution KPI + P5 phase exit

| Field | Value |
|-------|-------|
| Phase | P5 |
| Inventory | P5-PR5 |
| Acceptance | P5-KPI-07, P5-PRD-01 (regression), P5-GATE-01 |
| Phase exit | `GATE_PHASE_P5_EXIT` |
| Predecessor | P5-PR4 merged `main` @ `5b412592e` |
| PR | [#2682](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2682) (MAD-28) |
| Verified PR HEAD | `50fc1abd5` |
| Merge on `main` | `916734f91` (#2682 squash) |
| Production | **DENIED** |

## Deliverables

- `billing_snapshot` financial payload **v1.3.0**: `productAttribution` KPI (`rows` + `displayState`) from `getProductAttribution(window)`.
- Row mapping: trim `productCode`, ISO4217 display currency filter; empty invalid rows → `HIDDEN_UNSUPPORTED_CURRENCY`.
- P5-KPI-07 **does not gate** section availability (parallel to P5-KPI-06).
- `GATE_PHASE_P5_EXIT` in P2B.5 manifest + `test:master-dashboard-p5-phase-exit` + certification workflow job.
- PPC catalog remains **BLOCKED_EXTERNAL** at producer; consumer reads attribution only via Billing port.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
cd backend && npm run test:master-dashboard-p5-phase-exit
bash backend/scripts/ops/update-production-database-guard-bundle-manifest.sh
```

Independent review: [`P5_PR5_INDEPENDENT_REVIEW_2026-12-13.md`](P5_PR5_INDEPENDENT_REVIEW_2026-12-13.md) **PASS**; merged #2682 @ `916734f91`.
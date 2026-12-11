# P3-PR5 — performance budgets evidence

| Field | Value |
|-------|-------|
| DAG item | P3-PR5 |
| Predecessor | P3-PR4 merged @ `63cbdb3ae64afeef6609acb181557657996ee8dd` |
| Normative | [`MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md`](../plans/MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md) §9 |
| Acceptance | `P3-PERF-01`, `P3-PERF-02`, `P3-PERF-03` |

## Scope

- `backend/src/modules/platform-admin/master-dashboard-read-model/perf/**`
- Frozen regression baseline: `master-dashboard-p3-performance-baseline.v1.ts` (captured at P3-PR5 merge; 15% tolerance).
- P3 p95 targets vs P2B.3 deadline caps validated in `master-dashboard-performance-budgets.p3.spec.ts` (not constructor — P2B.3 harness uses shortened budgets).
- Tests wired in `npm run test:master-dashboard-v2-contract`:
  - `master-dashboard-performance-budgets.p3.spec.ts` — registry + regression math + P2B.3 alignment
  - `master-dashboard-operational-compose.perf.p3.integration.spec.ts` — P3-PERF-01 (50× sequential compose)
  - `master-dashboard-section-readers.perf.p3.spec.ts` — P3-PERF-02 connectivity reader; P3-PERF-03 billing dependency path until dedicated billing section reader lands

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
```

Independent review: [`P3_PR5_INDEPENDENT_REVIEW_2026-12-11.md`](P3_PR5_INDEPENDENT_REVIEW_2026-12-11.md)
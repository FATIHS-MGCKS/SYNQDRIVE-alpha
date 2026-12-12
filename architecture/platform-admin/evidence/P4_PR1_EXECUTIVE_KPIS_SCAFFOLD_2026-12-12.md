# P4-PR1 — executive overview KPIs (P4-KPI-01 / P4-KPI-02)

| Field | Value |
|-------|-------|
| Phase | P4 |
| Inventory | P4-PR1 |
| Acceptance | P4-KPI-01, P4-KPI-02 |
| Predecessor | P3-PR7 merged `main` @ `91cc286e6` |
| Production | **DENIED** |

## Deliverables

- `master-dashboard-read-model/executive/` — executive section types + `MasterDashboardExecutiveKpiReader`
- Composer wires `executive` section with optional Redis cache (same pattern as `technical`)
- `master-dashboard-executive-kpi.p4.spec.ts` — unit coverage for KPI contracts

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
```

## Non-effects

- Legacy `GET /admin/dashboard/operational` business context unchanged
- P4-KPI-03..06 deferred to P4-PR2/P4-PR4 per KPI dictionary
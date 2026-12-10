# P3-PR1 — read-model scaffold + contracts v1 + arch-boundary tests

| Field | Value |
|-------|-------|
| Phase | P3 |
| Inventory | P3-PR1 |
| Acceptance | P3-ARC-01, P3-ARC-02, P3-CON-01 |
| Production | **DENIED** |

## Deliverables

- `backend/src/modules/platform-admin/master-dashboard-read-model/` — Nest module + `MasterDashboardReadModelComposer` (scaffold envelope only)
- `architecture/platform-admin/contracts/master-dashboard-v2/sections/envelope.schema.json` v1.0.0 + fixture
- `master-dashboard-v2-contract.spec.ts`, `testing/master-dashboard-arch-boundary.spec.ts`
- `npm run test:master-dashboard-v2-contract`; backend certification pattern includes new suites

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
bash architecture/scripts/validate-module-registry.sh
bash architecture/platform-admin/scripts/validate-graph.sh
```

## Non-effects

- `PlatformDashboardService.getOperationalDashboard` unchanged (legacy until P3-PR7)
- PAD-CON-001 ops→projection import remains; arch spec documents debt until P3-PR3
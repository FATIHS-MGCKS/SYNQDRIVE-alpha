# P6-PR1 — Action Center aggregation contract

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR1 |
| Acceptance | P6-ACT-01 |
| Predecessor | P5 closed; `main` @ `e2e317870` (P5-PR5 attest #2687) |
| PR | [#2690](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2690) (MAD-30) |
| Verified PR HEAD | `33191f4cb` |
| Merge on `main` | `b7ac15c55` (#2690 squash) |
| Production | **DENIED** |

## Deliverables

- JSON Schema `sections/action-center.schema.json` + fixture `fixtures/action-center.section.v1.json`.
- Envelope slot `action_center` on Master Dashboard V2 read-model composer (7th section reader).
- `MasterDashboardActionCenterSectionReader`: incidents via shared `buildDashboardIncidents` (`synq/platform-operational-status/platform-operational-dashboard-projection`), org attention via `loadMasterDashboardOrgsNeedingAttention`, resilience via read-model-local prom/json util (no `PlatformDashboardService` import).
- Billing commercial incidents **deferred** (`billing: null`) until producer wiring / P6-PR2 separation — technical + organization channels in P6-PR1.
- Redis cache key `action_center` with 30s maxStale (incident-aligned).
- Tests: `master-dashboard-action-center.p6-pr1.spec.ts`, `master-dashboard-action-center-aggregation.util.spec.ts` (**P6-ACT-01**).

## Architecture boundaries

- Read-model tree: no `BillingAdminService`, no `platform-operational-status.projection` shim, no `platform-dashboard.service` (P3-ARC-01/02 preserved).
- Allowed shared projection: `platform-operational-dashboard-projection.ts`.

## Verification

```bash
cd backend && npm test -- --testPathPatterns='master-dashboard-action-center|action-center-aggregation'
cd backend && npm run test:master-dashboard-v2-contract
bash architecture/scripts/validate-module-registry.sh
```

Independent review: [`P6_PR1_INDEPENDENT_REVIEW_2026-12-14.md`](P6_PR1_INDEPENDENT_REVIEW_2026-12-14.md)
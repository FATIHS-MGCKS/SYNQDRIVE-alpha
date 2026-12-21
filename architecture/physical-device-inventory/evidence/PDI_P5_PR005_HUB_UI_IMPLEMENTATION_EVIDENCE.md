# PDI-P5 — PDI-PR-005-HUB-UI implementation evidence

**Task:** PDI-T-501 · **Owner decision:** OD-001  
**Base:** `d2b464f6c99438a03cd34f06fa841b2db772acf4` (post #2866)

## Delivered

| Area | Change |
|------|--------|
| Unified hub | Removed `MasterPageTabs` stock/monitoring split; single inventory surface per OD-001 |
| KPI row | `summary.byStatus` + `identitySummary` (fallback: live snapshot summary) |
| Filters | Search, status, model, warehouse, owner org, DIMO drift alignment (page-local when snapshot-backed) |
| Pagination | Server `limit`/`offset` (50/page) with range label and prev/next |
| P3 parity | Vehicle/org projections in table; masked serial; dedicated list load error i18n |
| Identity | Drift column merged from `identity-monitoring/live-snapshot` map by `physicalDeviceId` |
| Navigation | Vehicle/org drilldown via `applyMasterDrilldownUrl` from `App.tsx` |
| States | `MasterLoadingState`, `MasterErrorState`, empty |

## Known limitations (documented)

- Platform-owned (`ownerOrganizationId: null`) and drift alignment filters apply to the **current server page** until list API supports those query dimensions.
- Detail entry remains `PhysicalDeviceDetailDialog` (drawer: PDI-T-601 / PDI-PR-006).

## Validation (PR HEAD)

```bash
cd frontend && npm test -- physical-device-inventory.hub.test.tsx
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
```
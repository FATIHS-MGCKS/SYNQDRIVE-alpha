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
| Identity | Drift column plus **DIMO token**, **expected/observed masked serial**, and **IMEI** columns (snapshot merge for installed R1 rows; warehouse rows show —) |
| Navigation | Vehicle/org drilldown via `applyMasterDrilldownUrl` from `App.tsx`; organizations path passes `orgId` into `handleMasterNavigate` so detail opens |
| States | `MasterLoadingState`, `MasterErrorState`, empty |

## Known limitations (documented)

- Platform-owned (`ownerOrganizationId: null`) and drift alignment filters apply to the **current server page** until list API supports those query dimensions.
- Detail entry was `PhysicalDeviceDetailDialog` at P5 ship; superseded by `PhysicalDeviceDetailDrawer` in PDI-PR-006 (PDI-T-601).
- Monitoring-only columns not on primary table (e.g. mirror sync timestamp, technical detail codes) remain on `PhysicalDeviceIdentityMonitoringPanel` for reuse/reference — not mounted on hub; row detail dialog does not duplicate full monitoring grid (acceptable per OD-001 integrated-column approach).

## Validation (PR HEAD)

```bash
cd frontend && npm test -- physical-device-inventory.hub.test.tsx
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
```
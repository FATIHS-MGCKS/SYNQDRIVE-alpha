# PDI-P6 — PDI-PR-006-DRAWER-TYPEAHEAD implementation evidence

**Tasks:** PDI-T-601, PDI-T-602 · **Contract:** [`PDI_P1_DEVICE_DETAIL_DRAWER_CONTRACT.md`](PDI_P1_DEVICE_DETAIL_DRAWER_CONTRACT.md)  
**Base:** `66134108d` (post #2872 PDI-P5 hub)

## Delivered

| Area | Change |
|------|--------|
| Detail drawer | Replaced `PhysicalDeviceDetailDialog` with `PhysicalDeviceDetailDrawer` (`DetailDrawer`, ~560px, section `h3` + `aria-labelledby`) |
| Deep link | `syncPdiDeviceIdInUrl` preserves hub query params; row open + close updates `?pdiDeviceId=` |
| Focus | `returnFocusRef` from hub row click; ESC/close via shared `DetailDrawer` focus trap |
| Typeahead | `PdiVehicleInstallTypeahead` → `GET …/vehicle-install-search` (debounced, bounded); install + verify flows |
| Security | Removed `api.vehicles.listAll({ limit: 300 })` from PDI master UI |
| Audit i18n | `master.physicalDeviceInventory.audit.*` + `assignment.*` in all 9 locales |
| API client | `api.admin.physicalDeviceInventory.vehicleInstallSearch` + FE DTO types |

## Independent review remediation (post-388b19c)

| Finding | Fix |
|---------|-----|
| F-02 deep link stripped | `appendPhysicalDeviceInventoryParamsFromSearch` / `stripPhysicalDeviceInventoryParams` in `pdi-inventory-url.ts`; `buildMasterNavSearch` preserves `pdiDeviceId` (migrates legacy `physicalDeviceId`) when `view=device-inventory`; hub `syncDrawerFromUrl` + `popstate` |
| F-03 Turkish runtime | `tr.ts` imports/spreads `masterPhysicalDeviceInventoryTr` |
| F-04 drawer contract | Identity alignment + hardware sections; org/vehicle entity chips with drilldown; sortable assignment/audit history tables (`aria-sort`); sticky footer primary verify/install actions (forms in body) |
| F-06 screen matrix | `MASTER_SCREEN_MATRIX.md` device-inventory row — P6 drawer + canonical deep link |

**Regression tests:** `pdi-inventory-url.test.ts` — `buildMasterNavSearch` preserves/migrates device id params.

## P7 intentional deferrals (documented)

- Hub KPI card click → filtered list states (contract §KPI drill-down).
- Full vehicle-data-contract (VDC) read section when backend panel expands beyond current snapshot fields.
- Rich production-write disabled tooltips beyond current capability flags (IAM/production-write gates).
- Playwright/axe drawer journey; per-row keyboard focus return on hub table (Vitest contract coverage only).

## Validation (PR HEAD)

```bash
cd frontend && npm test -- physical-device-inventory
cd frontend && npm run i18n:check:ci
GITHUB_EVENT_NAME=pull_request GITHUB_BASE_SHA=66134108d… GITHUB_SHA=<40-char-head> node architecture/scripts/moi/moi-governance-ci-bundle.mjs
bash architecture/scripts/validate-module-registry.sh
```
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

## Validation (PR HEAD)

```bash
cd frontend && npm test -- physical-device-inventory
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
```
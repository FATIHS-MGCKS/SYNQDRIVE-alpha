# PDI-P0 — Tab feature-parity matrix

**Tabs:** `stock` · `monitoring` ([`PhysicalDeviceInventoryHub.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceInventoryHub.tsx))

Legend: **Y** present · **N** absent · **P** partial

| Capability | Stock tab | Monitoring tab | Notes |
|------------|-----------|----------------|-------|
| Page header (title/description/icon) | Y (shared) | Y (shared) | Same `MasterPageHeader`; actions only on stock |
| Primary metrics | P | Y | Stock: only `total` + `AVAILABLE` ([`MetricCard`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceInventoryHub.tsx) L194–202); API returns full `byStatus`/`byModel`/`byWarehouseLocation` |
| Search (inventory number/serial/location) | Y | N | Backend `listDevices.search` |
| Status filter | Y | N | |
| Model filter | Y | N | |
| Warehouse location filter | Y | N | |
| Owner org filter | N | N | API supports `ownerOrganizationId`; UI missing |
| Pagination UI | N | N | API `limit`/`offset` (default 50, max 200); UI loads single page |
| Data table | Y | Y | Different row types |
| Row → device detail | Y | N | Monitoring rows have `physicalDeviceId` but no click handler |
| Manual intake dialog | Y | N | |
| Refresh control | Y | Y | |
| Identity drift evaluation | N | Y | `identity-monitoring/live-snapshot` |
| Vehicle label + plate columns | N | Y | Monitoring enriches via `vehicle.findMany` in service |
| DIMO token column | N | Y | |
| Expected/observed serial (masked) | P | Y | Stock table shows masked serial/IMEI; monitoring compares DIMO mirror |
| Deep link open detail | Y | N | `pdiDeviceId` / `physicalDeviceId` query on hub mount |
| Device detail dialog | Y (modal) | N | Opens from stock only |
| Lifecycle actions in detail | Y | N | Verify/install/uninstall/return/defective/lost/retire |
| PDI intelligence panel | Y (in detail) | N | Provider bindings, VSI/APDS cross-nav |
| Assignment/audit history | Y (detail, raw IDs) | N | |
| Loading state | Y (spinner) | Y (`MasterLoadingState`) | Stock not using `MasterLoadingState` pattern |
| Error state | P | Y (`MasterErrorState`) | Stock reuses `intakeError` toast for list failures |
| Empty state | Y | Y | |
| i18n | Y | Y | Dedicated `master.physicalDeviceInventory.*` per locale file |
| MFA step-up (writes) | Y (backend) | N/A | Reads only on monitoring |

## Duplication / fragmentation assessment

- **Overlapping facts:** installed R1 count appears in monitoring metrics (`inventoryInstalledCount`) and implicitly via stock filters/status, but stock tab does not surface drift/status per device without opening detail.
- **Non-overlapping roles:** stock = warehouse operations; monitoring = DIMO reconciliation dashboard. Owner F01–F03 reflects IA friction (two tabs under one nav item) rather than identical duplicate tables.
- **Unified page direction (P1 option):** single inventory with optional “Identity alignment” section or sub-filter for R1 drift, preserving both API surfaces until backend aggregation is designed — see [PDI_P0_TARGET_STATE_OPTIONS.md](PDI_P0_TARGET_STATE_OPTIONS.md).
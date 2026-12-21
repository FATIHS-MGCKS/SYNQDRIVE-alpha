# PDI — Current state (repository baseline)

**Baseline SHA:** `da21eeaf20bc30da928f9b2bd1d8c6ce9c688984` (+ PDI-PR-003B branch) · **Epistemic:** repository-inspected `CONFIRMED` · Production runtime `UNKNOWN`

## Product surface

- **Route:** Master Admin URL `?view=device-inventory` ([`master-nav.config.ts`](../../frontend/src/master/navigation/master-nav.config.ts))
- **Shell:** [`PhysicalDeviceInventoryHub.tsx`](../../frontend/src/master/physical-device-inventory/PhysicalDeviceInventoryHub.tsx) inside `PageContainer variant="wide"`
- **Tabs:** `stock` (warehouse list + intake + detail dialog) · `monitoring` (R1 DIMO identity drift live snapshot)

## Backend module

- **Nest module:** [`physical-device-inventory.module.ts`](../../backend/src/modules/physical-device-inventory/physical-device-inventory.module.ts)
- **Inventory API:** `@Controller('admin/physical-device-inventory')` — summary (incl. optional `identitySummary` headline metrics), list (`total`/`limit`/`offset`/`hasMore`, stable `sortBy`/`sortOrder`, vehicle/org projections), detail (history projections), **`vehicle-install-search`** (VO operational delegate, PDI-T-404), manual intake, verify, install/uninstall/return/defective/lost/retire (install path **mutation revalidation** PDI-T-403), identity-monitoring live-snapshot (**default-deny:** no `licensePlate` on read JSON after PDI-T-401 serializer)
- **Intelligence read API:** `@Controller('admin/master-intelligence/pdi')` — device intelligence + connection episodes (read-only; `MasterAdminMfaGuard` + class `MASTER_AUDIT_EXPORT` step-up per PDI-T-402)

## Persistence

- **Models:** `PhysicalDevice`, `PhysicalDeviceAssignment`, `PhysicalDeviceInventoryAuditEvent` ([`schema.prisma`](../../backend/prisma/schema.prisma) ~L18175+)
- **Statuses:** `AVAILABLE` … `RETIRED`; identity `VERIFIED` | `NEEDS_CLARIFICATION`
- **Assignments:** append-only history; active install = open assignment with `vehicleId` and `effectiveTo: null`

## Feature flags (writes)

Default-off unless env enabled ([`physical-device-inventory.config.ts`](../../backend/src/modules/physical-device-inventory/physical-device-inventory.config.ts)):

- `PHYSICAL_DEVICE_INVENTORY_P1B1_WRITES_ENABLED` — verify + install
- `PHYSICAL_DEVICE_INVENTORY_P1B2_WRITES_ENABLED` — uninstall / lifecycle
- `PHYSICAL_DEVICE_INVENTORY_P1B2_PILOT_SAFE_UNINSTALL` — INSTALLED → `PENDING_RETURN` only

## Cross-links

- VSI / APDS / Connected Vehicle intelligence sections navigate to PDI via `pdiDeviceId` / `physicalDeviceId` query params
- Identity monitoring compares inventory serials to DIMO vehicle mirror (`pdi-identity-drift-shadow.*`)

## Historical documentation

Implementation chronology was recorded in [`vehicle-onboarding/research/CHANGE_LEDGER.md`](../vehicle-onboarding/research/CHANGE_LEDGER.md) (P1A–P1B.7). **Vehicle Onboarding does not own** PDI authority; entries are cross-workstream evidence only.

## P0 verdict pointer

See [evidence/PDI_P0_FINDINGS_REGISTER.md](evidence/PDI_P0_FINDINGS_REGISTER.md) and [evidence/PDI_P0_COMPLETION_EVIDENCE.md](evidence/PDI_P0_COMPLETION_EVIDENCE.md).
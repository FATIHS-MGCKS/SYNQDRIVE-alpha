# PDI-P0 — Provider & identity boundaries

## Canonical entities (as implemented)

| Entity | Authority | PDI usage |
|--------|-----------|-----------|
| `PhysicalDevice` row | **PDI** | Warehouse hardware record |
| `PhysicalDeviceAssignment` | **PDI** | Hardware installed on `Vehicle` |
| `Vehicle` | **Vehicle Onboarding / registry** | Referenced by `vehicleId` only |
| `Organization` | IAM / org registry | `ownerOrganizationId` on device |
| `VehicleDataSourceLink` / provider bindings | Provider modules + VSI reads | Shown in intelligence panel |
| `DimoVehicle` mirror | **DIMO Integration** | Serial observation for R1 monitoring & verify |
| `PhysicalDeviceState` enum | **VDC** connectivity domain | **Not** stored on `PhysicalDevice` row |

## Provider exclusivity

PDI does **not** enforce provider exclusivity on vehicles; install checks are inventory-side (verified identity, available status, single active install). Multi-provider architecture decisions remain in VO/HM/DIMO authorities — PDI must not reinterpret.

## Identity verification flow (RUPTELA_R1)

1. Device intake with `NEEDS_CLARIFICATION` or pending verification
2. Master selects reconciliation vehicle (DIMO serial path)
3. `verifyIdentity` writes evidence JSON + audit — **flag** `PHYSICAL_DEVICE_INVENTORY_P1B1_WRITES_ENABLED`

## Monitoring vs inventory semantic

Monitoring evaluates **active installs** of model `RUPTELA_R1` against DIMO mirror serials — operational **reconciliation**, not a second inventory table.

## PDI vs VDC (explicit)

| | PDI | VDC |
|---|-----|-----|
| Registry module | Physical Device Inventory | Vehicle & Device Connectivity |
| Runtime symbol | `PhysicalDevice` (Prisma) | `PhysicalDeviceState` (connectivity domain) |
| Question answered | “Which hardware unit is in stock / on vehicle?” | “Is OBD/hardware plugged in right now (telemetry evidence)?” |

**Owner acceptance of unified UX or merged semantics:** **PENDING** (documented only).

## Dependencies & conflicts

| Dependency | Direction | Conflict risk |
|------------|-----------|---------------|
| DIMO vehicle sync | DIMO → PDI observation | Stale mirror → `evidenceStale` rows |
| VO vehicle labels | VO → PDI display (missing today) | UX gap F05 |
| VDC episodes | VDC → intelligence read | Read-only; **do not conflate** with inventory row |
| HM / Smartcar | Future bindings in intelligence | Must stay read-only in PDI |

No authority contradiction requiring fail-closed halt — boundary documentation bootstrap resolves prior **registry gap** (PDI-P0-F-012).
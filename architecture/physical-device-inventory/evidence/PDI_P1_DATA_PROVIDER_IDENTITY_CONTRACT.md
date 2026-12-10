# PDI-P1 — Data and provider identity contract

**Decision:** PDI-DEC-VDC-BOUNDARY-001 · **Extends:** [PDI_P0_PROVIDER_IDENTITY_BOUNDARIES.md](PDI_P0_PROVIDER_IDENTITY_BOUNDARIES.md)

## Canonical semantics

| Concept | Authority | Persistence / contract |
|---------|-----------|-------------------------|
| Physical hardware identity | **PDI** | `PhysicalDevice.id`, `serialNumber`, `imei`, `internalInventoryNumber` |
| Hardware serial identifiers | **PDI** | Normalized R1 rules in `pdi-identity-drift-shadow.serial` |
| Inventory lifecycle | **PDI** | `inventoryStatus`, warehouse location, owner org on hardware |
| Hardware ownership | **PDI** | `ownerOrganizationId` on device |
| Vehicle assignment | **PDI** | `PhysicalDeviceAssignment` active INSTALL |
| Canonical vehicle identity | **Vehicle Onboarding** | `Vehicle.id` — PDI references only |
| Provider connection identity | **DIMO / HM / Smartcar** | Provider modules — PDI reads bindings |
| Identity-monitoring observations | **PDI read** | DIMO mirror serial + `mirror_synced_at` — **observation**, not inventory write |
| DIMO mirror data | **DIMO Integration** | Read via SQL/mirror loaders in monitoring service |
| Connectivity runtime state | **VDC** | `PhysicalDeviceState`, episodes — not inventory status |

## Provider relationships (PDI view)

| Provider | PDI may read | PDI must not |
|----------|--------------|--------------|
| **DIMO** | Mirror serial, token id, sync timestamps for drift | Mutate OAuth, vehicle link writes, mirror tables |
| **High Mobility** | Provider binding presence for intelligence panel | HM clearance workflows, webhook inbox, credentials |
| **Smartcar** | Binding metadata when exposed via intelligence read | Smartcar connection lifecycle |
| **Future approved** | Via versioned provider read port | Invent parallel connection stores |

## Hard rules

1. **No auto warehouse record** when an OEM/cloud vehicle is connected — cloud vehicle ≠ `PhysicalDevice` row.
2. **No provider credential mutation** from PDI controllers or UI actions.
3. **No HM workstream extension** — PDI consumes HM link read APIs only; do not reinterpret HM P2 admission scope.
4. **Provider exclusivity** per vehicle remains owned by VO / provider modules — PDI displays read-only binding state.
5. **Assignment mismatch drift** compares PDI installed serial to DIMO observation — does not redefine VDC plug state.

## Assignment history semantics

- History rows are **PDI audit truth** for install/uninstall events.
- Vehicle/org labels on history are projections; canonical IDs remain authoritative for joins.
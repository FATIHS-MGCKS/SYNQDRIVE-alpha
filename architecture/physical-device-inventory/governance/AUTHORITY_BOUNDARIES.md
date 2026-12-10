# PDI — Authority boundaries

**Status:** `APPROVED` (PDI-P1 Owner) — normative target boundary for PDI V2; registry remains `AUDIT_IN_PROGRESS` until MAS production gates satisfied (OD-PDI-005).

## Physical Device Inventory (this module)

**Owns**

- `PhysicalDevice` warehouse record lifecycle (status, location, owner org on hardware)
- Hardware identifier normalization/masking for Master Admin display
- `PhysicalDeviceAssignment` install/uninstall history (hardware ↔ vehicle linkage)
- `PhysicalDeviceInventoryAuditEvent` for intake, verify, lifecycle actions
- Master Admin inventory UI, manual intake, lifecycle operator flows (flag-gated writes)
- PDI Master Intelligence **read** aggregation (episodes, provider bindings presentation)
- R1 identity monitoring snapshot (inventory serial vs DIMO mirror observation)

**Does NOT own**

- Canonical `Vehicle` registry semantics → **Vehicle Onboarding / Vehicle Registry**
- Provider connection/clearance/OAuth → **DIMO Integration**, **High Mobility**, Smartcar modules
- Runtime `physicalDeviceState` (plugged/unplugged inference from telemetry) → **Vehicle & Device Connectivity**
- Trip boundaries, signal catalogs, APDS epochs → **Trip Detection**, **VSI**, **APDS** (PDI consumes read links only)
- Org user IAM / MFA policy → **Users & Invites** / platform IAM (PDI consumes guards only)
- Billing quantity / subscription seats → **Billing**

## Vehicle Onboarding

**Relationship:** VO change ledger documents PDI delivery history; VO **does not** substitute for PDI authority. PDI may reference `Vehicle.id` on assignment but must not rewrite VO registration identity.

## Vehicle & Device Connectivity

**Owner acceptance:** **APPROVED** (2026-12-10) — PDI-DEC-VDC-BOUNDARY-001 in [decisions/DECISION_REGISTER.md](../decisions/DECISION_REGISTER.md). Does **not** authorize implementation or production activation.

**Cross-reference (VDC authority):** [`architecture/vehicle-device-connectivity/lifecycle/CURRENT_SEMANTIC_MAP.md`](../../vehicle-device-connectivity/lifecycle/CURRENT_SEMANTIC_MAP.md) (`PhysicalDeviceState`) · [`architecture/vehicle-device-connectivity/lifecycle/EVIDENCE_HIERARCHY.md`](../../vehicle-device-connectivity/lifecycle/EVIDENCE_HIERARCHY.md)

**Semantic distinction (mandatory):**

| Concept | PDI (`PhysicalDevice`) | VDC (`PhysicalDeviceState`) |
|---------|------------------------|-----------------------------|
| Module / registry | **Physical Device Inventory** (`physical_devices` tables) | **Vehicle & Device Connectivity** (`AUDIT_IN_PROGRESS`) |
| Purpose | Warehouse asset + install assignment | Telemetry-derived plug/OBD presence |
| Persistence | `PhysicalDevice`, `PhysicalDeviceAssignment` | Connectivity projection / episodes (not inventory tables) |
| Code anchors | `backend/src/modules/physical-device-inventory/*` | `backend/src/modules/vehicles/connectivity/domain/physical-device-evidence.ts` |
| Master UI | Device Inventory hub (`view=device-inventory`) | Connected vehicles / connectivity runtime |

## DIMO

PDI identity verify and monitoring **read** DIMO mirror serial fields; PDI writes must not mutate DIMO link tables (enforced by module firewall tests).

## Unresolved conflicts

| ID | Topic | Status |
|----|-------|--------|
| PDI-GAP-001 | Field-level IAM mapping for `licensePlate` on PDI surfaces | **OPEN** — OD-PDI-002 approved permission-based display; see [PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) PDI-SEC-GAP-001 |
| PDI-GAP-002 | Single-page vs tabbed IA | **CLOSED** — OD-PDI-001 unified hub |
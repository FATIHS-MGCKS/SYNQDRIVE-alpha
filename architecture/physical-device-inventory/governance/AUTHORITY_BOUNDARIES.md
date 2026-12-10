# PDI — Authority boundaries

**Status:** `PROPOSED` (PDI-P0) — normative when PDI authority reaches `AUTHORITY_ACTIVE` with Owner acceptance of boundary split.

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

**Semantic distinction (mandatory):**

| Concept | PDI (`PhysicalDevice`) | VDC (`PhysicalDeviceState`) |
|---------|------------------------|-----------------------------|
| Purpose | Warehouse asset + install assignment | Telemetry-derived plug/OBD presence |
| Persistence | Dedicated tables | Connectivity projection / episodes |
| Master UI | Device Inventory hub | Connected vehicles / connectivity runtime |

## DIMO

PDI identity verify and monitoring **read** DIMO mirror serial fields; PDI writes must not mutate DIMO link tables (enforced by module firewall tests).

## Unresolved conflicts

| ID | Topic | Status |
|----|-------|--------|
| PDI-GAP-001 | Whether `licensePlate` should appear on standard inventory detail for all Master roles | Owner decision — see [evidence/PDI_P0_OPEN_OWNER_DECISIONS.md](../evidence/PDI_P0_OPEN_OWNER_DECISIONS.md) |
| PDI-GAP-002 | Single-page vs tabbed IA for stock vs identity monitoring | Owner decision (PDI-V2 IA) |
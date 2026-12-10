# PDI-P0 — Preliminary target-state options (not admitted)

**Status:** Options only — **no** implementation plan admission in P0.

## Option A — Unified Inventory Hub (recommended default for P1 discussion)

- Single `device-inventory` view with **primary stock table** + collapsible **Identity alignment (R1)** panel fed by existing snapshot API
- Monitoring metrics become header KPI row (match/drift/unconfirmed)
- Row click everywhere opens **`DetailDrawer`** with vehicle/org entity chips and cross-nav
- **Preserves:** all APIs and lifecycle actions; reduces tab cognitive split (addresses F01–F03)

## Option B — Split routes

- `device-inventory` (stock only) + `device-identity-monitoring` nav entry under Fleet
- **Preserves:** clearest separation of warehouse vs DIMO reconciliation
- **Cost:** More nav items; still need shared detail surface

## Option C — Minimal patch (not V2)

- Keep tabs; add vehicle/org projection + monitoring row→detail link + drawer swap
- **Lowest scope** but retains IA issues

## Backend read-model (common to A/B)

- Extend list/detail DTO with `currentVehicleLabel`, `currentVehiclePlate?` (Owner-gated), `ownerOrganizationName`, `assignedOrganizationName?`
- Implement via join to `Vehicle` / `Organization` in inventory service — **no** duplicate stores
- Reuse monitoring enrichment query patterns from [`pdi-identity-monitoring.service.ts`](../../../backend/src/modules/physical-device-inventory/pdi-identity-monitoring.service.ts)

## Non-goals for V2 (unless Owner expands)

- Merging PDI with VDC connectivity runtime UI
- HM/Smartcar provisioning inside inventory intake
- Auto-write to DIMO tables from inventory actions
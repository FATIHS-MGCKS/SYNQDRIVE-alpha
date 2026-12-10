# PDI-P0 — Security, privacy & field classification

**Frameworks:** Engineering targets per [`ENGINEERING_COMPLIANCE_STANDARD.md`](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — **not** certification or legal sign-off.

## Access control (verified repository)

| Surface | Role | Server guard | MFA step-up |
|---------|------|--------------|-------------|
| `admin/physical-device-inventory/*` | `MASTER_ADMIN` | `RolesGuard`, `MasterAdminMfaGuard` | Class default `MASTER_PLATFORM_SETTINGS`; writes/intake `MASTER_INTEGRATIONS` ([`physical-device-inventory.controller.security.spec.ts`](../../../backend/src/modules/physical-device-inventory/physical-device-inventory.controller.security.spec.ts)) |
| `admin/master-intelligence/pdi/*` | `MASTER_ADMIN` | `RolesGuard` only | **None** on controller ([`pdi-master-intelligence-read.controller.ts`](../../../backend/src/modules/physical-device-inventory/pdi-master-intelligence-read.controller.ts)) |

Cross-tenant: APIs are Master Admin scoped (platform operator); **not** org-tenant RLS on list endpoints — intentional for inventory ops; vehicle install still references `vehicleId` without org filter on list (Master-wide).

## Field-level matrix (Master Admin display)

| Field | Sensitivity | Legitimate purpose | Masking | Authorized role | Audit |
|-------|-------------|-------------------|---------|-----------------|-------|
| `internalInventoryNumber` | Internal | Warehouse tracking | No | MASTER_ADMIN | Intake audit events |
| `serialNumber` (raw) | **High** (hardware identifier) | Identity verify | **Masked** in API (`maskDeviceSerial`) | MASTER_ADMIN | Verify/install audits |
| `imei` (raw) | **High** | Asset tracking | **Masked** (`maskDeviceImei`) | MASTER_ADMIN | Intake |
| `warehouseLocation` | Internal | Logistics | No | MASTER_ADMIN | Lifecycle events |
| `ownerOrganizationId` | Internal | Custody | UI resolves name on stock table only | MASTER_ADMIN | Assignments |
| `vehicleId` (UUID) | Internal + indirect personal data | Install linkage | **Not masked** — Owner F05 | MASTER_ADMIN | Assignment history |
| `licensePlate` (monitoring) | **Personal data (vehicle)** | Drift triage | Shown in monitoring tab only | MASTER_ADMIN | Read-only snapshot |
| `dimoTokenId` | Provider identifier | DIMO reconciliation | Shown | MASTER_ADMIN | — |
| Provider binding tokens in intelligence panel | Provider/internal | Cross-nav | Partial mask in mapper | MASTER_ADMIN | Read-only |

## GDPR / data minimization notes

- **F07 (Owner):** Displaying org names and vehicle labels in Master Admin is platform-operator processing; requires documented purpose limitation and role assignment — **policy decision** for which fields appear outside monitoring tab ([PDI_P0_OPEN_OWNER_DECISIONS.md](PDI_P0_OPEN_OWNER_DECISIONS.md)).
- Assignment history exposes `organizationId`/`vehicleId` UUIDs without names — minimizes plate exposure but harms usability (PDI-F05/F06).
- Detail dialog loads `api.vehicles.listAll({ limit: 300 })` for pickers — broad vehicle enumeration for Master Admin (**confirm** acceptable under least-privilege review).

## IDOR / leakage hypotheses (UNVERIFIED without integration attack tests)

| Risk | Classification | Notes |
|------|----------------|-------|
| Guess `deviceId` UUID as non-Master user | **Mitigated (expected)** | Routes behind Master app + `MASTER_ADMIN` — verify with HTTP security suite (gap) |
| Intelligence read without MFA | **Policy gap (PARTIAL)** | Read endpoints lack step-up; compare to inventory writes |

## Error disclosure

Inventory uses typed errors (`physical-device-inventory.errors.ts`); frontend generic toasts — **low** disclosure risk observed in UI code.
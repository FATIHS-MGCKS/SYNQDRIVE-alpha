# PDI-P1 — Security, privacy, and authorization contract

**Transforms:** [PDI_P0_SECURITY_PRIVACY_MATRIX.md](PDI_P0_SECURITY_PRIVACY_MATRIX.md)  
**Decisions:** OD-PDI-002, OD-PDI-003, OD-PDI-004  
**Compliance:** Engineering targets per [ENGINEERING_COMPLIANCE_STANDARD.md](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — not legal certification.

## Platform roles

| Role | PDI access |
|------|------------|
| `MASTER_ADMIN` | Inventory list/detail, monitoring read, intelligence read, flag-gated mutations |
| Non-Master | **Denied** — Master app shell + `RolesGuard` |

Tenant boundaries: Master Admin is platform-operator scope; inventory list is Master-wide by design. Install mutations must validate vehicle existence and business rules — IDOR tests required for `deviceId` / `vehicleId` pairing.

## Operation-level authorization matrix

| Operation | HTTP | Permission basis | MFA step-up | Audit |
|-----------|------|------------------|-------------|-------|
| List devices | GET `.../devices` | `MASTER_ADMIN` + `MasterAdminMfaGuard` class default | `MASTER_PLATFORM_SETTINGS` if enforced | — |
| Device detail | GET `.../devices/:id` | same | same | — |
| Summary | GET `.../summary` | same | same | — |
| Live identity snapshot | GET `.../identity-monitoring/live-snapshot` | `MASTER_ADMIN` | **GAP** — see F-013 | — |
| PDI intelligence read | GET `admin/master-intelligence/pdi/*` | `MASTER_ADMIN` | **GAP** | — |
| Manual intake / verify / lifecycle POST | POST routes | `MASTER_ADMIN` | `MASTER_INTEGRATIONS` | `PhysicalDeviceInventoryAuditEvent` |
| Cross-nav vehicle read | GET vehicle APIs | Existing vehicle read permission | Per vehicle route policy | — |

## Field-level visibility matrix (target serialization)

| Field | Classification | Rule | IAM reference |
|-------|----------------|------|----------------|
| `internalInventoryNumber` | Internal | Always for MASTER_ADMIN | Role gate |
| `serialNumber` / `imei` | High | Server mask; never raw in list | PDI mask helpers |
| `licensePlate` | Personal data | Include only if **field policy** allows | **UNRESOLVED** — map to Users & Invites / data auth or new Master field policy |
| `vehicleId` | Internal | UUID + label when authorized | Vehicle read contract |
| `organizationId` / names | Internal | Name when authorized | Org read contract |
| `dimoTokenId` | Provider id | MASTER_ADMIN read | Role gate |
| Assignment history UUIDs | Internal | Replace with projections when authorized | Same as detail |

UI masking alone is **insufficient** — denied fields must be absent from JSON.

## OD-PDI-003 MFA contract

- **Standard inventory list/detail/summary reads:** no additional PDI-specific step-up beyond existing controller class defaults.
- **Sensitive reads:** if classified as sensitive platform-wide, apply mapped `STEP_UP_ACTION` from [`iam-mfa.policy.ts`](../../../backend/src/modules/iam-mfa/iam-mfa.policy.ts).
- **Mutations:** retain `MASTER_INTEGRATIONS` step-up on write routes.

### Unresolved policy gaps (OPEN — escalate Owner)

| Gap ID | Topic | Required decision |
|--------|-------|-------------------|
| PDI-SEC-GAP-001 | `licensePlate` on PDI surfaces | Map to existing field-level permission or approve new Master Admin vehicle PII read policy |
| PDI-SEC-GAP-002 | PDI intelligence aggregate read sensitivity | Classify vs inventory list; assign step-up action or document risk acceptance |
| PDI-SEC-GAP-003 | `api.vehicles.listAll({ limit: 300 })` picker breadth | Confirm least-privilege under OD-002 or replace with typeahead search API |

## Production writes (OD-PDI-004)

- All `PHYSICAL_DEVICE_INVENTORY_*_WRITES_ENABLED` and operator script gates remain default-off in production after V2 merge.
- Certification must include negative test: mutation returns 403/disabled when flags off.

## Error minimization

- 404 for unknown device; no cross-tenant device existence in error messages.
- Generic client toasts; typed codes in API body for Master UI mapping.

## Data retention

- Retention of audit events follows platform audit authority — PDI does not define retention overrides.

## GDPR / BDSG notes

- Purpose: platform hardware operations and identity alignment for connected fleet.
- Minimization: plates optional per PDI-SEC-GAP-001.
- Documentation of processing in privacy authority — PDI consumes classifications only.
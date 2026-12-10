# PDI-P1 — Security, privacy, and authorization contract (reconciled)

**Status labels:** `OWNER_POLICY_APPROVED` · `TECHNICAL_MAPPING_VERIFIED` · `IMPLEMENTATION_PENDING` · `CROSS_AUTHORITY_DEPENDENCY` · `PRODUCTION_VERIFICATION_PENDING`

**Decisions:** OD-PDI-002/003/004 · PDI-DEC-SEC-GAP-001/002/003  
**Compliance:** Engineering targets per [ENGINEERING_COMPLIANCE_STANDARD.md](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — not certification.

## Platform roles (baseline)

| Role | PDI access |
|------|------------|
| `MASTER_ADMIN` | Inventory + monitoring + intelligence reads; flag-gated mutations |
| Non-Master | **Denied** (`RolesGuard` + Master shell) |

`MASTER_ADMIN` alone does **not** imply `licensePlate` visibility (PDI-SEC-GAP-001).

## License plate default-deny (PDI-SEC-GAP-001)

| Aspect | Target |
|--------|--------|
| Owner policy | **APPROVED** — default-deny; explicit permission required |
| Permission authority | **Users & Invites / platform IAM** — **no demonstrated plate field permission** in repository audit (2026-12-10) → `LICENSE_PLATE_PERMISSION_AUTHORITY=UNMAPPED` |
| Technical mapping | **IMPLEMENTATION_PENDING** — PDI serializer helper calls canonical IAM/vehicle field gate when available; until then **omit field everywhere** |
| Surfaces | List, detail, monitoring snapshot, intelligence DTOs, assignment history, vehicle search results, cross-nav metadata, error payloads |
| Legacy transition | Monitoring currently returns `licensePlate` for drift rows — V2 **must** align to omission-first target; documented regression acceptable until serializer ships |
| Derived labels | Must not embed plate in `displayLabel` when unauthorized |

## Operation-level authorization matrix

| Operation | HTTP | Sensitivity | AuthZ | MFA step-up (target) | Mapping status | Audit |
|-----------|------|-------------|-------|----------------------|----------------|-------|
| List devices | GET `.../devices` | Standard read | `MASTER_ADMIN` | `MASTER_PLATFORM_SETTINGS` (class guard, existing) | **TECHNICAL_MAPPING_VERIFIED** (current code) | — |
| Device detail | GET `.../devices/:id` | Standard read | same | same | **VERIFIED** | — |
| Summary | GET `.../summary` | Standard read | same | same | **VERIFIED** | — |
| Live identity snapshot | GET `.../identity-monitoring/live-snapshot` | Standard read (ops triage) | same | same as inventory class | **VERIFIED** (same controller as inventory) | — |
| Device intelligence | GET `.../pdi/devices/:id/intelligence` | **Sensitive** | `MASTER_ADMIN` | **IAM coordination** — candidate actions under review (`MASTER_AUDIT_EXPORT` vs new code); **fail-closed** until assigned | **CROSS_AUTHORITY_DEPENDENCY** | Activity log target |
| Connection episodes | GET `.../pdi/devices/:id/connection-episodes` | **Sensitive** (cross-org history) | same | same as intelligence | **CROSS_AUTHORITY_DEPENDENCY** | — |
| Provider observations | (within intelligence payload) | Sensitive/internal | same | Inherits parent route | **IMPLEMENTATION_PENDING** | — |
| Vehicle install search | GET `.../vehicle-install-search` (proposed) | Standard read | `MASTER_ADMIN` + eligibility rules | `MASTER_PLATFORM_SETTINGS` | **IMPLEMENTATION_PENDING** | — |
| Vehicle selection (UI) | — | N/A | Search results non-authoritative | — | **IMPLEMENTATION_PENDING** | — |
| Manual intake / verify / lifecycle POST | POST `.../devices*` | Privileged mutation | `MASTER_ADMIN` | `MASTER_INTEGRATIONS` (per-route, existing) | **VERIFIED** | Inventory audit events |
| Install mutation | POST install | Privileged | same + **server revalidation** | `MASTER_INTEGRATIONS` | **IMPLEMENTATION_PENDING** (revalidation contract) | Assignment audit |

**IAM_COORDINATION_REQUIRED=YES** for intelligence step-up action selection — do not invent `STEP_UP_ACTION` in PDI module.

## Field-level visibility matrix

| Field | Class | Target rule | Status |
|-------|-------|-------------|--------|
| `internalInventoryNumber` | Internal | Visible MASTER_ADMIN | VERIFIED |
| `serialNumber` / `imei` | High | Server mask | VERIFIED |
| `licensePlate` | Personal data | **Omit JSON** unless IAM permission proven | **OWNER_POLICY_APPROVED / IMPLEMENTATION_PENDING** |
| `vehicleId` + display label | Internal | Projection + link | IMPLEMENTATION_PENDING |
| `ownerOrganizationId` / assigned org | Internal | Names when authorized | IMPLEMENTATION_PENDING |
| `dimoTokenId` | Provider id | Visible MASTER_ADMIN | VERIFIED |

## Vehicle typeahead (PDI-SEC-GAP-003)

| Requirement | Target |
|-------------|--------|
| Replace | `api.vehicles.listAll({ limit: 300 })` in [`PhysicalDeviceDetailDialog.tsx`](../../../frontend/src/master/physical-device-inventory/PhysicalDeviceDetailDialog.tsx) |
| Backend | Bounded `q` search, pagination (`page`/`limit` or cursor), deterministic sort |
| Reuse | [`VehiclesOperationalService.findAllOperational`](../../../backend/src/modules/vehicles/vehicles-operational.service.ts) + [`VehiclesOperationalQueryDto`](../../../backend/src/modules/vehicles/vehicles-operational.types.ts) where VO admits PDI install eligibility filter |
| VO coordination | **COORDINATION_REQUIRED** if new filter or DTO field needed — **VO authority owns** vehicle registry read contracts |
| Plate in search rows | Subject to PDI-SEC-GAP-001 serializer |
| Mutation revalidation | Service must re-check device, vehicle, actor, org scope, assignment state, flags, MFA, concurrency — **independent of search** |

## Assignment revalidation contract (mutations)

At POST install/uninstall/verify/lifecycle:

1. Resolve device by id (404 if missing).
2. Resolve vehicle by id (404 if missing).
3. Verify `MASTER_ADMIN` + step-up freshness for mutation class.
4. Verify write flags default-off in production (negative tests).
5. Validate business rules (status transitions, single active install).
6. Ignore stale client search timestamps / cached labels.

## Production writes (OD-PDI-004)

Unchanged — default-off; certification scenarios in [PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md](PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md).

## Open Owner decisions

**None** — nine Owner decisions recorded (six PDI-P1 + three security seal).

## Open technical dependencies

| ID | Dependency | Classification |
|----|------------|----------------|
| PDI-TD-IAM-PLATE-001 | Map or create authoritative plate disclosure permission | COORDINATION_REQUIRED (non-blocking for non-plate features) |
| PDI-TD-IAM-MFA-001 | IAM assigns `STEP_UP_ACTION` for intelligence routes | PHASE_SPECIFIC_BLOCKER for intelligence panel GA |
| PDI-TD-VO-SEARCH-001 | VO-backed install search contract / eligibility filter | COORDINATION_REQUIRED for install picker only |
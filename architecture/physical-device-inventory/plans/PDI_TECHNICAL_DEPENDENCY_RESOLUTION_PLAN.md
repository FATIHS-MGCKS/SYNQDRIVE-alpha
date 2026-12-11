# PDI — Technical dependency resolution plan (PDI-TD-*)

## PDI-TD-IAM-PLATE-001

| Field | Value |
|-------|-------|
| Classification | **NON_BLOCKING_FOR_CORE_INVENTORY** |
| Owner policy | SEC-GAP-001 APPROVED |
| Plan | Inspect Users & Invites / platform permissions for field-level vehicle plate disclosure |
| If found | Wire PDI serializer to permission hook only when proven |
| If not found | **Omit** `licensePlate` on all PDI JSON surfaces — **PDI-T-303 ships with P3 read-model PR**; PDI-T-401 audits remaining surfaces |
| Forbidden | Invent permission; MASTER_ADMIN implicit grant; merging P3 read projections without T-303 |
| Coordinator | Ship core inventory without plate; track optional future IAM PR separately |

## PDI-TD-IAM-MFA-001

| Field | Value |
|-------|-------|
| Classification | **PHASE_SPECIFIC_BLOCKER_FOR_SENSITIVE_INTELLIGENCE** |
| Owner policy | SEC-GAP-002 APPROVED |
| Plan | IAM workstream selects `STEP_UP_ACTION` for `admin/master-intelligence/pdi/*` |
| Until mapped | Fail-closed (503 or STEP_UP_REQUIRED per IAM standard) on intelligence routes |
| Forbidden | Arbitrary reuse of unrelated actions without IAM attestation |
| Coordinator | Continue P3/P5/P6; do not certify intelligence panel complete until verified |

## PDI-TD-VO-SEARCH-001

| Field | Value |
|-------|-------|
| Classification | **PHASE_SPECIFIC_BLOCKER_FOR_VEHICLE_ASSIGNMENT_PICKER** |
| Owner policy | SEC-GAP-003 APPROVED |
| Plan | Evaluate reuse `GET admin/vehicles/operational` (`VehiclesOperationalQueryDto`) |
| PDI surface | `GET admin/physical-device-inventory/vehicle-install-search` delegating to VO service |
| Extension | If install-eligibility filter missing → VO-owned PR; PDI waits or consumes new contract |
| Forbidden | `listAll({ limit: 300 })` fallback; parallel vehicle registry |
| Mutation | `PhysicalDeviceInventoryService` revalidates vehicle/device independently of search results |
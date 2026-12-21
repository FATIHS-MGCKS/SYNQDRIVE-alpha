# Physical Device Inventory — Decision Register

Canonical Owner decisions and architecture decisions for PDI. Graph prefix: `PDI-DEC-*`.

**PDI-P1 (2026-12-10):** Owner-approved decisions recorded from admitted PDI-P1 workstream charter. **Implementation not authorized** by these decisions alone.

**PDI-P1 security seal (2026-12-10):** Three additional Owner security decisions (PDI-SEC-GAP-001–003) close **policy** gaps; technical IAM/VO mappings remain **IMPLEMENTATION_PENDING** where noted below.

---

## PDI-DEC-OD-001 — Unified Physical Device Inventory hub (OD-PDI-001)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | Two-tab hub: `stock` \| `monitoring` under one nav item; fragmented cross-navigation |
| **WHY** | Reduce IA friction; one coherent warehouse + identity-alignment experience for Master operators |
| **CHANGE** | Replace tab split with **one** Master Admin Physical Device Inventory page: unified header/actions, KPI row, integrated identity indicators, primary inventory table, shared search/filters/pagination, consistent device detail entry |
| **REQUIREMENTS** | Preserve all legitimate stock and monitoring capabilities; distinguish warehouse lifecycle status from identity-monitoring drift semantics (non-interchangeable); FEUX-aligned layout (desktop + mobile); no capability removal without explicit replacement or further Owner approval |
| **EXPECTED_EFFECT** | Operators no longer switch tabs to triage drift then act on warehouse record |
| **VALIDATION** | Feature parity matrix + Playwright; independent architecture review |
| **NON_EFFECTS** | Does not merge PDI with VDC runtime connectivity UI; does not authorize production write activation |
| **TRADEOFFS** | Higher single-page density; requires careful visual hierarchy |
| **REMAINING_GAPS** | Exact section layout follows FEUX evidence ([PDI_P1_UNIFIED_INVENTORY_INFORMATION_ARCHITECTURE.md](../evidence/PDI_P1_UNIFIED_INVENTORY_INFORMATION_ARCHITECTURE.md)) |
| **EVIDENCE** | P0: PDI-F01–F03 · [PDI_P0_TAB_FEATURE_PARITY_MATRIX.md](../evidence/PDI_P0_TAB_FEATURE_PARITY_MATRIX.md) |

---

## PDI-DEC-OD-002 — Permission-based vehicle and organization visibility (OD-PDI-002)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | Raw `vehicleId` / `organizationId` UUIDs on detail and history; partial org name on stock table only; plates only on monitoring tab |
| **WHY** | Operational identification without duplicating identity stores; GDPR/data-minimization with server-side enforcement |
| **CHANGE** | Authorized Master Admin users receive **projected** vehicle label (make/model or authoritative display name) and organization display name; differentiate hardware **owner org** vs vehicle **assigned org** where applicable; license plate only when existing field-level permission/policy allows — **server-side serialization**, consistent masking on list, monitoring projections, detail, and history |
| **FORBIDDEN** | New vehicle/org identity store; granting access merely because UI wants a field |
| **EXPECTED_EFFECT** | Human-meaningful associations with canonical links to vehicle and organization detail routes |
| **VALIDATION** | Authorization integration tests; field matrix tests per role |
| **REMAINING_GAPS** | Plate visibility policy sealed in **PDI-SEC-GAP-001**; technical IAM mapping **IMPLEMENTATION_PENDING** |
| **EVIDENCE** | P0: PDI-F05, F06, F07 |

---

## PDI-DEC-OD-003 — Risk-based MFA (OD-PDI-003)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | Inventory writes use `MASTER_INTEGRATIONS` step-up; PDI Master Intelligence read controller has no `@RequireStepUp` (PDI-P0-F-013) |
| **WHY** | Avoid unnecessary MFA friction on routine reads; preserve strict controls on sensitive reads and privileged mutations |
| **CHANGE** | Reuse **existing** IAM/MFA authorities only — no PDI-specific auth stack; standard authorized non-sensitive reads without extra step-up unless platform policy already mandates; sensitive reads per existing classification; mutations per existing guards + step-up |
| **EXPECTED_EFFECT** | Consistent platform MFA story for PDI |
| **VALIDATION** | MFA security specs; operation matrix in P1 security contract |
| **REMAINING_GAPS** | Sensitivity **classified** in [PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) (intelligence + episodes = Sensitive); **IAM workstream formal attestation** of `MASTER_AUDIT_EXPORT` binding may remain open for intelligence panel **GA certification** — controller wired per [PDI_P4_PR004B_INTEL_MFA_IMPLEMENTATION_EVIDENCE.md](../evidence/PDI_P4_PR004B_INTEL_MFA_IMPLEMENTATION_EVIDENCE.md) (PDI-T-402) |
| **EVIDENCE** | [`iam-mfa.policy.ts`](../../../backend/src/modules/iam-mfa/iam-mfa.policy.ts) · PDI-P0-F-013 |

---

## PDI-DEC-OD-004 — Production writes remain default-off (OD-PDI-004)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | Flag-gated P1B lifecycle writes and operator scripts; production activation separate from merge |
| **WHY** | Fail-closed operational safety until V2 UX, audit, and explicit production authorization |
| **CHANGE** | No automatic activation after implementation merge; no pilot/global production flag changes as part of PDI-V2 delivery without separate Owner production authorization |
| **ALLOWED** | Local/disposable env verification with synthetic data |
| **LIFECYCLE** | Distinguish **implemented** / **tested** / **merged** / **deployed** / **production-verified** / **operationally activated** |
| **EVIDENCE** | P0 production baseline NOT_STARTED · operator gates in `backend/scripts/ops/pdi-p1b*.ts` |

---

## PDI-DEC-OD-005 — Evidence-based authority promotion (OD-PDI-005)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | Registry `AUDIT_IN_PROGRESS` since PDI-P0 |
| **WHY** | Module Authority Standard requires production read-only evidence before `AUTHORITY_ACTIVE` |
| **CHANGE** | Remain `AUDIT_IN_PROGRESS` through PDI-P1/P2 planning; promotion only after MAS gates + production reconciliation |
| **FORBIDDEN** | Premature promotion; claiming production-verified behavior without evidence |
| **EVIDENCE** | [PRODUCTION_BASELINE.md](../evidence/PRODUCTION_BASELINE.md) · [MODULE_AUTHORITY_STANDARD.md](../../MODULE_AUTHORITY_STANDARD.md) |

---

## PDI-DEC-VDC-BOUNDARY-001 — Strict PDI / VDC authority separation (PDI-VDC-BOUNDARY)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **BEFORE** | P0 documented split; Owner acceptance **PENDING** |
| **WHY** | Prevent warehouse inventory semantics from colliding with telemetry-derived connectivity state |
| **CHANGE** | Normative boundary in [governance/AUTHORITY_BOUNDARIES.md](../governance/AUTHORITY_BOUNDARIES.md) — **Owner accepted** |
| **PDI OWNS** | `PhysicalDevice` lifecycle; hardware identity; ownership; assignments; inventory audit; inventory UI; authorized identity-monitoring **read** projections |
| **VDC OWNS** | `PhysicalDeviceState`; plug/unplug; OBD presence; connectivity episodes; runtime classification |
| **VO OWNS** | Canonical `Vehicle` identity |
| **PROVIDERS** | DIMO, HM, Smartcar — respective integration authorities; PDI must not mutate provider credentials/OAuth/mirror write paths |
| **FORBIDDEN** | Parallel vehicle identities; competing connectivity state machines; OEM cloud vehicle auto-creating warehouse records |
| **EVIDENCE** | [PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md](../evidence/PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md) · VDC semantic map |

---

## PDI-DEC-SEC-GAP-001 — Permission-based license plate default-deny (PDI-SEC-GAP-001)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **POLICY** | `licensePlate` exposed **only** when an existing, authoritative, applicable permission policy explicitly permits disclosure |
| **DEFAULT** | Server-side **omission** when no applicable permission is demonstrable — **not** implied by `MASTER_ADMIN` alone |
| **FORBIDDEN** | Frontend-only masking; new PDI permission subsystem; unauthorized plate in list/detail/monitoring/intelligence/history/search/errors/derived labels |
| **ALLOWED** | Vehicle make/model (or authoritative display label) and organization names per OD-PDI-002; hardware owner vs assigned org distinction |
| **TRANSITION** | Current monitoring UI shows plates to all Master users — **legacy behavior**; V2 target suppresses until IAM mapping exists (non-blocking for other PDI V2 work) |
| **TECHNICAL_MAPPING** | **NOT_VERIFIED** — repository search found **no** dedicated Master field-level `licensePlate` permission contract (2026-12-10) |
| **AUTHORITY** | Users & Invites / platform IAM — PDI consumes only |
| **EVIDENCE** | [PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) |

---

## PDI-DEC-SEC-GAP-002 — Risk-based Step-up for sensitive PDI Intelligence reads (PDI-SEC-GAP-002)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **POLICY** | Sensitive PDI Intelligence reads use existing IAM + Step-up MFA; routine non-sensitive inventory reads avoid extra friction; mutations keep existing step-up (`MASTER_INTEGRATIONS`) |
| **FORBIDDEN** | PDI-specific MFA stack; downgrade of guards; uncoordinated IAM policy file edits |
| **BASELINE (code)** | Inventory controller: `MasterAdminMfaGuard` + class `MASTER_PLATFORM_SETTINGS` ([`physical-device-inventory.controller.ts`](../../../backend/src/modules/physical-device-inventory/physical-device-inventory.controller.ts)); Intelligence controller: `MasterAdminMfaGuard` + class `MASTER_AUDIT_EXPORT` ([`pdi-master-intelligence-read.controller.ts`](../../../backend/src/modules/physical-device-inventory/pdi-master-intelligence-read.controller.ts)) — PDI-PR-004B |
| **TECHNICAL_MAPPING** | **IMPLEMENTED** (PDI-T-402) — `MASTER_AUDIT_EXPORT` on intelligence routes; runtime fail-closed under enforced MFA flags; formal IAM attestation tracked for GA certification |
| **EVIDENCE** | [PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) § Operation matrix |

---

## PDI-DEC-SEC-GAP-003 — Server-side vehicle typeahead for install picker (PDI-SEC-GAP-003)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-10) |
| **POLICY** | Replace `api.vehicles.listAll({ limit: 300 })` with authorization-aware bounded server search; debounced UI; mutation-time revalidation independent of search results |
| **PREFERRED REUSE** | Vehicle Onboarding / vehicles module: `GET admin/vehicles/operational` + `VehiclesOperationalQueryDto` (`q`, pagination) — extend or wrap with PDI assignment-eligibility filter |
| **FORBIDDEN** | Trusting client-selected `vehicleId`; duplicate vehicle registry; implementing VO extension in PDI-P1 |
| **TECHNICAL_MAPPING** | **CROSS_AUTHORITY_DEPENDENCY** — minimum new surface likely `GET admin/physical-device-inventory/vehicle-install-search` delegating to VO read service |
| **EVIDENCE** | [PDI_P1_BACKEND_API_TARGET_CONTRACT.md](../evidence/PDI_P1_BACKEND_API_TARGET_CONTRACT.md) · [PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md](../evidence/PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md) |

---

## PDI-DEC-OD-PLAN-ADMIT — Master Implementation Plan V1.1 autonomous admission (PDI-OD-PLAN-ADMIT)

| Field | Value |
|-------|-------|
| **STATUS** | **APPROVED** (Owner 2026-12-11) — **effective on `main` only after** admission PR merge |
| **PLAN_VERSION** | **1.1** |
| **ADMITTED_PLAN_COMMIT_SHA** | `eda00ed23694c6240b9de27973a5c78bdbd6cf03` |
| **PLAN_BUNDLE_SHA256** | `9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1` |
| **AUTHORIZATION-001** | **APPROVED** — Autonomous execution PDI-P3–PDI-P8 within admitted plan |
| **AUTHORIZATION-002** | **APPROVED** — Subagent delegation (Coordinator accountability retained) |
| **AUTHORIZATION-003** | **APPROVED** — Model escalation when justified |
| **AUTHORIZATION-004** | **APPROVED** — Autonomous ordinary problem resolution (no policy expansion) |
| **AUTHORIZATION-005** | **APPROVED_CONDITIONAL** — Autonomous merge of **nine** admitted implementation PR scopes only |
| **AUTHORIZATION-006** | **APPROVED** — Cross-workstream coordination (no foreign branch/plan mutation) |
| **AUTHORIZATION-007** | **APPROVED** — Continuous phase execution when prerequisites satisfied |
| **NON_EFFECTS** | Does **not** authorize production access/deploy/write activation; does **not** promote registry to `AUTHORITY_ACTIVE`; does **not** authorize agent merge of admission PR |
| **EVIDENCE** | [PDI_PLAN_ADMISSION_RECORD.md](../plans/PDI_PLAN_ADMISSION_RECORD.md) · [PDI_OWNER_ADMISSION.md](../evidence/PDI_OWNER_ADMISSION.md) |
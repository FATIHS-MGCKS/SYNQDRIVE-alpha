# Physical Device Inventory — Decision Register

Canonical Owner decisions and architecture decisions for PDI. Graph prefix: `PDI-DEC-*`.

**PDI-P1 (2026-12-10):** Owner-approved decisions recorded from admitted PDI-P1 workstream charter. **Implementation not authorized** by these decisions alone.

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
| **REMAINING_GAPS** | **OPEN:** dedicated IAM field permission for `licensePlate` on PDI surfaces if none exists — see [PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) § Unresolved policy gaps |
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
| **REMAINING_GAPS** | **OPEN:** classify PDI intelligence aggregate read vs per-device inventory list/detail for step-up — escalate if no IAM mapping exists |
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
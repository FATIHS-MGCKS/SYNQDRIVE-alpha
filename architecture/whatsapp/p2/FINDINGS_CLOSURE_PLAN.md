# WBI P2 — Findings Closure Plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Status** | `CANDIDATE` — **not admitted** until Owner pins plan SHA |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **Findings baseline** | [`WBI_P0_FINDINGS_REGISTER.md`](../WBI_P0_FINDINGS_REGISTER.md) — **36** rows |
| **Owner decisions** | [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) — **7/7 APPROVED** |
| **Phase model** | [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) — **WBI-P3 … WBI-P13** + **WBI-RELEASE** |

## 1. Closure rule (binding for P2 execution)

A finding is **CLOSED** only when **all** of the following hold:

1. **Implementation** merged on `main` (or admitted plan branch stack) that addresses the P0 gap per bound Owner decision and P1 contract.
2. **Verification** recorded per [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) — mocked CI minimum; live Meta gates where applicable.
3. **Evidence** linked in module authority / P2 PR body (test names, spec paths, soak checklist item).

**Owner approval of ODs does not close any finding.** **P1 documentation does not close any finding.**

**Default status today:** **OPEN** for **36/36**.

## 2. Implementation phase legend (WBI-P3 … WBI-P13)

| Phase | Name | Primary OD |
|-------|------|------------|
| **WBI-P3** | Multi-tenant persistence and identity foundation | OD-WBI-001 |
| **WBI-P4** | Security, IAM/RBAC, entitlement and webhook gateway | OD-WBI-002, OD-WBI-006 |
| **WBI-P5** | Durable asynchronous messaging infrastructure | OD-WBI-007 |
| **WBI-P6** | Direct Meta Cloud API, Embedded Signup, coexistence | OD-WBI-003 |
| **WBI-P7** | Communication Center integration, legacy migration, AI decoupling | OD-WBI-005, OD-WBI-004 |
| **WBI-P8** | Master Admin and Organization Admin UI/UX | OD-WBI-003, OD-WBI-005 |
| **WBI-P9** | Templates, media, interactive messaging and Flows | OD-WBI-003 |
| **WBI-P10** | Deterministic automation and product-domain integration | OD-WBI-004 |
| **WBI-P11** | WhatsApp Calling and VAI handoff | OD-WBI-003 (provider ingress) |
| **WBI-P12** | Billing usage, metering and commercial integration | OD-WBI-002 |
| **WBI-P13** | Comprehensive integration and terminal certification | OD-WBI-001 … 007 |

Phases may overlap in development; **production enablement** respects dependencies in [`p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md).

## 3. Per-finding closure matrix

| Finding | Sev | Primary phase | Primary OD | Closure acceptance (summary) | Verification gate |
|---------|-----|---------------|------------|------------------------------|-------------------|
| WBI-P0-001 | HIGH | **WBI-P5** | OD-WBI-007 | Outbound persists `providerMessageId` or explicit `DISPATCH_UNCERTAIN`; no silent `SENT` | G-OD-007; dispatch integration tests |
| WBI-P0-002 | HIGH | **WBI-P4** | OD-WBI-003 | `backend/.env.example` documents WA/Meta/projection contract | G-CI-WA; config contract review |
| WBI-P0-003 | HIGH | **WBI-P4** | OD-WBI-006 | Meta-standard GET verify without caller `phone_number_id` | G-OD-006; verify matrix (closes 027) |
| WBI-P0-004 | HIGH | **WBI-P3** → **WBI-P4** | OD-WBI-001/006 | Unique active `phone_number_id`; deterministic routing | G-OD-001; G-OD-006 |
| WBI-P0-005 | HIGH | **WBI-P5** | OD-WBI-007 | Async worker/outbox for WA dispatch + webhook processing | G-OD-007; worker job tests |
| WBI-P0-006 | HIGH | **WBI-P4** | OD-WBI-002 | `addon.whatsapp` enforced on WA + WA-touching CC ops | G-OD-002 |
| WBI-P0-007 | HIGH | **WBI-P6** | OD-WBI-003 | Self-service Embedded Signup path (not env-only tokens) | G-META-01 |
| WBI-P0-008 | HIGH | **WBI-P3** | OD-WBI-001 | Multi-number schema + migration from single config | G-OD-001 |
| WBI-P0-009 | HIGH | **WBI-P4** → **WBI-P3** | OD-WBI-001/006 | Same as 004/008 — no cross-tenant routing ambiguity | G-OD-001; G-OD-006 |
| WBI-P0-010 | MED | **WBI-P6** | OD-WBI-003 | Parser handles audio/video/sticker/interactive/button | G-CI-WA; parse fixture tests |
| WBI-P0-011 | MED | **WBI-P6** | OD-WBI-003 | Stale STUB comment removed; docs match `isStub` | G-CI-WA |
| WBI-P0-012 | MED | **WBI-P6** | OD-WBI-003 | Meta Graph template create/submit/sync | G-META-02 |
| WBI-P0-013 | MED | **WBI-P4** + **WBI-P5** | OD-WBI-006/007 | Operator replay/DLQ for failed webhook events | G-OD-006; G-OD-007 |
| WBI-P0-014 | MED | **WBI-P5** | OD-WBI-007 | `P2002` race → explicit retry job, not silent skip | G-OD-007 |
| WBI-P0-015 | MED | **WBI-P5** | OD-WBI-007 | Dispatch async; HTTP handlers do not block on Graph | G-OD-007 |
| WBI-P0-016 | MED | **WBI-P5** | OD-WBI-007 | Automated reconcile job + operator console (WBI-TGT-052) | G-OD-007 |
| WBI-P0-017 | MED | **WBI-P10** | OD-WBI-004 | Automation hooks wired or formally deferred with WF admission | G-CI-WA; WF-01 dependency |
| WBI-P0-018 | MED | **WBI-P4** | OD-WBI-002 | Master copy matches simulate scope (all sends vs inbound only) | G-CI-WA; platform-admin UX test |
| WBI-P0-019 | MED | **WBI-P4** | OD-WBI-003 | Remove/neutralize global fallback blurring tenant credentials | G-OD-006; security matrix T3 |
| WBI-P0-020 | MED | **WBI-P4** | OD-WBI-006 | Webhook verify token secret storage (not plaintext PG) | [`p1/SECURITY_COMPLIANCE_ARCHITECTURE.md`](../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md) §5 |
| WBI-P0-021 | MED | **WBI-P4** | OD-WBI-003 | Provider status enums aligned with connect lifecycle | G-CI-WA |
| WBI-P0-022 | MED | **WBI-P4** | OD-WBI-002 | Connect vs inbox permission UX documented + consistent guards | G-OD-002 |
| WBI-P0-023 | MED | **WBI-P4** | OD-WBI-002 | Reminder routes use communication entitlement pattern | G-OD-002 |
| WBI-P0-024 | MED | **WBI-P10** | OD-WBI-004 | Booking reads via port; no raw `prisma.booking` in WA services | [`AI_COUPLING_MIGRATION_PLAN.md`](AI_COUPLING_MIGRATION_PLAN.md) |
| WBI-P0-025 | MED | **WBI-P10** | OD-WBI-004 | Quick actions / CC executor decoupled from `WhatsAppAi*` | G-OD-004 |
| WBI-P0-026 | MED | **WBI-P7** + **WBI-P10** | OD-WBI-005/004 | Nine-locale keys; no orphan `whatsapp.nav.inbox` | `npm run i18n:check` |
| WBI-P0-027 | MED | **WBI-P4** | OD-WBI-006 | Test: GET verify without `phone_number_id` | G-OD-006 (with 003) |
| WBI-P0-028 | MED | **WBI-P10** | OD-WBI-004 | Service window matches Meta 24h customer care rules | G-CI-WA; policy unit tests |
| WBI-P0-029 | LOW | **WBI-P6** | OD-WBI-003 | `markRead` called where product requires or explicitly documented optional | G-CI-WA |
| WBI-P0-030 | LOW | **WBI-P4** | OD-WBI-006 | Durable accept before ACK; processing errors not masked as 200-only success | G-OD-006 |
| WBI-P0-031 | LOW | **WBI-P4** | OD-WBI-006 | Webhook payload retention policy implemented | [`p1/SECURITY_COMPLIANCE_ARCHITECTURE.md`](../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md) §3.2 |
| WBI-P0-032 | LOW | **WBI-P7** | OD-WBI-005 | Legacy HTTP idempotency includes tenant/message scope | G-OD-005 |
| WBI-P0-033 | LOW | **WBI-P4** | OD-WBI-003 | Platform integration counts align with `CONFIGURED` vs `CONNECTED` | G-CI-WA |
| WBI-P0-034 | LOW | **WBI-P5** | OD-WBI-007 | Provider IDs scoped per org or namespaced uniqueness | G-CI-WA |
| WBI-P0-035 | LOW | **WBI-P10** | OD-WBI-004 | `ai-assistant` → `communication` bridge removed or formally owned | G-OD-004; IAM-04 |
| WBI-P0-036 | LOW | **WBI-P6** | OD-WBI-003 | Provider HTTP contract tests (mocked Graph) | G-CI-WA |

## 4. Severity rollup by phase (planning)

| Phase | HIGH | MED | LOW | Total findings touched |
|-------|------|-----|-----|------------------------|
| WBI-P4 | 4 | 3 | 4 | 11 |
| WBI-P4 | 1 | 4 | 0 | 5 |
| WBI-P5 | 2 | 6 | 1 | 9 |
| WBI-P3 | 2 | 0 | 0 | 2 (+ overlap 004/009) |
| WBI-P7 | 0 | 1 | 1 | 2 |
| WBI-P10 | 0 | 6 | 1 | 7 |
| WBI-P6 | 1 | 4 | 2 | 7 |

*Note:* Several findings span multiple phases (004, 009, 013, 026); closure requires **last** phase criteria satisfied.

## 5. Cross-authority findings

| Finding | Co-owning authority | Coordination |
|---------|---------------------|--------------|
| WBI-P0-005 (projection) | Communication Center | CC-01 producer contract |
| WBI-P0-006 | Billing / Pricebook | EMI-02 isolation preserved |
| WBI-P0-018 | Platform Master Admin | MA integration copy |
| WBI-P0-026 | FEUX / i18n | Nine-locale guardrail |

## 6. Traceability

- Requirements matrix: [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md)
- Capability phases: [`CAPABILITY_COVERAGE_PLAN.md`](CAPABILITY_COVERAGE_PLAN.md)
- AI dispositions: [`AI_COUPLING_MIGRATION_PLAN.md`](AI_COUPLING_MIGRATION_PLAN.md)
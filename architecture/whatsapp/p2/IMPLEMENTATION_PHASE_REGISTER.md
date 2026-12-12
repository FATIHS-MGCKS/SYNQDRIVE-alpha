# WBI — Implementation phase register (P3–P13 + RELEASE)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Implementation** | **NOT AUTHORIZED** |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Owner decisions** | **OD-WBI-001 … 007** — [`../decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **Predecessor** | WBI-P1-MERGED @ `341b053c8ec77ab6d17670ae48417f37f9b80ea1` |

**Security-before-exposure (binding):** P3 persistence identity constraints and P4 gateway/entitlement guards precede production Meta webhook cutover or widened outbound authority.

---

## WBI-P3 — Multi-tenant persistence and identity foundation

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-001 B+: logical schema for platform app identity, tenant WABA/phone entities, credential references, globally unique active `phone_number_id`; migration from `OrgWhatsAppConfig` with duplicate detection (**WBI-P0-004/008/009**). |
| **Predecessors** | WBI-P2 Owner Plan Admission; WBI-P1 on `main` |
| **Write paths** | `backend/prisma/schema.prisma` + migrations, `backend/src/modules/whatsapp/**`, `architecture/whatsapp/**` |
| **Forbidden** | Production webhook URL changes; guessing tenant on duplicate IDs; `AUTHORITY_ACTIVE` |
| **Exit criteria** | Unique partial index on active phone identity; migration preflight; shim documented |

---

## WBI-P4 — Security, IAM/RBAC, entitlement and webhook gateway

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-006 central gateway + OD-WBI-002 `addon.whatsapp` enforcement; HMAC; quarantine; env/secret hygiene (**P0-002/003/006/022/023**). |
| **Predecessors** | **WBI-P3** merged |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/src/modules/communication/adapters/whatsapp/**`, `backend/src/modules/billing/resolvers/**` (consume only), CC entrypoints (guards only), `backend/.env.example` |
| **Forbidden** | Per-org verify URLs as sole path; cross-tenant fallback; Billing catalog mutation |
| **Exit criteria** | Verify without `phone_number_id` query; entitlement negative tests; kill-switch documented |

---

## WBI-P5 — Durable asynchronous messaging infrastructure

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-007: outbox, BullMQ (`webhook.process`, `outbound.dispatch`, `outbound.reconcile`), DLQ, uncertain dispatch, operator replay (**P0-001/005/013/015/016**). |
| **Predecessors** | **WBI-P4** merged |
| **Write paths** | `backend/src/modules/whatsapp/**`, shared BullMQ config, Prisma outbox/dispatch tables |
| **Forbidden** | Blind resend on uncertain acceptance; new paid infra |
| **Exit criteria** | OD-007 scenarios pass in CI; replay RBAC + audit |

---

## WBI-P6 — Direct Meta Cloud API, account lifecycle, Embedded Signup, coexistence

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-003: Embedded Signup/OAuth, token lifecycle, subscription to **central gateway**, coexistence status (**P0-007/012**). |
| **Predecessors** | **WBI-P3**, **WBI-P4** |
| **Write paths** | `backend/src/modules/whatsapp/**`, Org connect APIs |
| **Forbidden** | BSP default; live App Review mutations without Owner task; MCP in runtime |
| **Exit criteria** | G-META-01 mocked CI; subscription targets gateway URL only |

---

## WBI-P7 — Communication Center integration, legacy migration, AI decoupling

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-005 B→A projection; legacy HTTP sunset; decouple `WhatsAppAi*` from CC paths (**P0-025/026**); **CC-01** gate for default-on. |
| **Predecessors** | **WBI-P5** merged; **FOREIGN:** CC-01 for production projection |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/src/modules/communication/**` (coordinated) |
| **Forbidden** | Second inbox; indefinite dual-write |
| **Flags** | `WBI_CC_PROJECTION_V1` (WBI-PARAM-007) |
| **Exit criteria** | Reconciliation tests; projection flag policy documented |

---

## WBI-P8 — Master Admin and Organization Admin UI/UX

| Field | Value |
|-------|-------|
| **Objective** | FEUX-aligned Master/Org surfaces: integration health, onboarding, templates entry, quarantine/reconcile ops (**WBI-TGT-051/052**), **9 locales**. |
| **Predecessors** | **SOFT:** APIs from P4–P6 |
| **Write paths** | `frontend/src/master/**`, `frontend/src/rental/components/whatsapp/**`, `frontend/src/i18n/**` |
| **Forbidden** | Hardcoded UI strings; second inbox route |
| **Exit criteria** | `npm run i18n:check`; privileged actions match backend RBAC |

---

## WBI-P9 — Templates, media, interactive messaging and WhatsApp Flows

| Field | Value |
|-------|-------|
| **Objective** | Template Graph sync, media pipeline, interactive + Flows per [`../p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md`](../p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md) (**CAP-27–31**). |
| **Predecessors** | **WBI-P5**, **WBI-P6** |
| **Write paths** | `backend/src/modules/whatsapp/**`, template manager FE, CC attachment hooks |
| **Exit criteria** | G-META-02 when sync enabled; async media send |

---

## WBI-P10 — Deterministic automation and product-domain integration

| Field | Value |
|-------|-------|
| **Objective** | OD-WBI-004: automation **default OFF**; rule engine; WF-01 event hooks without LLM (**AI-02 non-blocking**). |
| **Predecessors** | **WBI-P7** preferred |
| **Write paths** | `backend/src/modules/whatsapp/**`, bookings operational-read ports |
| **Forbidden** | LLM SDK in WBI graph; auto-send when OFF |
| **Exit criteria** | CAP-23/24/25/42; import graph clean of ChatService |

---

## WBI-P11 — WhatsApp Calling and VAI handoff

| Field | Value |
|-------|-------|
| **Objective** | Provider calling ingress; session handoff per [`../p1/WHATSAPP_CALLING_VAI_HANDOFF.md`](../p1/WHATSAPP_CALLING_VAI_HANDOFF.md); **VAI-02** gated. |
| **Predecessors** | **WBI-P4+** SOFT |
| **Forbidden** | Competing SIP/WebRTC stack in WBI |
| **Exit criteria** | Calling **flag-off** merge allowed; RELEASE calling requires VAI-02 VERIFIED + Meta eligibility |

---

## WBI-P12 — Billing usage, metering and commercial integration

| Field | Value |
|-------|-------|
| **Objective** | Meter emission semantics (dispatch acceptance ≠ customer bill); consume BILL-02 enforcement; BILL-03 registration (**no invented prices**). |
| **Predecessors** | **WBI-P4** (entitlement), **WBI-P5** (dispatch hooks) |
| **Foreign** | BILL-03 schema; [`COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md`](COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md) |
| **Exit criteria** | Uncertain dispatch remains unresolved in billing; Stripe owned by Billing only |

---

## WBI-P13 — Comprehensive integration and terminal certification

| Field | Value |
|-------|-------|
| **Objective** | Full verification matrix; module authority evidence; retention engineering behind Owner params; **CERTIFIED_REPOSITORY_SCOPE** — not production. |
| **Predecessors** | P3–P12 per [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md) |
| **Exit criteria** | `validate-module-registry.sh` PASS; independent certification PASS |

---

## WBI-RELEASE — Controlled production admission

| Field | Value |
|-------|-------|
| **Objective** | Owner-authorized DSRG deploy; Meta webhook cutover; **PRODUCTION_VERIFIED** attestation |
| **Predecessors** | **WBI-P13**; CI gate on `REQUESTED_DEPLOY_SHA`; explicit `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` |
| **Forbidden** | Agent deploy without Owner instruction |

---

## Summary

| Phase | Primary OD | Critical foreign gate |
|-------|------------|----------------------|
| P3 | 001 | — |
| P4 | 002, 006 | — |
| P5 | 007 | — |
| P6 | 003 | G-META-01 |
| P7 | 005, 004 | CC-01 |
| P8 | UX | FEUX |
| P9 | 003 | G-META-02 |
| P10 | 004 | WF-01 |
| P11 | 003 | VAI-02 |
| P12 | 002 | BILL-03, commercial ODs |
| P13 | All | — |
| RELEASE | All | Owner deploy |

**Related:** [`PHASE_DEPENDENCY_DAG.md`](PHASE_DEPENDENCY_DAG.md) · [`AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md`](AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md) · [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md)
# WBI — Phase autonomous authorization matrix (eleven phases)

| Field | Value |
|-------|-------|
| **Active when** | Owner merge of [`WBI_OWNER_PLAN_ADMISSION_RECORD.md`](WBI_OWNER_PLAN_ADMISSION_RECORD.md) |
| **Authorization type** | `AUTONOMOUS_IMPLEMENTATION_AND_MERGE_AFTER_ALL_APPLICABLE_GATES` |
| **Excluded** | **WBI-RELEASE** — separate Owner gate |

Effective write scope overrides certified matrix **ERRATA** per [`evidence/WBI_ADMISSION_SCOPE_INTEGRITY_DISPOSITION_2026-12-13.md`](../evidence/WBI_ADMISSION_SCOPE_INTEGRITY_DISPOSITION_2026-12-13.md).

---

## WBI-P3

| Dimension | Value |
|-----------|-------|
| **Objective** | Multi-tenant persistence + identity foundation (OD-WBI-001 B+) |
| **Authorized scope** | `backend/prisma/**` (WA domain), `backend/src/modules/whatsapp/**`, `architecture/whatsapp/**` |
| **Forbidden** | Production webhooks; tenant guessing on duplicates; `AUTHORITY_ACTIVE` |
| **Hard predecessors** | Effective Owner Plan Admission on `main`; WBI-P1 merged |
| **Foreign producers** | — |
| **Owner parameters** | — |
| **Acceptance** | [`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](../p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md) §P3 |
| **Independent review** | **REQUIRED** per phase PR |
| **Mandatory CI** | Full exact-HEAD gate on PR HEAD; module registry if substantive |
| **Autonomous merge** | Predecessors on `main` + CI terminal + review PASS + MOI if shared Prisma |
| **HOLD** | Admission not effective; ambiguous duplicate ownership |

## WBI-P4

| Dimension | Value |
|-----------|-------|
| **Objective** | Security, IAM/RBAC, entitlement, webhook gateway (OD-WBI-002, OD-WBI-006) |
| **Authorized scope** | `whatsapp/**`, `communication/adapters/whatsapp/**` (guards only), billing resolvers **consume**, `backend/.env.example` |
| **Forbidden** | Per-org verify URLs as sole path; global credential fallback; Billing catalog mutation |
| **Hard predecessors** | **WBI-P3** merged |
| **Foreign producers** | BILL-02 enforcement design (implemented here) |
| **Owner parameters** | WBI-PARAM-002 MINIMIZATION (fields); WBI-PARAM-008 DISABLED (automation default) |
| **Acceptance** | §P4; **BILL-02** verified before any unauthorized send path |
| **Independent review** | **REQUIRED** (security-weighted) |
| **Mandatory CI** | Exact-HEAD; cross-tenant negative tests in scope |
| **Autonomous merge** | P3 on `main` + entitlement tests + CI + review |
| **HOLD** | IAM regression; missing HMAC/quarantine |

## WBI-P5

| Dimension | Value |
|-----------|-------|
| **Objective** | Durable async messaging (OD-WBI-007) |
| **Authorized scope** | `whatsapp/**`, BullMQ shared config, **Prisma WA outbox/dispatch tables** (effective scope WBI-SCOPE-002) |
| **Forbidden** | Blind resend; paid infra; unrelated Prisma |
| **Hard predecessors** | **WBI-P4** merged |
| **Foreign producers** | MOI for `schema.prisma` / migrations |
| **Owner parameters** | — |
| **Acceptance** | §P5; OD-007 scenarios |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD; queue/outbox tests |
| **Autonomous merge** | P4 on `main` + MOI ack if overlapping + CI + review |
| **HOLD** | MOI conflict on migrations |

## WBI-P6

| Dimension | Value |
|-----------|-------|
| **Objective** | Meta lifecycle, Embedded Signup, coexistence (OD-WBI-003) |
| **Authorized scope** | `whatsapp/**`, org connect APIs |
| **Forbidden** | BSP default; live App Review without Owner task; MCP in runtime |
| **Hard predecessors** | **WBI-P3**, **WBI-P4** |
| **Foreign producers** | G-META-01 (mocked CI) |
| **Owner parameters** | — |
| **Acceptance** | §P6 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD; mocked Meta CI |
| **Autonomous merge** | P3+P4 on `main` + CI + review |
| **HOLD** | Live Meta mutation (out of scope) |

## WBI-P7

| Dimension | Value |
|-----------|-------|
| **Objective** | CC integration, legacy migration, AI decouple (OD-WBI-005) |
| **Authorized scope** | `whatsapp/**`, **`communication/**` coordinated** (effective WBI-SCOPE-001) |
| **Forbidden** | Second inbox; indefinite dual-write; default-on without CC-01 |
| **Hard predecessors** | **WBI-P5** merged |
| **Foreign producers** | **CC-01** VERIFIED before default-on projection; CC-02 coordination for quick-actions |
| **Owner parameters** | WBI-PARAM-007 flag policy |
| **Acceptance** | §P7 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD |
| **Autonomous merge** | P5 on `main` + flag-off OR CC-01 VERIFIED for default-on + MOI + review |
| **HOLD** | CC-01 blocking production projection; foreign write without coordination |

## WBI-P8

| Dimension | Value |
|-----------|-------|
| **Objective** | Master / Org admin FEUX (9 locales) |
| **Authorized scope** | `frontend/src/master/**`, `frontend/src/rental/components/whatsapp/**`, `frontend/src/i18n/**` |
| **Forbidden** | Hardcoded UI strings; duplicate inbox routes |
| **Hard predecessors** | **SOFT:** P4–P6 APIs (stubs permitted) |
| **Foreign producers** | FEUX contracts |
| **Owner parameters** | — |
| **Acceptance** | §P8; `npm run i18n:check` |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD; i18n gate |
| **Autonomous merge** | CI + review; no production Meta dependency |
| **HOLD** | Missing locale keys |

## WBI-P9

| Dimension | Value |
|-----------|-------|
| **Objective** | Templates, media, interactive, Flows |
| **Authorized scope** | `whatsapp/**`, template FE, CC attachment hooks |
| **Forbidden** | Speculative Graph features without contract |
| **Hard predecessors** | **WBI-P5**, **WBI-P6** |
| **Foreign producers** | G-META-02 when sync enabled |
| **Owner parameters** | — |
| **Acceptance** | §P9 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD |
| **Autonomous merge** | P5+P6 on `main` + CI + review |
| **HOLD** | — |

## WBI-P10

| Dimension | Value |
|-----------|-------|
| **Objective** | Deterministic automation default OFF (OD-WBI-004) |
| **Authorized scope** | `whatsapp/**`, bookings read ports |
| **Forbidden** | LLM in WBI; auto-send when OFF |
| **Hard predecessors** | **WBI-P7** for CC-touching automation; **SOFT:** P5 for engine-only |
| **Foreign producers** | **WF-01** for workflow triggers (production) |
| **Owner parameters** | WBI-PARAM-008 DISABLED |
| **Acceptance** | §P10 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD |
| **Autonomous merge** | P7 merged for integration paths + WF-01 flag-off OK + CI + review |
| **HOLD** | WF-01 blocking production workflow sends |

## WBI-P11

| Dimension | Value |
|-----------|-------|
| **Objective** | WhatsApp Calling ingress + VAI handoff (flag-off) |
| **Authorized scope** | `whatsapp/**` calling modules per handoff contract |
| **Forbidden** | Competing SIP/WebRTC stack in WBI |
| **Hard predecessors** | **SOFT:** **WBI-P4+** |
| **Foreign producers** | **VAI-02** VERIFIED for **production/RELEASE** calling enablement |
| **Owner parameters** | — |
| **Acceptance** | §P11 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD |
| **Autonomous merge** | Flag-off ingress + contract tests + CI + review |
| **HOLD** | VAI-02 for RELEASE calling; Meta eligibility external |

## WBI-P12

| Dimension | Value |
|-----------|-------|
| **Objective** | Billing metering + commercial hooks (no invented prices) |
| **Authorized scope** | `whatsapp/**` metering emitters; consume Billing APIs only |
| **Forbidden** | Stripe/catalog mutation; customer charge without BILL-03 + Pricebook OD |
| **Hard predecessors** | **WBI-P4**, **WBI-P5** |
| **Foreign producers** | **BILL-03**; Billing Pricebook |
| **Owner parameters** | Commercial OD candidates **open** (no numeric approval here) |
| **Acceptance** | §P12 |
| **Independent review** | **REQUIRED** |
| **Mandatory CI** | Exact-HEAD |
| **Autonomous merge** | Schema/design merge allowed; **emission HOLD** until BILL-03 + OD numbers |
| **HOLD** | BILL-03; unresolved commercial numeric ODs |

## WBI-P13

| Dimension | Value |
|-----------|-------|
| **Objective** | Integration + **repository** terminal certification |
| **Authorized scope** | `architecture/whatsapp/**`, verification harnesses, authority evidence |
| **Forbidden** | `PRODUCTION_VERIFIED` without evidence; claiming gated caps complete |
| **Hard predecessors** | **P3–P12** deliverables per contracts (**partial HOLD slices allowed**) |
| **Foreign producers** | As per gated capabilities in P7/P11/P12 |
| **Owner parameters** | Retention engineering behind params |
| **Acceptance** | §P13; full verification matrix |
| **Independent review** | **REQUIRED** (certification-weighted) |
| **Mandatory CI** | Exact-HEAD; `validate-module-registry.sh` |
| **Autonomous merge** | Documented HOLD list + repo cert PASS + CI + review |
| **HOLD** | Misrepresented production readiness |
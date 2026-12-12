# WBI — Per-phase acceptance contracts (P3–P13)

| Field | Value |
|-------|-------|
| **Canonical phases** | [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) |
| **Implementation** | **NOT AUTHORIZED** |
| **Autonomous merge** | **NOT AUTHORIZED** |

---

## WBI-P3 — Multi-tenant persistence

| # | Criterion | Evidence |
|---|-----------|----------|
| A3-1 | Migration from single `OrgWhatsAppConfig` with preflight duplicate detection | Migration integration |
| A3-2 | Unique partial index on active `phone_number_id` (P0-004) | DB constraint test |
| A3-3 | No cross-tenant phone collision routing (P0-009) | Negative routing test |
| A3-4 | `H-WBI-IDENT-v1` routing keys defined | Contract pin in PR |
| A3-5 | Tenancy + data migration review **PASS** | Review artifact |

---

## WBI-P4 — Security, gateway, entitlement

| # | Criterion | Evidence |
|---|-----------|----------|
| A4-1 | Meta verify GET without `phone_number_id` query (P0-027) | Integration test |
| A4-2 | HMAC fail-closed; durable accept before ACK (OD-006) | Integration test |
| A4-3 | `addon.whatsapp` enforced on WA APIs/workers (P0-006) | Guard tests |
| A4-4 | CC non-WA channels when WA disabled (OD-002) | Cross-channel test |
| A4-5 | `backend/.env.example` WA contract (P0-002); kill-switch matrix | Doc + tests |
| A4-6 | Security + tenancy review **PASS** | Review artifact |

**Gate:** Required before production Meta webhook subscription.

---

## WBI-P5 — Durable async messaging

| # | Criterion | Evidence |
|---|-----------|----------|
| A5-1 | Outbound Graph not synchronous in HTTP when async flag on | Integration test |
| A5-2 | `DISPATCH_UNCERTAIN` + reconcile (OD-007, P0-001) | Worker test |
| A5-3 | DLQ + operator replay RBAC + audit | Integration test |
| A5-4 | Duplicate webhook idempotent (P0-013) | Integration test |
| A5-5 | Multi-replica safe dispatch | Concurrency test |

---

## WBI-P6 — Meta lifecycle and Embedded Signup

| # | Criterion | Evidence |
|---|-----------|----------|
| A6-1 | OAuth / Embedded Signup state machine (mocked Graph) | Unit/integration |
| A6-2 | Webhook subscription uses **central gateway** URL only | Config assertion |
| A6-3 | Disconnect fail-closed outbound | Integration test |
| A6-4 | Coexistence status API | Contract test |
| A6-5 | **G-META-01** optional live evidence | Manual/nightly log |

---

## WBI-P7 — Communication Center + legacy + AI decouple

| # | Criterion | Evidence |
|---|-----------|----------|
| A7-1 | **CC-01** VERIFIED or projection remains **off** | CC evidence link |
| A7-2 | Projection reconciliation integration | Cross-module test |
| A7-3 | Legacy HTTP deprecation path (CC-05) | Characterization test |
| A7-4 | No second inbox FE route (OD-005) | Route inventory |
| A7-5 | `WhatsAppAi*` decoupled from CC quick paths (start) | Import scan |

---

## WBI-P8 — Master / Org admin UX

| # | Criterion | Evidence |
|---|-----------|----------|
| A8-1 | Quarantine ops UI (CAP-49 / WBI-TGT-051) | UI artifact |
| A8-2 | Uncertain dispatch console (CAP-50 / WBI-TGT-052) | UI artifact |
| A8-3 | `npm run i18n:check`; **9** locales for new keys | CI |
| A8-4 | P0-026 nav/i18n repoint | i18n diff |
| A8-5 | FEUX read cited in governance block | PR body |

---

## WBI-P9 — Templates, media, flows

| # | Criterion | Evidence |
|---|-----------|----------|
| A9-1 | Template Graph sync behind flag | Unit tests |
| A9-2 | Media fixtures CAP-29–31 | Fixture tests |
| A9-3 | Async media path | Worker test |
| A9-4 | **G-META-02** when sync enabled | Optional gate log |

---

## WBI-P10 — Deterministic automation

| # | Criterion | Evidence |
|---|-----------|----------|
| A10-1 | `automationMode=OFF` → no auto-send | Integration test |
| A10-2 | `WhatsAppDomainReadService` port for booking reads | Unit test |
| A10-3 | NOOP AI consumer; no LLM in WBI graph | Scan |
| A10-4 | **CC-02** or coordinated decoupling | Review sign-off |
| A10-5 | WF-01 hooks behind flag if producer pending | Flag doc |

---

## WBI-P11 — WhatsApp Calling / VAI

| # | Criterion | Evidence |
|---|-----------|----------|
| A11-1 | Calling ingress **flag-off** merge allowed | Feature flag default |
| A11-2 | No competing voice stack in WBI | Architecture review |
| A11-3 | **VAI-02** PROPOSED contract referenced; not claimed approved | Handoff register |
| A11-4 | Messaging paths independent if calling blocked | Integration test |

---

## WBI-P12 — Billing metering

| # | Criterion | Evidence |
|---|-----------|----------|
| A12-1 | Meter emit only after durable dispatch acceptance | Worker contract test |
| A12-2 | Uncertain dispatch not billed as delivered | Billing mock test |
| A12-3 | No Stripe/catalog writes from WBI | Code review |
| A12-4 | Commercial Owner parameters documented if open | Commercial register |
| A12-5 | BILL-03 coordination recorded | Cross-workstream row |

---

## WBI-P13 — Terminal certification

| # | Criterion | Evidence |
|---|-----------|----------|
| A13-1 | P0/CAP traceability updated to IMPLEMENTED or deferral | Matrix PR |
| A13-2 | VPS read-only audit or documented blocker | `PRODUCTION_BASELINE.md` |
| A13-3 | `validate-module-registry.sh` PASS | CI log |
| A13-4 | Independent certification **PASS** | Evidence doc |
| A13-5 | **CERTIFIED_REPOSITORY_SCOPE** — deploy **not** claimed | Ledger |

---

## WBI-RELEASE

| # | Criterion | Evidence |
|---|-----------|----------|
| AR-1 | Owner `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` | DSRG |
| AR-2 | CI gate on `REQUESTED_DEPLOY_SHA` | GitHub |
| AR-3 | Health URL + **G-META-03** webhook live | Operator attestation |

---

## Cross-phase minimum (every implementation PR)

1. `ARCHITECTURE_GOVERNANCE` per Architectur-Updates.mdc
2. Phase ID + OD + findings touched
3. Registry review — WhatsApp Business
4. Exact-head CI at merge SHA
5. Autonomous merge **DENIED** unless separate Owner admission
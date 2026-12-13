# WBI P2 — Security and compliance gate register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Phase** | P2 — plan (documentation only) |
| **Extends** | [`p1/SECURITY_COMPLIANCE_ARCHITECTURE.md`](../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md), [`WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md`](../WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md) |
| **Engineering targets** | [`architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — **not** certification |
| **Implementation** | **NOT AUTHORIZED** |

## 1. Purpose

Register **fail-closed invariants** and **negative tests** that must pass before each P2 phase may promote to production-facing enablement. A gate failure **holds** merge-to-release — no silent degrade to "best effort" routing or send.

## 2. Fail-closed invariants (binding for P2 implementation)

| Inv ID | Invariant | Violation response | Phase first enforced |
|--------|-----------|-------------------|---------------------|
| **INV-T1** | No webhook body processed without valid HMAC (when secret configured) | 401/403; no DB tenant writes | WBI-P4 |
| **INV-T2** | No inbound message attached to an org unless `phone_number_id` resolves to **exactly one** active registry row | Quarantine + metric; **no** `findFirst` guess | WBI-P4 (**P0-004/009**) |
| **INV-T3** | No outbound Graph send without org scope + entitlement + active connection | 403/422; audit log | WBI-P4 |
| **INV-T4** | No automated provider send when `automatedReplyMode` = OFF | Drop at policy layer | WBI-P10 |
| **INV-T5** | No LLM output on wire without future `AiReplyProvider` + policy pass | Blocked at port | WBI-P13 |
| **INV-T6** | No production webhook URL change while **G-DATA-004-01** duplicate set non-empty | **HOLD** deploy | WBI-P4 |
| **INV-T7** | Uncertain dispatch must not double-charge or double-send | Idempotent reconcile keys | WBI-P5 |
| **INV-T8** | Kill switch changes audit-logged | AuditService event | WBI-P4+ |
| **INV-T9** | Cross-tenant `providerMessageId` collision handled without wrong-org update | Isolate + alert | WBI-P5 |
| **INV-T10** | Webhook full payload retention ≤ Owner-approved schedule | Purge job | WBI-P4+ (operational) |

## 3. Security gates (promotion register)

| Gate ID | Preconditions | Negative tests (matrix IDs) | Blocks |
|---------|---------------|----------------------------|--------|
| **SEC-G-01** | Gateway merged; ingress flag default **off** | V-102, V-103, V-104 | Production ingress |
| **SEC-G-02** | Unique active `phone_number_id` enforced in DB | V-105, V-403 + **G-DATA-004-01** | Production Meta webhook |
| **SEC-G-03** | Entitlement on all send/admin paths | V-201, V-202 | Addon commercial launch |
| **SEC-G-04** | Verify token not read from plaintext column in prod path | Secret store integration test | Webhook verify cutover |
| **SEC-G-05** | Operator replay / DLQ behind `communication.admin` | IAM negative on replay API | Phase 3 DLQ UI |
| **SEC-G-06** | Erasure workflow designed (may be partial implement) | **PROPOSED** compliance suite | `PRODUCTION_VERIFIED` legal sign-off |
| **SEC-G-07** | Edge rate limiting documented | VPS read-only attestation | High-traffic prod |

## 4. Negative test catalog (must fail correctly)

| Neg ID | Attack / misuse | Expected system behavior | Test ref |
|--------|-----------------|-------------------------|----------|
| **NEG-01** | Forged webhook signature | Reject; no tenant row | V-102 |
| **NEG-02** | Replay same `externalEventId` | Second insert no-op or explicit handled state | V-107 |
| **NEG-03** | `phone_number_id` belonging to org A sent while session is org B | No write to org B | V-402 |
| **NEG-04** | Duplicate `phone_number_id` on two active orgs | Quarantine only | V-105 |
| **NEG-05** | Send with `addon.whatsapp` disabled | HTTP deny | V-201 |
| **NEG-06** | JWT without `communication:manage` on connect | 403 | IAM spec (to add) |
| **NEG-07** | Auto-reply path with automation OFF | Zero provider sends | V-601 |
| **NEG-08** | Sensitive intent regex (LEGAL/GDPR) | Human handover; no auto content | Policy unit tests |
| **NEG-09** | DLQ replay without admin role | 403 | SEC-G-05 |
| **NEG-10** | Global env token used to impersonate tenant inbound | Reject routing (target: PARAM-008 disabled) | Provider unit |

## 5. Compliance gates (engineering targets)

| Gate ID | Topic | P0 gap | P2 exit criteria |
|---------|-------|--------|------------------|
| **CMP-G-01** | Processor/sub-processor (Meta) | Documented in P1 | Owner legal review recorded **outside** repo |
| **CMP-G-02** | Erasure orchestration | Missing | Workflow spec + at least one integration test path |
| **CMP-G-03** | Retention on `WhatsAppWebhookEvent.payload` | P0-031 | Job + WBI-PARAM-002 |
| **CMP-G-04** | Consent audit immutability | Partial | Assert on connect/consent APIs |
| **CMP-G-05** | TDDDG | N/A delta for WA | No extra cookie layer |

## 6. Phase gate summary

```text
WBI-P4 ──SEC-G-01,02,04──► prod webhook (with Meta register)
WBI-P4 ──SEC-G-03──────────► commercial enforcement
WBI-P5 ──SEC-G-05, INV-T7──► worker production drain
WBI-P3 ──SEC-G-02──────────► migration on prod
WBI-P7 ──projection IAM────► CC default-on (Owner)
WBI-P10 ──INV-T4────────────► automation defaults
WBI-P6 ──Meta live gates───► ES / templates (test then pilot)
WBI-P13 ──INV-T5────────────► optional AI bind
```

## 7. WBI-P0-004 / P0-009 explicit hold

| Condition | Register action |
|-----------|-----------------|
| Any open **REPO_VERIFIED** collision in production data | **SEC-G-02** = FAIL; **INV-T6** enforced |
| CI missing V-105/V-403 on release branch | **SEC-G-02** = FAIL |

## 8. Evidence

| Gate pass | Record in |
|-----------|-----------|
| SEC-G-* bundle | `architecture/whatsapp/evidence/WBI_P2_SECURITY_GATE_<phase>_<date>.md` |
| VPS read-only | `evidence/PRODUCTION_BASELINE.md` |

## 9. Implementation authorization

Security controls are implemented in code only after Owner-admitted P2 execution; this register does **not** grant merge or deploy authority.
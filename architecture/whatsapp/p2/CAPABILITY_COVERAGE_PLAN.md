# WBI P2 — Capability Coverage Plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Status** | `CANDIDATE` — **not admitted** until Owner pins plan SHA |
| **Implementation** | **NOT AUTHORIZED** |
| **Capabilities** | **50** ([`WBI_CAPABILITY_COVERAGE_MATRIX.md`](../WBI_CAPABILITY_COVERAGE_MATRIX.md)) |
| **P0 baseline status** | IMPLEMENTED 11 · PARTIAL 21 · MISSING 9 · DEFECTIVE 3 · LEGACY 2 · UNVERIFIED 2 · N/A 2 |
| **Phase model** | [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §2 |

## 1. Coverage rule

A capability row moves to **IMPLEMENTED** (P2 target) only when:

1. P0 gap findings for that capability are **CLOSED** per [`FINDINGS_CLOSURE_PLAN.md`](FINDINGS_CLOSURE_PLAN.md).
2. Acceptance scenarios in [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) pass in CI or gated live jobs.
3. **NOT_APPLICABLE** and **LEGACY** rows follow explicit sunset or out-of-scope attestation — not upgraded to IMPLEMENTED by accident.

**Production suitability** remains **distinct** from IMPLEMENTED until `PRODUCTION_VERIFIED` per `AGENTS.md`.

## 2. Phase assignment — CAP-01 … CAP-50

| ID | Capability (short) | P0 status | **P2 phase** | Target end state | Primary P1 contract |
|----|-------------------|-----------|--------------|------------------|---------------------|
| CAP-01 | Platform Meta app admin | PARTIAL | **WBI-P6** | IMPLEMENTED (ops surfaces) | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md` |
| CAP-02 | Org admin UI in CC | PARTIAL | **WBI-P7** | IMPLEMENTED | `p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md` |
| CAP-03 | Tenant-owned credentials | PARTIAL | **WBI-P6** | IMPLEMENTED | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md` |
| CAP-04 | Platform shared credentials | DEFECTIVE | **WBI-P4** | REMOVED or Master-only break-glass | `p1/SECURITY_COMPLIANCE_ARCHITECTURE.md` §2 T3 |
| CAP-05 | Multiple numbers per org | MISSING | **WBI-P3** | IMPLEMENTED | `p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md`; OD-WBI-001 |
| CAP-06 | WABA lifecycle | PARTIAL | **WBI-P6** | IMPLEMENTED | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md` |
| CAP-07 | Embedded Signup onboarding | MISSING | **WBI-P6** | IMPLEMENTED | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md`; G-META-01 |
| CAP-08 | Self-service offboarding | PARTIAL | **WBI-P3** | IMPLEMENTED | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md` §disconnect |
| CAP-09 | Tenant isolation — data rows | IMPLEMENTED | **WBI-P4** (regression) | IMPLEMENTED maintained | `p1/VERIFICATION_ACCEPTANCE_CONTRACT.md` §8 |
| CAP-10 | Tenant isolation — credentials | DEFECTIVE | **WBI-P4** | IMPLEMENTED | `p1/SECURITY_COMPLIANCE_ARCHITECTURE.md` §2 T3 |
| CAP-11 | Tenant isolation — webhook routing | DEFECTIVE | **WBI-P4** → **WBI-P3** | IMPLEMENTED | `p1/WEBHOOK_GATEWAY_CONTRACT.md` |
| CAP-12 | Tenant isolation — media blobs | PARTIAL | **WBI-P7** | IMPLEMENTED | `p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md` |
| CAP-13 | RBAC operator APIs | IMPLEMENTED | **WBI-P4** (harmonize) | IMPLEMENTED maintained | `p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md` |
| CAP-14 | Commercial `addon.whatsapp` | MISSING | **WBI-P4** | IMPLEMENTED | `p1/BILLING_USAGE_CONTRACT.md` |
| CAP-15 | Inbound customer messages | IMPLEMENTED | **WBI-P4** (gateway) | IMPLEMENTED maintained | `p1/WEBHOOK_GATEWAY_CONTRACT.md` |
| CAP-16 | Outbound agent text | IMPLEMENTED | **WBI-P5** (async) | IMPLEMENTED maintained | `p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md` |
| CAP-17 | Outbound template messages | PARTIAL | **WBI-P6** | IMPLEMENTED | `p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md` |
| CAP-18 | Delivery status updates | PARTIAL | **WBI-P5** | IMPLEMENTED | `p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md` |
| CAP-19 | Read receipts | PARTIAL | **WBI-P6** | IMPLEMENTED or documented optional | `p1/VERIFICATION_ACCEPTANCE_CONTRACT.md` §7 |
| CAP-20 | Unified CC inbox | PARTIAL | **WBI-P7** | IMPLEMENTED | `p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md` |
| CAP-21 | Conversation assignment | PARTIAL | **WBI-P3** → **WBI-P7** | IMPLEMENTED | `p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md` |
| CAP-22 | Human-operated messaging | IMPLEMENTED | **WBI-P7** | IMPLEMENTED maintained | `p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md` |
| CAP-23 | Rule-based automations w/o AI | PARTIAL | **WBI-P10** | IMPLEMENTED | `p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` §4.7–4.8 |
| CAP-24 | Regex auto-reply modes | PARTIAL | **WBI-P10** | IMPLEMENTED (renamed surfaces) | `p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` §4.1 |
| CAP-25 | AI-disabled independence | PARTIAL | **WBI-P10** | IMPLEMENTED | G-OD-004; OFF path tests |
| CAP-26 | Org template CRUD drafts | IMPLEMENTED | **WBI-P6** (retain) | IMPLEMENTED maintained | `p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md` |
| CAP-27 | Meta template approval workflow | PARTIAL | **WBI-P6** | IMPLEMENTED | G-META-02 |
| CAP-28 | WhatsApp Flows | MISSING | **WBI-P6+** (optional) | IMPLEMENTED or **DEFERRED** Owner record | `p1/MIGRATION_CUTOVER_STRATEGY.md` §9 |
| CAP-29 | Interactive messages | MISSING | **WBI-P6** | IMPLEMENTED | `p1/META_PROVIDER_CONTRACT.md` |
| CAP-30 | Attachments image/document | IMPLEMENTED | **WBI-P4** (regression) | IMPLEMENTED maintained | `p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md` |
| CAP-31 | Voice notes | UNVERIFIED | **WBI-P6** | IMPLEMENTED or explicit UNVERIFIED close | Parse fixtures |
| CAP-32 | WhatsApp Calling | N/A | **WBI-P13+** (VAI) | WBI-TGT-054; VAI handoff only | `p1/WHATSAPP_CALLING_VAI_HANDOFF.md` |
| CAP-33 | Consent / opt-out | IMPLEMENTED | **WBI-P4**–**WBI-P5** (regression) | IMPLEMENTED maintained | `p1/SECURITY_COMPLIANCE_ARCHITECTURE.md` §3.1 |
| CAP-34 | Messaging policy | PARTIAL | **WBI-P10** | IMPLEMENTED | WBI-P0-028 closure |
| CAP-35 | Proactive reminders | PARTIAL | **WBI-P5** + **WBI-P10** | IMPLEMENTED | Workers + hooks |
| CAP-36 | Usage metering for billing | MISSING | **WBI-P12** (dispatch evidence **WBI-P5**) | IMPLEMENTED | `p1/BILLING_USAGE_CONTRACT.md` §3; WBI-OD-COMM-005 |
| CAP-37 | Audit trail | PARTIAL | **WBI-P5** | IMPLEMENTED | `p1/SECURITY_COMPLIANCE_ARCHITECTURE.md` §5 |
| CAP-38 | Observability / health | PARTIAL | **WBI-P5** | IMPLEMENTED | CC-03 backlog integration |
| CAP-39 | Webhook signature verification | IMPLEMENTED | **WBI-P4** | IMPLEMENTED maintained | `p1/WEBHOOK_GATEWAY_CONTRACT.md` |
| CAP-40 | Webhook idempotency / replay | PARTIAL | **WBI-P4** + **WBI-P5** | IMPLEMENTED | WBI-TGT-051 quarantine replay |
| CAP-41 | Async dispatch / retry | MISSING | **WBI-P5** | IMPLEMENTED | OD-WBI-007 |
| CAP-42 | Provider-neutral future AI interface | MISSING | **WBI-P13** | IMPLEMENTED (NOOP default) | `p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` §5 |
| CAP-43 | Booking facts without Rental DI | IMPLEMENTED | **WBI-P10** (extend port) | IMPLEMENTED maintained | Port tests |
| CAP-44 | Document bundle without Rental DI | IMPLEMENTED | **WBI-P10** (regression) | IMPLEMENTED maintained | Port tests |
| CAP-45 | Legacy org WhatsApp HTTP | LEGACY | **WBI-P7** | **DEPRECATED** → sunset | `p1/MIGRATION_CUTOVER_STRATEGY.md` §7c |
| CAP-46 | Legacy URL redirect | LEGACY | **WBI-P7** | IMPLEMENTED redirect maintained | Same |
| CAP-47 | Sandbox / test number | UNVERIFIED | **WBI-P6** | UNVERIFIED → IMPLEMENTED in gated job | G-META-01 |
| CAP-48 | App Review / Advanced Access | N/A | **WBI-P6** | NOT_APPLICABLE in repo; **EXTERNAL** gate | G-META-04; Owner attestation |
| CAP-49 | Central webhook ingress gateway | MISSING | **WBI-P4** | IMPLEMENTED | `p1/WEBHOOK_GATEWAY_CONTRACT.md` |
| CAP-50 | Dispatch reconciliation | PARTIAL | **WBI-P5** | IMPLEMENTED | WBI-TGT-052; G-OD-007 |

## 3. Additional targets (WBI-TGT-051 … 055)

| ID | Capability | Phase | Notes |
|----|------------|-------|-------|
| WBI-TGT-051 | Central webhook quarantine operator workflow | **WBI-P4** | Extends CAP-40/CAP-49 |
| WBI-TGT-052 | Outbound uncertain-state reconcile console | **WBI-P5** | Extends CAP-50 |
| WBI-TGT-053 | Meta Business App Coexistence status surfacing | **WBI-P6** | OD-WBI-003 readiness |
| WBI-TGT-054 | WhatsApp Calling → VAI handoff | **WBI-P13+** | Does not block WBI-P4–WBI-P6 messaging |
| WBI-TGT-055 | Future AI consumer port (`WhatsAppAiConsumerPort` logical) | **WBI-P13** | NOOP binding; **AI-02 must not block** |

## 4. Phase workload summary

| Phase | MISSING → target | DEFECTIVE → target | PARTIAL → target | Maintain IMPLEMENTED |
|-------|------------------|--------------------|--------------------|----------------------|
| WBI-P4 | CAP-49 | CAP-04, 10, 11 | CAP-15, 30, 40 | CAP-09, 39 |
| WBI-P4 | CAP-14, 36 | — | CAP-13, 33 | — |
| WBI-P5 | CAP-41 | — | CAP-16–18, 35, 37, 38, 50 | CAP-33 |
| WBI-P3 | CAP-05 | — | CAP-06, 08, 21 | — |
| WBI-P7 | — | — | CAP-02, 12, 20, 21 | CAP-22; sunset CAP-45 |
| WBI-P10 | — | — | CAP-23–25, 34, 35 | CAP-43, 44 |
| WBI-P6 | CAP-07, 29 | — | CAP-01, 03, 06, 17, 19, 27, 31, 47 | CAP-26 |
| WBI-P13 | CAP-42 | — | — | WBI-TGT-055 |

## 5. Traceability

- Findings: [`FINDINGS_CLOSURE_PLAN.md`](FINDINGS_CLOSURE_PLAN.md)
- Full RTM: [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md)
- AI: [`AI_COUPLING_MIGRATION_PLAN.md`](AI_COUPLING_MIGRATION_PLAN.md)
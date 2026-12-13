# WBI P2 — Requirements Traceability Matrix

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Status** | `CANDIDATE` — **not admitted** until Owner pins plan SHA |
| **Implementation** | **NOT AUTHORIZED** |
| **Registered sets** | **7** Owner decisions · **36** P0 findings · **50** capabilities · **5** additional targets (WBI-TGT-051–055) |
| **Row count** | **98** requirement IDs (excludes P2 plan meta) |

## Column legend

| Column | Meaning |
|--------|---------|
| **Req ID** | Stable traceability identifier |
| **Source** | Origin register or decision |
| **Phase** | P2 execution phase ([`MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §2) |
| **Component** | Primary runtime or doc surface |
| **Acceptance** | Pass/fail criteria when implemented |
| **Evidence** | Key P1 contract anchor (detailed tests listed at implementation) |
| **Gate** | Verification gate ([`VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md)) |

## Key P1 contract references (authoritative for acceptance)

| Artifact | Role |
|----------|------|
| [`p1/TARGET_ARCHITECTURE.md`](../p1/TARGET_ARCHITECTURE.md) | P1 index and layer map |
| [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) | Phasing, cutover, rollback |
| [`p1/WEBHOOK_GATEWAY_CONTRACT.md`](../p1/WEBHOOK_GATEWAY_CONTRACT.md) | OD-WBI-006 ingress |
| [`p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md`](../p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md) | OD-WBI-007 dispatch |
| [`p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md`](../p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md) | OD-WBI-002 |
| [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md) | `addon.whatsapp` + metering |
| [`p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md`](../p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md) | OD-WBI-003 custody |
| [`p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md`](../p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md) | OD-WBI-005 |
| [`p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](../p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) | OD-WBI-004 |
| [`p1/SECURITY_COMPLIANCE_ARCHITECTURE.md`](../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md) | Tenancy, secrets, retention |
| [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) | CI vs live Meta gates |
| [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) | **7/7** binding ODs |

---

## Part A — Owner decisions (OD-WBI-001 … 007)

| Req ID | Source | Phase | Component | Acceptance | Evidence | Gate |
|--------|--------|-------|-----------|------------|----------|------|
| OD-WBI-001 | Owner register | WBI-P3 | Multi-number schema + routing | Globally unique active `phone_number_id`; deterministic tenant resolution; migration from single config | `p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md`; `p1/MIGRATION_CUTOVER_STRATEGY.md` §6 | G-OD-001 |
| OD-WBI-002 | Owner register | WBI-P4 | Entitlement guards + RBAC | `addon.whatsapp` runtime enforcement; CC channels independent when WA disabled | `p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md`; `p1/BILLING_USAGE_CONTRACT.md` | G-OD-002 |
| OD-WBI-003 | Owner register | WBI-P4+WBI-P6 | Meta provider + onboarding | Direct Cloud API; Embedded Signup; template Graph sync readiness | `p1/META_PROVIDER_CONTRACT.md`; `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md` | G-META-01; G-META-02 |
| OD-WBI-004 | Owner register | WBI-P7+WBI-P10 | Automation policy + AI ports | Manual-first OFF default; decoupled non-AI ops; NOOP AI providers — **AI-02 non-blocking** | `p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | G-OD-004 |
| OD-WBI-005 | Owner register | WBI-P7 | CC projection + legacy sunset | B→A projection; single inbox authority; controlled dual-write forbidden | `p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md` | G-OD-005 |
| OD-WBI-006 | Owner register | WBI-P4 | Central webhook gateway | Meta verify + HMAC; quarantine; no caller-supplied org routing | `p1/WEBHOOK_GATEWAY_CONTRACT.md` | G-OD-006 |
| OD-WBI-007 | Owner register | WBI-P5 | Async messaging infrastructure | Outbox/workers; reconcile uncertain dispatch; operator replay | `p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md` | G-OD-007 |

---

## Part B — P0 findings (WBI-P0-001 … WBI-P0-036)

| Req ID | Source | Phase | Component | Acceptance | Evidence | Gate |
|--------|--------|-------|-----------|------------|----------|------|
| WBI-P0-001 | P0 findings register | WBI-P5 | whatsapp dispatch/outbox | providerMessageId or DISPATCH_UNCERTAIN | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| WBI-P0-002 | P0 findings register | WBI-P4 | backend/.env.example | WA env contract documented | p1/MIGRATION_CUTOVER_STRATEGY.md §3 | G-CI-WA |
| WBI-P0-003 | P0 findings register | WBI-P4 | whatsapp-webhook.controller | GET verify without phone_number_id query | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| WBI-P0-004 | P0 findings register | WBI-P3→WBI-P4 | schema + webhook routing | unique active phone_number_id | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 T2 | G-OD-001 |
| WBI-P0-005 | P0 findings register | WBI-P5 | workers/outbox | async WA pipeline exists | p1/MIGRATION_CUTOVER_STRATEGY.md §5 | G-OD-007 |
| WBI-P0-006 | P0 findings register | WBI-P4 | entitlement route guards | addon.whatsapp enforced on APIs | p1/BILLING_USAGE_CONTRACT.md §2 | G-OD-002 |
| WBI-P0-007 | P0 findings register | WBI-P6 | Embedded Signup | self-service Meta onboarding | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-META-01 |
| WBI-P0-008 | P0 findings register | WBI-P3 | Prisma multi-number | multi-WABA/number model shipped | p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md | G-OD-001 |
| WBI-P0-009 | P0 findings register | WBI-P3→WBI-P4 | webhook isolation | no cross-tenant phone collision | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| WBI-P0-010 | P0 findings register | WBI-P6 | provider parse | audio/video/sticker/interactive types | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §4 | G-CI-WA |
| WBI-P0-011 | P0 findings register | WBI-P6 | provider module | accurate Cloud vs stub docs | p1/META_PROVIDER_CONTRACT.md | G-CI-WA |
| WBI-P0-012 | P0 findings register | WBI-P6 | template Graph sync | Meta template approval path | p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md | G-META-02 |
| WBI-P0-013 | P0 findings register | WBI-P4+WBI-P5 | webhook DLQ/replay | failed events replayable | p1/MIGRATION_CUTOVER_STRATEGY.md §5.4 | G-OD-007 |
| WBI-P0-014 | P0 findings register | WBI-P5 | webhook idempotency | P2002 triggers retry job | p1/MIGRATION_CUTOVER_STRATEGY.md §5.3 | G-OD-007 |
| WBI-P0-015 | P0 findings register | WBI-P5 | dispatch path | HTTP handlers non-blocking | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| WBI-P0-016 | P0 findings register | WBI-P5 | reconcile + ops UI | automated reconcile job | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §6 | G-OD-007 |
| WBI-P0-017 | P0 findings register | WBI-P10 | automation hooks | wired or WF-admitted deferral | p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md | G-CI-WA |
| WBI-P0-018 | P0 findings register | WBI-P4 | platform-integrations UX | simulate scope copy correct | p1/MASTER_ORG_ADMIN_UX_CONTRACT.md | G-CI-WA |
| WBI-P0-019 | P0 findings register | WBI-P4 | credential resolver | no tenant/global credential blur | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 T3 | G-OD-006 |
| WBI-P0-020 | P0 findings register | WBI-P4 | webhook verify token | not plaintext at rest | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §5 | G-OD-006 |
| WBI-P0-021 | P0 findings register | WBI-P4 | provider status enums | lifecycle enums used consistently | p1/MIGRATION_CUTOVER_STRATEGY.md §3 | G-CI-WA |
| WBI-P0-022 | P0 findings register | WBI-P4 | RBAC connect vs inbox | least-privilege documented + enforced | p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md | G-OD-002 |
| WBI-P0-023 | P0 findings register | WBI-P4 | reminder routes | communication permission pattern | p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md | G-OD-002 |
| WBI-P0-024 | P0 findings register | WBI-P10 | booking operational port | no direct prisma.booking in WA | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.13 | G-OD-004 |
| WBI-P0-025 | P0 findings register | WBI-P10 | quick-actions + CC executor | no WhatsAppAi* dependency for ops | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.14 | G-OD-004 |
| WBI-P0-026 | P0 findings register | WBI-P7+WBI-P10 | FEUX whatsapp + CC | nine-locale coverage | p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md | i18n:check |
| WBI-P0-027 | P0 findings register | WBI-P4 | webhook tests | GET verify matrix includes no phone_number_id | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §4 | G-OD-006 |
| WBI-P0-028 | P0 findings register | WBI-P10 | message policy | 24h service window aligned | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §3.1 | G-CI-WA |
| WBI-P0-029 | P0 findings register | WBI-P6 | markRead | used or explicitly optional | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §7 | G-CI-WA |
| WBI-P0-030 | P0 findings register | WBI-P4 | webhook ACK | durable accept before Meta 200 | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 T7 | G-OD-006 |
| WBI-P0-031 | P0 findings register | WBI-P4 | webhook payload store | retention policy implemented | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §3.2 | G-CI-WA |
| WBI-P0-032 | P0 findings register | WBI-P7 | legacy HTTP shim | tenant-scoped idempotency | p1/MIGRATION_CUTOVER_STRATEGY.md §7 | G-OD-005 |
| WBI-P0-033 | P0 findings register | WBI-P4 | platform integrations metrics | CONNECTED vs CONFIGURED fixed | p1/MIGRATION_CUTOVER_STRATEGY.md §3 | G-CI-WA |
| WBI-P0-034 | P0 findings register | WBI-P5 | provider message IDs | cross-tenant collision prevented | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 | G-CI-WA |
| WBI-P0-035 | P0 findings register | WBI-P10 | permission bridge | ai-assistant bridge resolved | p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md | G-OD-004 |
| WBI-P0-036 | P0 findings register | WBI-P6 | provider unit tests | Graph HTTP contract mocked | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §5 | G-CI-WA |

---

## Part C — Capabilities (CAP-01 … CAP-50)

| Req ID | Source | Phase | Component | Acceptance | Evidence | Gate |
|--------|--------|-------|-----------|------------|----------|------|
| CAP-01 | Capability matrix | WBI-P6 | Master/org Meta admin UI | platform Meta ops surfaces | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-META-01 |
| CAP-02 | Capability matrix | WBI-P7 | CC settings channels | org WA admin in CC | p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md | G-OD-005 |
| CAP-03 | Capability matrix | WBI-P6 | per-org credential custody | tenant-owned tokens | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-META-01 |
| CAP-04 | Capability matrix | WBI-P4 | remove global fallback | no defective shared credential path | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 T3 | G-OD-006 |
| CAP-05 | Capability matrix | WBI-P3 | multi-number tables | multiple numbers per org | p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md | G-OD-001 |
| CAP-06 | Capability matrix | WBI-P6 | connect/disconnect + OAuth | WABA lifecycle complete | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-META-01 |
| CAP-07 | Capability matrix | WBI-P6 | Embedded Signup | self-service onboarding | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-META-01 |
| CAP-08 | Capability matrix | WBI-P3 | disconnect lifecycle | self-service offboarding | p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md | G-OD-001 |
| CAP-09 | Capability matrix | WBI-P4 | org-scoped rows | tenant data isolation maintained | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §8 | G-CI-WA |
| CAP-10 | Capability matrix | WBI-P4 | credential isolation | per-tenant credential boundary | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §2 T3 | G-OD-006 |
| CAP-11 | Capability matrix | WBI-P3→WBI-P4 | webhook routing | deterministic phone→org | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| CAP-12 | Capability matrix | WBI-P7 | media ingest | tenant-scoped media blobs | p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md | G-OD-005 |
| CAP-13 | Capability matrix | WBI-P4 | communication RBAC | operator APIs guarded | p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md | G-OD-002 |
| CAP-14 | Capability matrix | WBI-P4 | entitlement guard | addon.whatsapp on mutations | p1/BILLING_USAGE_CONTRACT.md | G-OD-002 |
| CAP-15 | Capability matrix | WBI-P4 | inbound webhook | customer messages ingested | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| CAP-16 | Capability matrix | WBI-P5 | agent text send | 24h window outbound works async | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| CAP-17 | Capability matrix | WBI-P6 | template send + sync | templates beyond local drafts | p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md | G-META-02 |
| CAP-18 | Capability matrix | WBI-P5 | status webhooks | delivery states reconciled | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| CAP-19 | Capability matrix | WBI-P6 | read receipts | read status + optional markRead | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §7 | G-CI-WA |
| CAP-20 | Capability matrix | WBI-P7 | CC unified inbox | projection canonical default | p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md | G-OD-005 |
| CAP-21 | Capability matrix | WBI-P3→WBI-P7 | assignment fields | per-number assignment UX | p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md | G-OD-001 |
| CAP-22 | Capability matrix | WBI-P7 | CC reply path | human-operated messaging | p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md | G-OD-005 |
| CAP-23 | Capability matrix | WBI-P10 | automation hooks | rule-based without LLM | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.7 | G-OD-004 |
| CAP-24 | Capability matrix | WBI-P10 | regex auto-reply | renamed automation surfaces | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.1 | G-OD-004 |
| CAP-25 | Capability matrix | WBI-P10 | OFF mode path | channel works AI/LLM-free | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md | G-OD-004 |
| CAP-26 | Capability matrix | WBI-P6 | local template CRUD | draft templates retained | p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md | G-CI-WA |
| CAP-27 | Capability matrix | WBI-P6 | Meta template workflow | Graph approval sync | p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md | G-META-02 |
| CAP-28 | Capability matrix | WBI-P6+ | WhatsApp Flows | optional future or Owner defer | p1/MIGRATION_CUTOVER_STRATEGY.md §9 | G-META-02 |
| CAP-29 | Capability matrix | WBI-P6 | interactive parse/send | buttons/lists supported | p1/META_PROVIDER_CONTRACT.md | G-CI-WA |
| CAP-30 | Capability matrix | WBI-P4 | media attach | inbound/outbound media maintained | p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md | G-CI-WA |
| CAP-31 | Capability matrix | WBI-P6 | voice notes | handled or evidence closes gap | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §4 | G-CI-WA |
| CAP-32 | Capability matrix | WBI-P13+ | VAI calling handoff | messaging N/A; handoff only | p1/WHATSAPP_CALLING_VAI_HANDOFF.md | VAI-02 |
| CAP-33 | Capability matrix | WBI-P4→WBI-P5 | consent service | opt-in/out on all sends | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §3.1 | G-CI-WA |
| CAP-34 | Capability matrix | WBI-P10 | message policy | full Meta window policy | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §3.1 | G-CI-WA |
| CAP-35 | Capability matrix | WBI-P5+WBI-P10 | reminders | proactive templates via workers | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| CAP-36 | Capability matrix | WBI-P5→WBI-P12 | billing metering | confirmed billable events emitted | p1/BILLING_USAGE_CONTRACT.md §3; WBI-OD-COMM-005 | G-OD-002; BILL-03 |
| CAP-37 | Capability matrix | WBI-P5 | audit trail | send/consent/automation audited | p1/SECURITY_COMPLIANCE_ARCHITECTURE.md §5 | G-CI-WA |
| CAP-38 | Capability matrix | WBI-P5 | operational health | dashboards/backlog integrated | p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md CC-03 | G-CI-WA |
| CAP-39 | Capability matrix | WBI-P4 | HMAC verify | signature verification maintained | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| CAP-40 | Capability matrix | WBI-P4+WBI-P5 | idempotency + replay | dedupe + operator replay | p1/MIGRATION_CUTOVER_STRATEGY.md §5.3–5.4 | G-OD-007 |
| CAP-41 | Capability matrix | WBI-P5 | BullMQ/outbox | async dispatch pipeline | p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md | G-OD-007 |
| CAP-42 | Capability matrix | WBI-P13 | AI provider ports | NOOP default interfaces | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §5 | G-OD-004 |
| CAP-43 | Capability matrix | WBI-P10 | booking read port | operational read without Rental DI | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.16 | G-CI-WA |
| CAP-44 | Capability matrix | WBI-P10 | document bundle port | bundle via Core port | p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md §4.16 | G-CI-WA |
| CAP-45 | Capability matrix | WBI-P7 | legacy HTTP | deprecated + sunset | p1/MIGRATION_CUTOVER_STRATEGY.md §7c | G-OD-005 |
| CAP-46 | Capability matrix | WBI-P7 | legacy URL redirect | redirect to CC maintained | p1/MIGRATION_CUTOVER_STRATEGY.md §7 | G-OD-005 |
| CAP-47 | Capability matrix | WBI-P6 | Meta sandbox | test number verified in gated job | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md G-META-01 | G-META-01 |
| CAP-48 | Capability matrix | WBI-P6 | App Review | external Owner attestation — not repo IMPLEMENTED | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md | G-META-04 |
| CAP-49 | Capability matrix | WBI-P4 | central gateway | CAP-49 ingress live | p1/WEBHOOK_GATEWAY_CONTRACT.md | G-OD-006 |
| CAP-50 | Capability matrix | WBI-P5 | dispatch reconcile | uncertain state reconciled | p1/VERIFICATION_ACCEPTANCE_CONTRACT.md §6 | G-OD-007 |

---

## Part D — Additional targets (WBI-TGT-051 … 055)

| Req ID | Source | Phase | Component | Acceptance | Evidence | Gate |
|--------|--------|-------|-----------|------------|----------|------|
| WBI-TGT-051 | WBI_P1_COMPLETION_EVIDENCE | WBI-P4 | gateway quarantine ops | operator workflow for unknown webhook events | `p1/WEBHOOK_GATEWAY_CONTRACT.md`; WBI-TGT-051 | G-OD-006 |
| WBI-TGT-052 | WBI_P1_COMPLETION_EVIDENCE | WBI-P5 | reconcile console | UI/API for DISPATCH_UNCERTAIN | `p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md`; CAP-50 | G-OD-007 |
| WBI-TGT-053 | WBI_P1_COMPLETION_EVIDENCE | WBI-P6 | coexistence status | Business App Coexistence surfaced in admin | `p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md`; Meta research | G-META-01 |
| WBI-TGT-054 | WBI_P1_COMPLETION_EVIDENCE | WBI-P13+ | calling → VAI | provider ingress handoff; not blocking WBI-P4–7 | `p1/WHATSAPP_CALLING_VAI_HANDOFF.md` | VAI-02 |
| WBI-TGT-055 | WBI_P1_COMPLETION_EVIDENCE | WBI-P13 | WhatsAppAiConsumerPort | logical consumer port + NOOP; **AI-02 non-blocking** | `p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` §5 | G-OD-004 |

---

## Part E — Gate catalog (summary)

| Gate | Description |
|------|-------------|
| **G-CI-WA** | Default mocked Meta + org-scope tests on `whatsapp/` changes |
| **G-OD-001** … **G-OD-007** | Per-OD minimum acceptance (`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md` §6) |
| **G-META-01** … **G-META-04** | Live Meta / external gates (`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md` §5) |
| **G-PROD-CUTOVER** | [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §12 + DSRG Owner deploy |
| **i18n:check** | Nine-locale structural guard (`frontend` npm script) |

---

## Related P2 plans

- [`FINDINGS_CLOSURE_PLAN.md`](FINDINGS_CLOSURE_PLAN.md)
- [`CAPABILITY_COVERAGE_PLAN.md`](CAPABILITY_COVERAGE_PLAN.md)
- [`AI_COUPLING_MIGRATION_PLAN.md`](AI_COUPLING_MIGRATION_PLAN.md)


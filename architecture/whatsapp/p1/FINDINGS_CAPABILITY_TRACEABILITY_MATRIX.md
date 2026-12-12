# WBI P1 — Findings and Capability Traceability Matrix

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Sources** | [`WBI_P0_FINDINGS_REGISTER.md`](../WBI_P0_FINDINGS_REGISTER.md), [`WBI_CAPABILITY_COVERAGE_MATRIX.md`](../WBI_CAPABILITY_COVERAGE_MATRIX.md) |
| **Target docs** | `architecture/whatsapp/p1/*.md` |

**Column legend:** **Primary P1 artifact** + **section** anchor for implementation and acceptance traceability.

---

## Part A — P0 findings (WBI-P0-001 … WBI-P0-036)

| ID | Area | Primary P1 artifact | Section |
|----|------|---------------------|---------|
| WBI-P0-001 | Outbound | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §6 OD-007; §7 CAP-50 |
| WBI-P0-002 | Ops | `MIGRATION_CUTOVER_STRATEGY.md` | §3 Phase 1 hardening |
| WBI-P0-003 | Webhooks | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T1; §4 gateway kill switch |
| WBI-P0-004 | Tenancy | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T2 |
| WBI-P0-005 | Reliability | `MIGRATION_CUTOVER_STRATEGY.md` | §5 Phase 3 resilient dispatch |
| WBI-P0-006 | Billing | `BILLING_USAGE_CONTRACT.md` | §2 entitlement consumption |
| WBI-P0-007 | Onboarding | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Phase 7 Meta depth |
| WBI-P0-008 | Multi-number | `MIGRATION_CUTOVER_STRATEGY.md` | §6 Phase 4 multi-number |
| WBI-P0-009 | Webhooks | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T2 |
| WBI-P0-010 | Inbound | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 mocked Meta parse |
| WBI-P0-011 | Provider | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 hygiene / docs accuracy |
| WBI-P0-012 | Templates | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Phase 7 |
| WBI-P0-013 | Webhooks | `MIGRATION_CUTOVER_STRATEGY.md` | §5.4 DLQ / replay |
| WBI-P0-014 | Webhooks | `MIGRATION_CUTOVER_STRATEGY.md` | §5.3 idempotency |
| WBI-P0-015 | Outbound | `MIGRATION_CUTOVER_STRATEGY.md` | §5.1 async dispatch |
| WBI-P0-016 | Outbound | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §6 OD-007 reconcile |
| WBI-P0-017 | Automation | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §9 WF-01 |
| WBI-P0-018 | Admin UX | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §2 CC-05 / Master Admin |
| WBI-P0-019 | Credentials | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T3; §5 secret storage |
| WBI-P0-020 | Secrets | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §5 control matrix |
| WBI-P0-021 | Lifecycle | `MIGRATION_CUTOVER_STRATEGY.md` | §3 provider status normalization |
| WBI-P0-022 | IAM | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §7 IAM-02 |
| WBI-P0-023 | IAM | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §7 IAM-03 |
| WBI-P0-024 | Coupling | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.13 matcher; §6 port consolidation |
| WBI-P0-025 | AI structure | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.14 quick actions DECOUPLE |
| WBI-P0-026 | FEUX/i18n | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §1 FEUX note |
| WBI-P0-027 | Tests | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 GET verify matrix |
| WBI-P0-028 | Policy | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §3.1 policy / window |
| WBI-P0-029 | Provider | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §7 optional markRead scenario |
| WBI-P0-030 | Webhooks | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T7 ACK semantics |
| WBI-P0-031 | Privacy | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §3.2 erasure; §5 retention |
| WBI-P0-032 | Legacy | `MIGRATION_CUTOVER_STRATEGY.md` | §7 Phase 5 legacy HTTP |
| WBI-P0-033 | Metrics | `MIGRATION_CUTOVER_STRATEGY.md` | §3 status enum alignment |
| WBI-P0-034 | Persistence | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 cross-tenant collision |
| WBI-P0-035 | IAM | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §7 IAM-04 |
| WBI-P0-036 | Tests | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §5 live Meta gates |

---

## Part B — Capabilities (CAP-01 … CAP-50)

| ID | Capability (short) | Primary P1 artifact | Section |
|----|-------------------|---------------------|---------|
| CAP-01 | Platform Meta app admin | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Phase 7 |
| CAP-02 | Org admin UI in CC | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §2 CC-04 |
| CAP-03 | Tenant-owned credentials | `MIGRATION_CUTOVER_STRATEGY.md` | §9 OD-WBI-003 |
| CAP-04 | Platform shared credentials (defective) | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T3 fallback removal |
| CAP-05 | Multiple numbers per org | `MIGRATION_CUTOVER_STRATEGY.md` | §6 Phase 4 |
| CAP-06 | WABA lifecycle connect/disconnect | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Embedded Signup |
| CAP-07 | Embedded Signup | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Phase 7 |
| CAP-08 | Self-service offboarding | `MIGRATION_CUTOVER_STRATEGY.md` | §6.4 lifecycle |
| CAP-09 | Tenant isolation — data rows | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §8 tenant isolation tests |
| CAP-10 | Tenant isolation — credentials | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T3 |
| CAP-11 | Tenant isolation — webhook routing | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T2; §4 quarantine |
| CAP-12 | Tenant isolation — media blobs | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §2 CC-04 |
| CAP-13 | RBAC operator APIs | `BILLING_USAGE_CONTRACT.md` | §2.1 enforcement surfaces |
| CAP-14 | Commercial addon enforcement | `BILLING_USAGE_CONTRACT.md` | §2 |
| CAP-15 | Inbound customer messages | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 webhook fixtures |
| CAP-16 | Outbound agent text | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 Graph mock send |
| CAP-17 | Outbound template messages | `MIGRATION_CUTOVER_STRATEGY.md` | §9 template sync |
| CAP-18 | Delivery status updates | `MIGRATION_CUTOVER_STRATEGY.md` | §5.2 providerMessageId |
| CAP-19 | Read receipts | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §7 markRead optional |
| CAP-20 | Unified CC inbox | `MIGRATION_CUTOVER_STRATEGY.md` | §7 Phase 5 |
| CAP-21 | Conversation assignment | `MIGRATION_CUTOVER_STRATEGY.md` | §6.4 multi-number UX |
| CAP-22 | Human-operated messaging | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §2 CC-01 |
| CAP-23 | Rule-based automations without AI | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.7–4.8 KEEP |
| CAP-24 | Regex auto-reply modes | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.1 REMEDIATE |
| CAP-25 | AI-disabled independence | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.12; §6 diagram |
| CAP-26 | Org template CRUD drafts | `MIGRATION_CUTOVER_STRATEGY.md` | §9 (retain local CRUD) |
| CAP-27 | Meta template approval workflow | `MIGRATION_CUTOVER_STRATEGY.md` | §9 Phase 7 |
| CAP-28 | WhatsApp Flows | `MIGRATION_CUTOVER_STRATEGY.md` | §9 optional future |
| CAP-29 | Interactive messages | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 parse extension |
| CAP-30 | Attachments image/document | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 media fixtures |
| CAP-31 | Voice notes | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §4 parser gap tests |
| CAP-32 | WhatsApp Calling | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §4 VAI-02 NOT_APPLICABLE |
| CAP-33 | Consent / opt-out | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §3.1 consent records |
| CAP-34 | Messaging policy | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T6 automation abuse |
| CAP-35 | Proactive reminders | `MIGRATION_CUTOVER_STRATEGY.md` | §5 workers + §9 WF |
| CAP-36 | Usage metering for billing | `BILLING_USAGE_CONTRACT.md` | §3 metering events |
| CAP-37 | Audit trail | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §5 audit trail row |
| CAP-38 | Observability / health | `CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md` | §2 CC-03 |
| CAP-39 | Webhook signature verification | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §5 HMAC |
| CAP-40 | Webhook idempotency / replay | `MIGRATION_CUTOVER_STRATEGY.md` | §5.3–5.4 |
| CAP-41 | Async dispatch / retry | `MIGRATION_CUTOVER_STRATEGY.md` | §5 Phase 3 |
| CAP-42 | Provider-neutral future AI interface | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §5 future interfaces |
| CAP-43 | Booking facts without Rental DI | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.16 KEEP port |
| CAP-44 | Document bundle without Rental DI | `AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md` | §4.16 |
| CAP-45 | Legacy org WhatsApp HTTP | `MIGRATION_CUTOVER_STRATEGY.md` | §7 Phase 5c |
| CAP-46 | Legacy URL redirect | `MIGRATION_CUTOVER_STRATEGY.md` | §7 Phase 5 |
| CAP-47 | Sandbox / test number | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §5 G-META-01 |
| CAP-48 | App Review / Advanced Access | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §13 non-goals / live gate |
| CAP-49 | Central webhook ingress gateway | `SECURITY_COMPLIANCE_ARCHITECTURE.md` | §2 T1; `MIGRATION_CUTOVER_STRATEGY.md` §3 |
| CAP-50 | Dispatch reconciliation | `VERIFICATION_ACCEPTANCE_CONTRACT.md` | §6 OD-007 |

---

## Row count

| Set | Count |
|-----|------:|
| WBI-P0 findings | 36 |
| CAP capabilities | 50 |
| **Total** | **86** |
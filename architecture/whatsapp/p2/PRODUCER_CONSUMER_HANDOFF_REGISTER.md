# WBI P2 — Producer / Consumer Handoff Register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` |
| **Phase** | P2 — versioned contract inventory |
| **Implementation** | **NOT AUTHORIZED** |
| **P1 contracts** | [`p1/`](../p1/) — normative design; this register names **version pins** required at implementation |

## 1. How to use

Each row is a **handoff contract** that must be **pinned** (git SHA, OpenAPI fragment, JSON schema version, or documented env contract) before the consuming WBI phase starts implementation. Breaking changes require a **new contract version** and coordinated consumer PR.

**Status:** **PLANNED** until implementation admission pins a SHA; **VERIFIED** when producer tests + consumer adapter merged on `main`.

---

## 2. Cross-workstream handoffs (foreign producer → WBI consumer)

| Contract ID | Producer | Consumer | Min WBI phase | Version (target) | P1 / foreign authority | Admission status |
|-------------|----------|----------|---------------|--------------------|-------------------------|------------------|
| **H-CC-REPLY-v1** | Communication Center | WBI send adapter | WBI-P10 | `communication.reply-command.v1` | CC canonical reply API | **PLANNED** (CC-01) |
| **H-CC-PROJ-v1** | WBI normalized events | CC `CommunicationProjectionService` | WBI-P10 | `whatsapp.projection-event.v1` | [`COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md`](../p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md) §4–5 | **PLANNED** (G5 producer gate) |
| **H-BILL-ENT-v1** | Billing `EntitlementResolverService` | WBI + CC guards | WBI-P5 | `addon.whatsapp` boolean + org lifecycle states | [`p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md`](../p1/IAM_RBAC_ENTITLEMENT_CONTRACT.md) | **VERIFIED** resolver; **PLANNED** guard surface |
| **H-BILL-METER-v1** | WBI dispatch worker | Billing usage ingestion | WBI-P6 | `whatsapp.meter-event.v1` (proposed keys in [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md)) | Billing SaaS authority | **PLANNED** (BILL-03) |
| **H-IAM-PERM-v1** | IAM effective access | WBI controllers / workers | WBI-P5 | Stable keys: `communication.*`, `data-authorization:manage` | IAM authority | **VERIFIED** keys; **PLANNED** worker actor model |
| **H-VAI-CALL-v1** | WBI calling ingress | VAI session bridge | WBI-P13 (optional slice) | `whatsapp.calling.handoff.v1` | [`p1/WHATSAPP_CALLING_VAI_HANDOFF.md`](../p1/WHATSAPP_CALLING_VAI_HANDOFF.md) | **PLANNED** (VAI-02) |
| **H-ORG-TENANT-v1** | Organizations lifecycle | WBI config rows | WBI-P3 | `organizationId` scoping + disconnect hooks | Core Organizations | **VERIFIED** |

---

## 3. WBI internal handoffs (WBI producer → WBI consumer)

| Contract ID | Producer module | Consumer module | Min WBI phase | Version (target) | P1 authority |
|-------------|-----------------|-----------------|---------------|------------------|--------------|
| **H-WBI-ROUTE-v1** | Webhook gateway | Tenant resolver + domain services | WBI-P4 | `webhook.ingress.v1` | [`p1/WEBHOOK_GATEWAY_CONTRACT.md`](../p1/WEBHOOK_GATEWAY_CONTRACT.md) |
| **H-WBI-DISPATCH-v1** | Outbound outbox | BullMQ workers / Graph provider | WBI-P6 | `outbound.dispatch-job.v1` | [`p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md`](../p1/OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md) |
| **H-WBI-IDENT-v1** | Multi-number persistence | Webhook + send routing | WBI-P7 | `phone_number_id → orgPhoneNumberId` | [`p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md`](../p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md) |
| **H-WBI-MEDIA-v1** | Inbound media fetch | Blob store + CC attachment ref | WBI-P9 | `media.ingest.v1` | [`p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md`](../p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md) |
| **H-WBI-TEMPLATE-v1** | Template sync job | Send pipeline | WBI-P9 | `template.catalog-sync.v1` | Same |
| **H-WBI-AUTO-v1** | Rule automation engine | Dispatch (no LLM) | WBI-P11 | `automation.policy.v1` | [`p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](../p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) |
| **H-WBI-ESU-v1** | Embedded Signup callback | Credential custody | WBI-P8 | `embedded-signup.token.v1` | [`p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md`](../p1/EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md) |

---

## 4. WBI producer → foreign consumer

| Contract ID | Producer | Consumer | Min WBI phase | Version (target) | Notes |
|-------------|----------|----------|---------------|------------------|-------|
| **H-WBI-METER-EMIT-v1** | Dispatch acceptance | Billing | WBI-P6 | See **H-BILL-METER-v1** | Emit **after** durable acceptance only |
| **H-WBI-HEALTH-v1** | Webhook backlog metrics | CC operational health | WBI-P6 | `communication-operational-health` metric shape | CC-03 **VERIFIED** pattern extend |
| **H-WBI-LEGACY-HTTP-v0** | Legacy REST controllers | Rental/CC clients | Until cutover | `deprecated.v0` | Retire per CC-05 / [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) |

---

## 5. Per-phase contract checklist

| Phase | Contracts required before phase **implementation** starts | May proceed with PLANNED foreign contracts |
|-------|------------------------------------------------------------|-------------------------------------------|
| **WBI-P3** | H-ORG-TENANT-v1 (scoping hooks) | Multi-number schema deferred to P7 |
| **WBI-P4** | H-WBI-ROUTE-v1 | Entitlement guards (P5) |
| **WBI-P5** | H-BILL-ENT-v1, H-IAM-PERM-v1 | Billing meters (P6) |
| **WBI-P6** | H-WBI-DISPATCH-v1, H-WBI-HEALTH-v1, H-BILL-METER-v1 (emit design) | BILL-03 schema admission |
| **WBI-P7** | H-WBI-IDENT-v1 | — |
| **WBI-P8** | H-WBI-ESU-v1, Meta app credentials ops runbook | — |
| **WBI-P9** | H-WBI-MEDIA-v1, H-WBI-TEMPLATE-v1 | — |
| **WBI-P10** | H-CC-PROJ-v1, H-CC-REPLY-v1 pinned OR projection flag remains **off** | CC-01 certification for default-on |
| **WBI-P11** | H-WBI-AUTO-v1 | WF-01 for workflow triggers |
| **WBI-P12** | — (primarily FEUX) | Backend APIs from P4–P8 |
| **WBI-P13** | All in-scope contracts pinned; H-VAI-CALL-v1 only if calling in RELEASE slice | Owner commercial closure |
| **WBI-RELEASE** | Production Meta + DSRG deploy record | — |

**Canonical phase IDs:** [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md).

---

## 6. Versioning rules (binding for implementation)

1. **Normalized projection events** (`H-CC-PROJ-v1`): increment minor for additive fields; major for conversation key semantics.
2. **Meter events** (`H-BILL-METER-v1`): Billing owns schema registry; WBI emits only registered keys.
3. **Webhook ingress** (`H-WBI-ROUTE-v1`): Meta payload compatibility — gateway quarantine for unknown shapes (OD-WBI-006).
4. **No silent dual-write:** CC canonical rows mutated only through CC APIs (**H-CC-REPLY-v1** / projection service).

---

## 7. Evidence location (future)

Pin SHA pairs in phase evidence under `architecture/whatsapp/evidence/WBI_P{phase}_*.md` and append rows to [`research/CHANGE_LEDGER.md`](../research/CHANGE_LEDGER.md).
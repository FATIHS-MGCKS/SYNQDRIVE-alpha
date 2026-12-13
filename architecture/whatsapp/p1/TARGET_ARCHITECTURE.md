# WBI P1 — Target architecture (WhatsApp Business Infrastructure)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE_AND_AUTHORITY_CONTRACTS` |
| **Phase** | P1 — design + contracts only |
| **Implementation** | **NOT AUTHORIZED** |
| **Owner decisions** | **7/7 APPROVED** — [`../decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **Predecessor** | [#2629](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2629) @ `8037bbcd8c248e650e15be117979172dd837340a` |
| **Governance** | Coordinator **V1 + V1.1 ACTIVE** |

## 1. Purpose and scope

P1 defines the **implementation-ready target** for WhatsApp Business Infrastructure (WBI) on SYNQDRIVE-alpha: tenant-owned Meta identities, central webhook ingress, durable async messaging, Communication Center as canonical inbox authority, manual-first operations, optional deterministic automation, and clean boundaries to Billing, IAM, VAI (calling), EMI, and the **future Mistral Intelligence Center**.

**In scope:** logical architecture, contracts, migration strategy, verification strategy, traceability to P0 findings and approved Owner decisions.

**Out of scope:** NestJS/Prisma changes, Meta production configuration, live messages, deploy, Mistral/LLM implementation, WBI-P2 execution.

## 2. Binding principles

1. **Single transport authority (WBI)** — Meta Cloud API, webhooks, provider credentials, template sync, dispatch/reconcile semantics.
2. **Single inbox authority (Communication Center)** — canonical conversations, operator assignment, cross-channel UI; WBI **projects** WhatsApp events and consumes outbound commands.
3. **Fail-closed tenancy** — globally unique active `phone_number_id` / display phone ownership; unknown or ambiguous identity → reject/quarantine (OD-WBI-001, OD-WBI-006).
4. **Entitlement enforced server-side** — `addon.whatsapp` on every path (HTTP, workers, CC, automation) without blocking other channels (OD-WBI-002).
5. **Direct Meta + Tech Provider path** — Embedded Signup / OAuth; no mandatory BSP; Meta MCP is **dev/admin tooling only** (OD-WBI-003).
6. **Manual-first, auto-off** — default `automationMode=OFF`; rule-based automation explicitly enabled per org (OD-WBI-004).
7. **Durable messaging** — accept-before-ack webhooks; outbound outbox + BullMQ; DLQ + operator replay (OD-WBI-007).
8. **AI-independent operations** — full channel function with zero LLM; future AI consumes **versioned consumer contracts** only.
9. **No duplicate billing/IAM/voice stacks** — consume registered authorities.

## 3. Logical component map

```mermaid
flowchart TB
  subgraph meta [Meta WhatsApp Platform]
    WABA[WABA / Phone numbers]
    WH[Webhooks]
    GAPI[Graph API]
  end

  subgraph wbi [WBI — Core]
    GW[Central webhook gateway]
    Q[BullMQ workers]
    OB[Outbound outbox + reconcile]
    ES[Embedded Signup + credential vault refs]
    TM[Template / media / flows adapters]
    CALL[Calling ingress — VAI handoff]
  end

  subgraph cc [Communication Center]
    INBOX[Canonical inbox + threads]
    CMD[Outbound command port]
  end

  subgraph plat [Platform authorities]
    IAM[IAM / RBAC]
    BILL[Billing / addon.whatsapp]
    VAI[VAI — voice sessions]
    AI[Mistral IC — future consumer]
  end

  WH --> GW
  GW --> Q
  Q --> INBOX
  CMD --> OB
  OB --> GAPI
  ES --> WABA
  IAM --> GW
  IAM --> OB
  BILL --> GW
  BILL --> OB
  CALL --> VAI
  INBOX -. optional .-> AI
```

| Component | Owns | Does not own |
|-----------|------|----------------|
| **Webhook gateway** | Verify token, HMAC, routing, durable intake | Conversation UI |
| **Outbound pipeline** | Policy, outbox, provider IDs, status reconcile | Email/SMS |
| **Credential lifecycle** | OAuth state, token refs, subscription registration | User passwords |
| **Template/media** | Provider sync, validation hooks | Rental pricing rules |
| **CC projection** | — | Provider wire format |
| **VAI** | Audio/session/STT/TTS | WhatsApp Graph message send |

## 4. P1 deliverables index

| Document | Subject |
|----------|---------|
| [`LOGICAL_DOMAIN_AND_DATA_MODEL.md`](LOGICAL_DOMAIN_AND_DATA_MODEL.md) | Entities, keys, lifecycle (logical only) |
| [`MULTI_TENANT_ARCHITECTURE.md`](MULTI_TENANT_ARCHITECTURE.md) | Isolation, suspension, concurrency |
| [`META_PROVIDER_CONTRACT.md`](META_PROVIDER_CONTRACT.md) | Official Meta capabilities + API assumptions |
| [`IAM_RBAC_ENTITLEMENT_CONTRACT.md`](IAM_RBAC_ENTITLEMENT_CONTRACT.md) | Permissions + `addon.whatsapp` |
| [`WEBHOOK_GATEWAY_CONTRACT.md`](WEBHOOK_GATEWAY_CONTRACT.md) | Ingress, dedupe, DLQ, replay |
| [`OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md`](OUTBOUND_MESSAGING_RELIABILITY_CONTRACT.md) | Outbox, uncertain state, retries |
| [`EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md`](EMBEDDED_SIGNUP_CREDENTIAL_LIFECYCLE.md) | Onboarding, rotation, offboarding |
| [`COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md`](COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md) | OD-WBI-005 migration |
| [`MASTER_ORG_ADMIN_UX_CONTRACT.md`](MASTER_ORG_ADMIN_UX_CONTRACT.md) | FEUX-aligned IA (design only) |
| [`TEMPLATES_MEDIA_FLOWS_CONTRACT.md`](TEMPLATES_MEDIA_FLOWS_CONTRACT.md) | Templates, media, Flows |
| [`WHATSAPP_CALLING_VAI_HANDOFF.md`](WHATSAPP_CALLING_VAI_HANDOFF.md) | Calling vs messaging; VAI |
| [`AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) | 16 couplings + consumer API |
| [`BILLING_USAGE_CONTRACT.md`](BILLING_USAGE_CONTRACT.md) | Metering events |
| [`SECURITY_COMPLIANCE_ARCHITECTURE.md`](SECURITY_COMPLIANCE_ARCHITECTURE.md) | Threat model + compliance targets |
| [`CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) | Producer contracts |
| [`MIGRATION_CUTOVER_STRATEGY.md`](MIGRATION_CUTOVER_STRATEGY.md) | Legacy → target |
| [`VERIFICATION_ACCEPTANCE_CONTRACT.md`](VERIFICATION_ACCEPTANCE_CONTRACT.md) | Future test gates |
| [`FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md`](FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md) | P0 → P1 traceability |

## 5. Target runtime topology (future implementation)

Uses **existing** platform infrastructure only (no new paid services authorized in P1):

| Layer | Technology | Notes |
|-------|------------|-------|
| API | NestJS modules under `backend/src/modules/whatsapp/` (evolve in P2+) | Split gateway vs domain services |
| OLTP | PostgreSQL (existing) | New tables per logical model doc |
| Queue | Redis + BullMQ (existing) | Separate queues: webhook.process, outbound.dispatch, outbound.reconcile |
| Secrets | Runtime secret store / encrypted columns | No tokens in logs or FE |
| CC integration | Internal ports + events | Feature flags for projection |

**Two-replica safety:** outbox + lease or `FOR UPDATE SKIP LOCKED` dispatch claims; webhook idempotency keys stable across replicas.

## 6. Owner decision satisfaction (summary)

| OD | P1 primary artifacts |
|----|----------------------|
| OD-WBI-001 B+ | Data model, multi-tenant, CC filters |
| OD-WBI-002 A+ | IAM/RBAC contract, entitlement gates |
| OD-WBI-003 A+B | Meta provider, Embedded Signup lifecycle |
| OD-WBI-004 A+ | AI decoupling, automation defaults OFF |
| OD-WBI-005 B→A | CC integration + migration |
| OD-WBI-006 A+ | Webhook gateway contract |
| OD-WBI-007 A+B+ | Outbound reliability contract |

## 7. Open Owner parameters (not new decisions)

| Parameter | Owner later | Default design assumption |
|-----------|-------------|---------------------------|
| Graph API version pin | P2 implementation | v21.0+ with quarterly review |
| Webhook retention days | Compliance + Owner | **WBI-PARAM-002 MINIMIZATION APPROVED** — no fixed 90d default; see [`../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) |
| Reconcile job interval | Ops | 5m uncertain dispatch sweep |
| DLQ replay roles | IAM | `communication.admin` + break-glass audit |
| Meta test WABA | Provider validation phase | Required before production admission |

See [`OPEN_PARAMETERS_REGISTER.md`](OPEN_PARAMETERS_REGISTER.md).

## 8. P2 readiness gates (not admitted)

1. Owner merge of P1 PR + ledger **MERGED** row.
2. Communication Center producer contract **VERIFIED** (minimum: outbound command + inbound projection v1) — required before **default-on** CC projection (**CC-01**); see [`../p2/AUTHORITY_GATE_TAXONOMY.md`](../p2/AUTHORITY_GATE_TAXONOMY.md).
3. Billing SKU / `addon.whatsapp` resolver contract **VERIFIED** on enforcement paths (**BILL-02** on **WBI-P4**); commercial meter emission **WBI-P12** requires **BILL-03**.
4. VAI handoff contract status ≥ **PROPOSED** with explicit calling admission (**VAI-02**).
5. Master Implementation Plan (P2) Owner admission — **separate operation** (merge of plan docs ≠ admission).

## 9. ARCHITECTURE_GOVERNANCE

```
ARCHITECTURE_GOVERNANCE
- substantive_change: YES
- affected_modules: WhatsApp Business
- authority_updates: architecture/whatsapp/p1/* + ledger + evidence
- registry_review:
 - module: WhatsApp Business
   result: UNCHANGED
   registry_status_before: AUDIT_IN_PROGRESS
   registry_status_after: AUDIT_IN_PROGRESS
   reason: P1 target documentation; production promotion gates not met
- cross_module_authorities_reviewed: Communication, Billing, IAM, VAI, EMI (cross-refs in register)
- central_registry_validator: pending on PR CI
```
# WBI-P1 — Logical domain and data model

| Field | Value |
|-------|-------|
| **Phase** | WBI-P1 target architecture (documentation only) |
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE_AND_AUTHORITY_CONTRACTS` |
| **Binding decisions** | [`OD-WBI-001`](../decisions/WBI_OWNER_DECISION_REGISTER.md#od-wbi-001--multi-number--multi-waba-tenancy) … [`OD-WBI-007`](../decisions/WBI_OWNER_DECISION_REGISTER.md#od-wbi-007--resilient-messaging-infrastructure) |
| **Implementation authorized** | **NO** |
| **Prisma / migration authorized** | **NO** (logical model only; no schema edits in P1) |
| **P0 baseline** | [`CURRENT_STATE.md`](../CURRENT_STATE.md), `OrgWhatsAppConfig` 1:1 per org |

---

## 1. Purpose

Define the **logical** WhatsApp Business Integration (WBI) domain: entities, keys, uniqueness rules, lifecycle finite-state machines (FSMs), and foreign-key relationships that satisfy approved Owner decisions **without** prescribing Prisma DDL in this phase.

---

## 2. Decision binding

| Decision | Data-model obligation |
|----------|----------------------|
| **OD-WBI-001** | Multi-WABA / multi-number per org; **global** uniqueness of **active** `phone_number_id`; deterministic tenant resolution; ownership transfer; migration from `OrgWhatsAppConfig` |
| **OD-WBI-002** | Entitlement and RBAC references on org and phone scopes; suspension/offboarding fields |
| **OD-WBI-003** | Credential custody per WABA/number; Embedded Signup artifact keys (`waba_id`, `phone_number_id`, token exchange state) |
| **OD-WBI-004** | Automation policy on org or per-number config; `WhatsAppAi*` classification hooks (no removal in P0) |
| **OD-WBI-005** | Stable canonical conversation identity for Communication Center projection |
| **OD-WBI-006** | Webhook ingress ledger, quarantine, routing indexes on verified Meta identities |
| **OD-WBI-007** | Outbound dispatch, outbox, job correlation, uncertain-state columns |

---

## 3. Logical entity catalog

### 3.1 Core tenancy and provider identity

| Logical entity | Description | Tenant scope | Natural keys / identifiers |
|----------------|-------------|--------------|---------------------------|
| **Organization** | Existing platform tenant root | Global registry | `organizationId` (UUID) |
| **OrgWhatsAppSettings** | Org-wide WhatsApp feature policy (successor to non-identity fields of `OrgWhatsAppConfig`) | 1:1 org | `organizationId` |
| **WhatsAppBusinessAccount** | Meta WABA bound to one org | N per org | `wabaId` (Meta string) |
| **WhatsAppPhoneNumber** | Meta phone number identity operable for send/receive | N per WABA, N per org | `phoneNumberId` (Meta string); E.164 `displayPhoneNumber` |
| **WhatsAppCredentialBinding** | Reference to secret material (env/KMS); never stores raw tokens in logical doc | Per number or per WABA | `credentialBindingId` |

### 3.2 Conversations and messages

| Logical entity | Description | Tenant scope | Natural keys |
|----------------|-------------|--------------|----------------|
| **WhatsAppConversation** | Operator/customer thread on one business number | Org | `(organizationId, whatsAppPhoneNumberId, contactPhoneNormalized)` **or** interim `(organizationId, contactPhoneNormalized)` with mandatory `phoneNumberId` on new writes |
| **WhatsAppMessage** | Persisted message row (inbound/outbound) | Org | `messageId`; provider `wamid` as `providerMessageId` when known |
| **WhatsAppConsent** | Opt-in/out per org + contact phone | Org | `(organizationId, contactPhoneNormalized)` |
| **WhatsAppTemplate** | Local template draft / mirror of Meta template | Org | `(organizationId, name, language)` |

### 3.3 Reliability and ingress (target)

| Logical entity | Description | Scope | Natural keys |
|----------------|-------------|-------|--------------|
| **WhatsAppWebhookIngressRecord** | Durable accept of raw webhook (successor concept to `WhatsAppWebhookEvent`) | Platform + resolved org | `externalEventId` (Meta dedupe key) |
| **WhatsAppWebhookQuarantine** | Unknown/invalid/ambiguous identity events | Platform | `quarantineId` |
| **WhatsAppOutboundDispatch** | Unit of outbound provider work | Org | `dispatchId`; `idempotencyKey` |
| **WhatsAppOutboxEntry** | Transactional outbox row pairing DB + queue | Org | `outboxId` |

### 3.4 Automation (retain; classify in P1+ design)

| Logical entity | Description | Notes |
|----------------|-------------|-------|
| **WhatsAppRuleAutomationPolicy** | Renamed concept for `aiMode` + capability flags | OD-WBI-004: default **OFF** at target |
| **WhatsAppAiSuggestion** | Audit of rule-based suggestions | Retained; not generative AI authority |

---

## 4. Keys, uniqueness, and invariants

### 4.1 Global phone identity (OD-WBI-001)

| Rule | Severity | Notes |
|------|----------|-------|
| At most **one active** tenant may own a given Meta `phone_number_id` | **MUST** | Enforced globally, not per org |
| `phone_number_id` MUST NOT resolve to multiple orgs when `lifecycleState ∈ {ACTIVE, SUSPENDED}` | **MUST** | SUSPENDED still receives inbound per OD-WBI-002 policy (processed fail-closed or quarantine — see multi-tenant doc) |
| Unknown `phone_number_id` on webhook | **MUST** fail closed → quarantine | No `findFirst` ambiguity |
| **No** cross-tenant shared number pool | **MUST** | OD-WBI-001 B+ |

**Proposed uniqueness (logical, not Prisma):**

| Index / constraint | Columns | Predicate |
|--------------------|---------|-----------|
| `uq_wa_phone_active_tenant` | `phoneNumberId` | `lifecycleState = 'ACTIVE'` (partial unique) |
| `uq_wa_phone_suspended_tenant` | `phoneNumberId` | optional: allow at most one SUSPENDED holder if business requires; otherwise treat SUSPENDED like ACTIVE for uniqueness |

### 4.2 WABA uniqueness

| Rule | Notes |
|------|-------|
| `(organizationId, wabaId)` unique | Same WABA not attached twice to one org |
| Global: one org may not “actively” claim another org’s WABA | Transfer requires explicit `OWNERSHIP_TRANSFER` FSM |

### 4.3 Conversation uniqueness (evolution)

| Era | Unique key | OD binding |
|-----|------------|------------|
| **Legacy (current)** | `(organizationId, contactPhoneNormalized)` | Single-number orgs |
| **Target** | `(organizationId, whatsAppPhoneNumberId, contactPhoneNormalized)` | Multi-number OD-WBI-001 |

Migration must not collapse two numbers’ threads into one conversation.

### 4.4 Message and webhook dedupe

| Entity | Uniqueness | Source |
|--------|------------|--------|
| `WhatsAppMessage.providerMessageId` | Global unique when not null | Meta `wamid` |
| `WhatsAppMessage.idempotencyKey` | Global unique when not null | Client/outbound |
| `WhatsAppWebhookIngressRecord.externalEventId` | Global unique | Meta webhook idempotency (existing `WhatsAppWebhookEvent`) |

### 4.5 Communication Center identity (OD-WBI-005)

| Logical field | Purpose |
|---------------|---------|
| `canonicalConversationKey` | Stable producer key: `wa:{organizationId}:{phoneNumberId}:{contactPhoneNormalized}` |
| `communicationConversationId` | FK to Communication Center after projection |

---

## 5. Lifecycle FSMs

### 5.1 `WhatsAppPhoneNumber.lifecycleState`

```mermaid
stateDiagram-v2
  [*] --> NOT_CONFIGURED
  NOT_CONFIGURED --> PENDING_VERIFICATION: embedded_signup_or_manual_bind
  PENDING_VERIFICATION --> ACTIVE: meta_webhook_account_update_AND_send_probe_ok
  ACTIVE --> SUSPENDED: entitlement_lapse_OR_org_suspend_OR_ops_hold
  SUSPENDED --> ACTIVE: entitlement_restored_AND_ops_clear
  ACTIVE --> DISCONNECTING: operator_disconnect_OR_waba_removed
  SUSPENDED --> DISCONNECTING: offboarding
  DISCONNECTING --> DISCONNECTED: credentials_revoked_webhook_unsubscribed
  DISCONNECTED --> OFFBOARDED: retention_purge_complete
  OFFBOARDED --> [*]
  PENDING_VERIFICATION --> NOT_CONFIGURED: bind_aborted
```

| State | Inbound webhooks | Outbound send |
|-------|------------------|---------------|
| ACTIVE | Route to org if entitled | Allowed if entitled + RBAC |
| SUSPENDED | Durable accept; processing per policy (no silent other-tenant routing) | **Blocked** (fail closed) |
| DISCONNECTING / DISCONNECTED | Quarantine or no-op | **Blocked** |
| OFFBOARDED | Quarantine | **Blocked** |

### 5.2 `WhatsAppBusinessAccount.connectionState`

```mermaid
stateDiagram-v2
  [*] --> UNLINKED
  UNLINKED --> LINKED: waba_id_bound
  LINKED --> VERIFICATION_REQUIRED: meta_business_verification_pending
  VERIFICATION_REQUIRED --> LINKED: verified
  LINKED --> UNLINKED: explicit_unlink_OR_transfer_out
```

### 5.3 `WhatsAppOutboundDispatch.dispatchState` (OD-WBI-007)

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> OUTBOX_PUBLISHED: txn_commit
  OUTBOX_PUBLISHED --> WORKER_CLAIMED: bullmq_consume
  WORKER_CLAIMED --> PROVIDER_ACCEPTED: graph_2xx_and_wamid
  WORKER_CLAIMED --> PROVIDER_UNCERTAIN: timeout_or_5xx_or_missing_wamid
  PROVIDER_UNCERTAIN --> PROVIDER_ACCEPTED: reconciliation
  PROVIDER_UNCERTAIN --> FAILED: reconciliation_exhausted
  WORKER_CLAIMED --> FAILED: graph_4xx_non_retryable
  PROVIDER_ACCEPTED --> DELIVERED: status_webhook
  PROVIDER_ACCEPTED --> READ: status_webhook
  FAILED --> [*]
  DELIVERED --> [*]
```

### 5.4 `WhatsAppWebhookIngressRecord.processingState` (OD-WBI-006 / 007)

```mermaid
stateDiagram-v2
  [*] --> ACCEPTED
  ACCEPTED --> ROUTED: tenant_resolved
  ROUTED --> PROCESSED: handler_ok
  ROUTED --> FAILED_RETRYABLE: transient_error
  FAILED_RETRYABLE --> ROUTED: worker_retry
  FAILED_RETRYABLE --> DLQ: max_attempts
  ACCEPTED --> QUARANTINED: unknown_or_ambiguous_identity
  ACCEPTED --> REJECTED: invalid_signature
  DLQ --> ROUTED: operator_replay
  PROCESSED --> [*]
  QUARANTINED --> [*]
```

---

## 6. Foreign-key relationship graph (logical)

```mermaid
erDiagram
  Organization ||--o| OrgWhatsAppSettings : has
  Organization ||--o{ WhatsAppBusinessAccount : owns
  WhatsAppBusinessAccount ||--o{ WhatsAppPhoneNumber : contains
  WhatsAppPhoneNumber ||--o{ WhatsAppConversation : routes
  Organization ||--o{ WhatsAppConversation : scopes
  WhatsAppConversation ||--o{ WhatsAppMessage : contains
  Organization ||--o{ WhatsAppConsent : scopes
  Organization ||--o{ WhatsAppTemplate : scopes
  WhatsAppPhoneNumber ||--o{ WhatsAppOutboundDispatch : sends_via
  WhatsAppOutboundDispatch ||--|| WhatsAppMessage : realizes
  WhatsAppWebhookIngressRecord }o--|| Organization : resolves_to_optional
  WhatsAppWebhookIngressRecord }o--|| WhatsAppPhoneNumber : meta_identity
```

**Cascade policy (target intent):**

| Parent | Child | On org delete |
|--------|-------|---------------|
| Organization | WABA, numbers, conversations, messages | Cascade or offboard FSM first (compliance) |
| WhatsAppPhoneNumber | Conversations | Soft-disable; retain history until retention job |
| Conversation | Messages | Align with GDPR retention schedule |

---

## 7. Migration from `OrgWhatsAppConfig` (OD-WBI-001)

**Current shape (repository):** one `OrgWhatsAppConfig` per `organizationId` with optional `phoneNumberId`, `wabaId`, automation flags, webhook verify token.

| Step | Action | Risk |
|------|--------|------|
| M1 | Introduce `OrgWhatsAppSettings`; copy org-level automation flags from legacy row | Low |
| M2 | For each legacy row with `phoneNumberId`, create `WhatsAppPhoneNumber` + link `WhatsAppBusinessAccount` from `wabaId` | Medium: duplicate `phone_number_id` across orgs must be detected **before** unique constraint |
| M3 | Backfill `WhatsAppConversation.phoneNumberId` from config where null | Medium: wrong number if multi-number added later |
| M4 | Repoint webhook routing to global phone registry | High: must deploy with OD-WBI-006 gateway |
| M5 | Deprecate 1:1 `OrgWhatsAppConfig`; read-through adapter during transition | Low if bounded |

**Interim compatibility (OD-WBI-001):**

- Single-number orgs may continue to behave as today via a **view** or compatibility resolver: `resolvePrimaryPhoneNumber(organizationId)`.
- Interim path MUST NOT weaken global uniqueness once enforced.

---

## 8. Mapping: current Prisma models → target logical entities

| Current model | Target logical entity | Change type |
|---------------|----------------------|-------------|
| `OrgWhatsAppConfig` | `OrgWhatsAppSettings` + `WhatsAppPhoneNumber` (+ `WhatsAppBusinessAccount`) | Split / normalize |
| `WhatsAppConversation` | Same name; FK to `WhatsAppPhoneNumber` | Extend keys |
| `WhatsAppMessage` | Same; tie to `WhatsAppOutboundDispatch` | Extend |
| `WhatsAppWebhookEvent` | `WhatsAppWebhookIngressRecord` | Enrich states + quarantine link |
| (missing) | `WhatsAppOutboxEntry`, `WhatsAppWebhookQuarantine` | New in future implementation |

---

## 9. Explicit non-goals (P1)

- No Prisma schema changes in this phase.
- No data migration scripts.
- No new runtime tables — documentation only.

---

## 10. Implementation authorization

| Item | Status |
|------|--------|
| Logical model as binding target for Owner-admitted implementation phases | **Documented** |
| Runtime DDL / Prisma / deploy | **NOT AUTHORIZED** |
| P2+ implementation | Requires separate Owner admission |
# WBI-P1 — Multi-tenant architecture

| Field | Value |
|-------|-------|
| **Phase** | WBI-P1 target architecture (documentation only) |
| **Binding decisions** | Primarily **OD-WBI-001**, **OD-WBI-002**, **OD-WBI-006**; cross-refs **OD-WBI-005**, **OD-WBI-007** |
| **Implementation authorized** | **NO** |

---

## 1. Tenant model summary

SynqDrive is a **multi-tenant SaaS** platform. WBI must treat **organization** (`organizationId`) as the mandatory scope for all operator APIs, persistence writes, and background jobs. Meta identities (`waba_id`, `phone_number_id`) are **global** keys used to **resolve** tenant ownership at the webhook edge — never the other way around.

---

## 2. Decision binding

| Decision | Multi-tenant requirement |
|----------|---------------------------|
| **OD-WBI-001** | Multiple numbers/WABAs per org; **global** active `phone_number_id` ownership; no shared number pool; ownership transfer |
| **OD-WBI-002** | `addon.whatsapp` runtime enforcement; RBAC; suspension/offboarding; **do not** block other CC channels |
| **OD-WBI-006** | Fail-closed routing from **verified** Meta payload identities only |
| **OD-WBI-005** | CC canonical inbox; tenant-scoped projection |
| **OD-WBI-007** | Tenant-scoped workers, DLQ, replay, reconciliation |

---

## 3. Invariants (MUST)

| ID | Invariant |
|----|-----------|
| MT-01 | Every mutating WBI API path carries an authenticated **organization context** matching route `orgId` (existing `OrgScopingGuard` pattern). |
| MT-02 | No code path uses client-supplied `organizationId` on webhooks without **independent** resolution from Meta `phone_number_id` / WABA metadata. |
| MT-03 | A Meta `phone_number_id` MUST NOT map to more than one **active** tenant (OD-WBI-001). |
| MT-04 | Ambiguous registry lookup (0 or >1 active rows) → **fail closed** (quarantine + alert); never `findFirst` guess (remediates WBI-P0-004). |
| MT-05 | Entitlement denial (`addon.whatsapp` false) → outbound and config mutations blocked; **inbound** handling defined in §6 (durable accept vs drop). |
| MT-06 | Master Admin diagnostics may be **cross-tenant read** only with platform RBAC — never impersonate tenant webhook routing. |
| MT-07 | Workers and queue payloads MUST include `organizationId` and validate against phone registry on consume. |
| MT-08 | Communication Center email/SMS/voice paths remain available when WhatsApp disabled (OD-WBI-002). |

---

## 4. Fail-closed routing (OD-WBI-006)

### 4.1 Resolution order (inbound)

```mermaid
flowchart TD
  A[Webhook POST received] --> B{Signature valid?}
  B -->|no| R1[REJECT - no tenant write]
  B -->|yes| C[Durable ACCEPT ledger]
  C --> D[Extract phone_number_id from payload]
  D --> E{Registry lookup active phone}
  E -->|0 rows| Q[QUARANTINE unknown_identity]
  E -->|>1 rows| Q2[QUARANTINE ambiguous_identity]
  E -->|1 row| F{Entitlement + phone lifecycle}
  F -->|ACTIVE + entitled| G[Route to organizationId]
  F -->|SUSPENDED / not entitled| H[Policy path - §6]
  G --> I[Async process message/status]
```

### 4.2 Forbidden patterns

| Pattern | Why forbidden |
|---------|----------------|
| Trust `?orgId=` or tenant slug on webhook URL | OD-WBI-006; spoofing risk |
| Trust `phone_number_id` query on GET verify as sole tenant binding | WBI-P0-003; use app-level verify token |
| Fallback to “first org with WhatsApp configured” | Cross-tenant data leak |
| Use global `WHATSAPP_CLOUD_*` env to attribute inbound to arbitrary org | Shared credential conflation |

### 4.3 Quarantine

Unknown and ambiguous events are stored with **no** `organizationId` assignment (or explicit `NULL`) until operator tooling or registry fix. Quarantine access: platform ops RBAC only.

---

## 5. Entitlement and RBAC (OD-WBI-002)

| Layer | Enforcement point |
|-------|-------------------|
| **Catalog** | `addon.whatsapp` from Billing/Pricebook entitlement resolver (consume only — WBI does not own catalog) |
| **HTTP APIs** | Guards on `organizations/:orgId/whatsapp/*` and Communication WhatsApp ops |
| **Workers** | Re-check entitlement before outbound dispatch and optional auto-reply (OD-WBI-004 default OFF) |
| **Webhooks** | Inbound routing may land in org bucket only after registry + entitlement check per policy |

| Role | Typical permissions |
|------|---------------------|
| Org admin | Connect/disconnect numbers, templates, settings |
| Communication agent | Inbox read/reply (via CC + WBI ports) |
| Master admin | Cross-tenant diagnostics, quarantine replay approval |

---

## 6. Suspension, cancellation, disconnect (OD-WBI-002)

| Event | Outbound | Inbound webhook | Historical data | CC channel |
|-------|----------|-----------------|-----------------|------------|
| Entitlement lapsed | Block new sends | Durable accept → no auto-reply; optional quarantine | Read per retention policy | WhatsApp hidden; email/SMS/voice OK |
| Org suspended (platform) | Block | Quarantine or accept without processing — **Owner-admitted** implementation choice; default **accept+no-op processing** with audit | Read-only for compliance roles | Same |
| Phone ACTIVE → SUSPENDED | Block for that number | Route to org but suppress outbound automation | Preserved | Filter by number |
| DISCONNECTED | Block | Quarantine after grace period | Retention job | — |
| OFFBOARDED | Block | Quarantine | Purge per compliance | — |

**Fail-closed principle:** when in doubt, **do not send** and **do not attach** message to wrong tenant.

---

## 7. Ownership transfer and offboarding (OD-WBI-001)

| Scenario | Steps |
|----------|-------|
| **Transfer number to another org** | Old org: `DISCONNECTING` → revoke tokens; global registry row atomically moved; new org: `PENDING_VERIFICATION` → `ACTIVE`; duplicate conversations remain with old org history |
| **Org deleted** | Offboard FSM: stop workers → disconnect Meta → retention → purge |
| **Duplicate `phone_number_id` discovered in DB** | Halt routing for that id; quarantine new events; ops reconciliation |

---

## 8. Concurrency and multi-replica safety (OD-WBI-007)

| Concern | Mitigation |
|---------|------------|
| Two replicas process same webhook | Unique `externalEventId`; insert-or-skip; worker idempotency keys |
| Race on webhook insert (WBI-P0-014) | Treat unique violation as **fetch existing** + enqueue retry if unprocessed |
| Two workers dispatch same outbound | Unique `idempotencyKey`; claim column or BullMQ jobId dedupe |
| Registry update vs in-flight webhook | Short-lived registry version or transactional update with row lock on phone record |
| Read-your-writes for operators | Postgres primary reads for status APIs after send |

```mermaid
sequenceDiagram
  participant R1 as Replica A
  participant R2 as Replica B
  participant DB as Postgres
  participant Q as BullMQ

  R1->>DB: INSERT ingress externalEventId=E1
  R2->>DB: INSERT ingress externalEventId=E1
  DB-->>R2: unique violation
  R2->>DB: SELECT ingress E1
  R2->>Q: enqueue process if processedAt null
  R1->>Q: enqueue process
  Note over Q: Job dedupe by ingress id
```

---

## 9. Cross-authority boundaries

| Authority | WBI relationship |
|-----------|------------------|
| **Organizations** | Source of `organizationId`; lifecycle hooks for offboarding |
| **Billing / Pricebook** | `addon.whatsapp` signal |
| **IAM** | Permission checks |
| **Communication Center** | Canonical inbox consumer (OD-WBI-005) |
| **Mistral AI IC** | Separate; no tenant routing via AI (OD-WBI-004) |

---

## 10. Implementation authorization

| Item | Status |
|------|--------|
| Multi-tenant target rules | **Documented** |
| Code / schema / production changes | **NOT AUTHORIZED** |
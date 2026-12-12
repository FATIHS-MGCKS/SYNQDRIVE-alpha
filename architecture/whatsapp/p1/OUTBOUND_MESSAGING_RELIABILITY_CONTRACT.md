# WBI-P1 — Outbound messaging reliability contract (OD-WBI-007)

| Field | Value |
|-------|-------|
| **Phase** | WBI-P1 target architecture (documentation only) |
| **Owner decision** | [**OD-WBI-007** — Resilient Messaging Infrastructure](../decisions/WBI_OWNER_DECISION_REGISTER.md#od-wbi-007--resilient-messaging-infrastructure) |
| **Related findings** | WBI-P0-001, WBI-P0-005, WBI-P0-013, WBI-P0-015, WBI-P0-016 |
| **Capabilities** | CAP-18, CAP-40, CAP-41, CAP-50 |
| **Infrastructure assumption** | Existing PostgreSQL, Redis, BullMQ (no new paid services without Owner approval) |
| **Implementation authorized** | **NO** |

---

## 1. Principles (binding)

| ID | Principle | Owner source |
|----|-----------|--------------|
| OR-01 | Local HTTP success from Nest handler ≠ Meta delivery confirmed | OD-WBI-007 |
| OR-02 | No `SENT` / provider-accepted state without `wamid` or reconciliation evidence | OD-WBI-007; WBI-P0-001 |
| OR-03 | Uncertain outcomes → explicit `PROVIDER_UNCERTAIN` + reconciliation job | OD-WBI-007 |
| OR-04 | No blind resend when acceptance uncertain (use idempotency + reconcile) | OD-WBI-007 |
| OR-05 | Inbound/outbound idempotency end-to-end | OD-WBI-007 |
| OR-06 | Multi-replica safe workers | OD-WBI-007 |

Cross-cutting: **OD-WBI-002** entitlement check before dispatch; **OD-WBI-004** block automated customer replies unless explicitly enabled.

---

## 2. Outbound path overview

```mermaid
sequenceDiagram
  participant API as Operator/API
  participant DB as Postgres
  participant OB as Outbox
  participant Q as BullMQ
  participant W as Send worker
  participant M as Meta Graph API

  API->>DB: BEGIN create Message + Dispatch CREATED
  API->>OB: insert outbox row
  API->>DB: COMMIT
  OB->>Q: publish job dispatchId
  Q->>W: consume
  W->>DB: claim dispatch WORKER_CLAIMED
  W->>M: POST message
  alt 2xx + wamid
    W->>DB: PROVIDER_ACCEPTED providerMessageId
  else timeout/5xx/no wamid
    W->>DB: PROVIDER_UNCERTAIN
    W->>Q: schedule reconciliation
  else 4xx policy
    W->>DB: FAILED non-retryable
  end
  M-->>W: status webhooks (async)
  W->>DB: DELIVERED/READ via status handler
```

---

## 3. Transactional outbox

| Element | Specification |
|---------|---------------|
| **When required** | Every operator-initiated send, template send, media send, and approved auto-reply (OD-WBI-004) |
| **Same transaction** | `WhatsAppMessage` (or draft) + `WhatsAppOutboundDispatch` + `WhatsAppOutboxEntry` |
| **Outbox payload** | `dispatchId`, `organizationId`, `phoneNumberId`, `messageId`, `idempotencyKey`, Graph payload snapshot version |
| **Publisher** | Dedicated poller or `LISTEN/NOTIFY` / after-commit hook → BullMQ |
| **At-least-once delivery** | Workers must be idempotent on `dispatchId` |

---

## 4. BullMQ queue design (logical)

| Queue | Purpose | Concurrency |
|-------|---------|-------------|
| `wbi-outbound-send` | Graph send attempts | Per-org or global with fair scheduling |
| `wbi-outbound-reconcile` | Uncertain state resolution | Low rate |
| `wbi-inbound-process` | Webhook ingress processing | Tied to gateway contract |
| `wbi-webhook-replay` | Operator-initiated replay | RBAC gated |

| Job id | **SHOULD** equal `dispatchId` or `ingressId` for dedupe |

### 4.1 Retry and backoff

| Error class | Retry | Max attempts |
|-------------|-------|--------------|
| Meta 429 / rate limit | Yes, respect `Retry-After` | High with cap |
| Meta 5xx / network timeout | Yes, exponential backoff | Configurable |
| Meta 4xx invalid parameter | No | 1 → FAILED |
| Entitlement revoked mid-flight | No | Mark FAILED/BLOCKED |

### 4.2 DLQ

Failed jobs after max attempts → DLQ store (BullMQ failed set + mirrored Postgres row for ops queries). DLQ items require **tenant-scoped** visibility for org admins (metadata only) and full payload for Master Admin.

---

## 5. Uncertain state and reconciliation (CAP-50)

| State | Meaning | Allowed actions |
|-------|---------|-----------------|
| `PROVIDER_UNCERTAIN` | Request may have reached Meta; `wamid` unknown | Reconcile only — **no** duplicate send with new idempotency key |
| Reconciliation steps | 1) Query conversation/message status if API exists 2) Compare recent outbound list 3) Wait for matching status webhook | |
| Timeout | Escalate to operator UI with actions: mark failed, retry reconcile, attach manual `wamid` (privileged) | |

**WBI-P0-001 remediation:** template and media sends **must** persist `providerMessageId` on accepted path.

---

## 6. Idempotency keys

| Source | Key format | Uniqueness |
|--------|------------|------------|
| Client/API header | `Idempotency-Key` UUID | Global |
| Auto-reply | Hash(org, conversation, inbound_wamid, policy_version) | Prevents double auto-send |
| Worker retry | Same `dispatchId` | Graph call uses Meta-side dedupe where supported |

---

## 7. Rate limits (Meta + local)

| Layer | Behavior |
|-------|----------|
| **Meta** | Portfolio messaging limits, default throughput (~80 msg/s per number — verify in Meta docs) |
| **Local** | Token bucket per `phoneNumberId` and per `organizationId` to avoid ban |
| **429 response** | Delay queue; **do not** fail tenant permanently |

Reference: Meta messaging limits documentation (see [`META_PROVIDER_CONTRACT.md`](META_PROVIDER_CONTRACT.md)).

---

## 8. Delivery and read receipts

| Event | Handler |
|-------|---------|
| `statuses[]` webhook | Update `WhatsAppMessage.status` monotonically |
| Missing status | Reconciliation poll optional (implementation phase) |
| Read receipts | Same pipeline |

Inbound status processing shares idempotency with [`WEBHOOK_GATEWAY_CONTRACT.md`](WEBHOOK_GATEWAY_CONTRACT.md).

---

## 9. Entitlement and automation gates (OD-WBI-002 / 004)

| Check | Point |
|-------|-------|
| `addon.whatsapp` | Before outbox insert (API) and worker claim |
| `aiMode` / automation policy | Before auto-reply dispatch job creation |
| Suspended phone | Worker abort → FAILED/BLOCKED with reason |

---

## 10. Operator replay (OD-WBI-007 option B)

| Type | Scope | Action |
|------|-------|--------|
| Webhook ingress replay | Tenant or quarantine (elevated) | Re-enqueue `wbi-inbound-process` |
| Dispatch retry | Tenant admin | Only for FAILED non-uncertain or explicit override |
| Uncertain | Restricted | Reconcile job only — not raw resend |

All replays audited.

---

## 11. Observability and audit

| Artifact | Content |
|----------|---------|
| Dispatch row | State transitions with timestamps |
| Graph trace id | Log correlation when Meta returns |
| Metrics | `wbi_dispatch_state`, `wbi_uncertain_total`, `wbi_dlq_depth` |

---

## 12. Current vs target gap

| Area | P0 (`CURRENT_STATE.md`) | Target |
|------|-------------------------|--------|
| Send path | Sync Graph in request thread | Outbox + BullMQ |
| Uncertain | Implicit / missing | Explicit state + reconcile |
| Webhook processing errors | HTTP 200 without durable policy | See gateway contract |
| Workers | None WhatsApp-specific | `wbi-*` queues |

---

## 13. Implementation authorization

| Item | Status |
|------|--------|
| Reliability contract | **Documented** |
| Outbox/worker implementation | **NOT AUTHORIZED** |
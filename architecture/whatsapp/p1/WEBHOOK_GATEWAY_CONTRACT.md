# WBI-P1 — Webhook gateway contract (OD-WBI-006)

| Field | Value |
|-------|-------|
| **Phase** | WBI-P1 target architecture (documentation only) |
| **Owner decision** | [**OD-WBI-006** — Central Webhook Gateway](../decisions/WBI_OWNER_DECISION_REGISTER.md#od-wbi-006--central-webhook-gateway) |
| **Related findings** | WBI-P0-003, WBI-P0-004, WBI-P0-009, WBI-P0-013, WBI-P0-014, WBI-P0-030 |
| **Capabilities** | CAP-11, CAP-39, CAP-40, CAP-49 |
| **Implementation authorized** | **NO** |

---

## 1. Scope

Contract for the **central Meta webhook ingress gateway**: verification (GET), signed delivery (POST), durable acceptance, idempotency, dead-letter handling, operator replay, and tenancy routing. Supersedes per-org verify URLs and non-standard `phone_number_id` query coupling on GET (WBI-P0-003).

---

## 2. External interface

| Property | Value |
|----------|-------|
| **Public path (target)** | `GET|POST /api/v1/webhooks/whatsapp` (single global endpoint; exact path may match current prod) |
| **Auth** | Public edge; **cryptographic** verification only (no session cookies) |
| **Tenant binding** | **Never** from URL path slug, query `orgId`, or unauthenticated headers |

### 2.1 GET — Meta subscription verification

| Input (Meta standard) | Handling |
|-----------------------|----------|
| `hub.mode=subscribe` | Required |
| `hub.verify_token` | Compare to **app-level** verify secret (KMS/env); NOT per-org token in URL |
| `hub.challenge` | Return plain text challenge on success |

| Requirement | Notes |
|-------------|-------|
| **MUST NOT** require `phone_number_id` query parameter | Remediates WBI-P0-003 |
| **MAY** log org-agnostic success/failure | No tenant leakage in response body |
| Rate limit at edge | Recommended; out of WBI module scope but noted |

### 2.2 POST — Event delivery

| Header | Handling |
|--------|----------|
| `X-Hub-Signature-256` | HMAC-SHA256 of raw body with app secret; constant-time compare |
| `Content-Type` | `application/json` |

| Body | Handling |
|------|----------|
| Raw bytes | Preserve for signature verification before parse |
| Parsed `entry[].changes[]` | Extract `phone_number_id`, `metadata`, `messages`, `statuses`, `errors` |

---

## 3. Processing pipeline (normative)

```mermaid
flowchart LR
  subgraph edge [Edge HTTP handler]
    V[Verify signature]
    P[Parse JSON]
  end
  subgraph durable [Durable accept - OD-WBI-007]
    L[Insert ingress record]
    O[Outbox / queue publish]
  end
  subgraph async [Async worker]
    R[Resolve tenant]
    H[Domain handler]
  end
  V -->|fail| HTTP4xx
  V -->|ok| P
  P --> L
  L -->|commit| HTTP200
  L --> O
  O --> R --> H
```

| Stage | HTTP response rule |
|-------|-------------------|
| Invalid signature | **401/403** (no ledger row with valid processing) |
| Malformed JSON | **400** |
| Durable accept **committed** | **200** to Meta (even if async processing later fails) |
| Durable accept **not** committed | **5xx** (Meta retries) |

**Remediates WBI-P0-030:** returning HTTP 200 while processing failed without durable accept is **forbidden** in target architecture. Either durable row exists (then 200 + DLQ/replay) or return 5xx.

---

## 4. Durable accept (OD-WBI-006 + OD-WBI-007)

| Field (logical ingress record) | Purpose |
|--------------------------------|---------|
| `id` | Internal UUID |
| `externalEventId` | Dedupe key (derived from Meta message id / status id / stable hash policy) |
| `receivedAt` | Server timestamp |
| `payload` | JSON (retention per compliance — separate policy) |
| `signatureValid` | Boolean |
| `phoneNumberId` | Extracted for indexing |
| `organizationId` | Nullable until routing |
| `processingState` | FSM — see [`LOGICAL_DOMAIN_AND_DATA_MODEL.md`](LOGICAL_DOMAIN_AND_DATA_MODEL.md) |
| `processedAt` / `processingError` | Worker outcome |

**Transactional rule:** HTTP 200 POST **only after** ingress insert (and optional outbox in same transaction).

---

## 5. Idempotency

| Mechanism | Rule |
|-----------|------|
| `externalEventId` unique constraint | Second delivery → no duplicate business side effects |
| Concurrent duplicate inserts | On unique violation, load existing row; if `processedAt` null, ensure job enqueued (WBI-P0-014) |
| Message-level dedupe | Inbound `wamid` / context id matches `WhatsAppMessage.providerMessageId` |
| Status webhooks | Apply monotonic state machine on `providerMessageId` (ignore regressions) |

---

## 6. Tenant routing (fail-closed)

After durable accept, async router:

1. Resolve `phone_number_id` → exactly one **active** `WhatsAppPhoneNumber` registry row (OD-WBI-001).
2. Validate `organizationId` + entitlement + lifecycle (see [`MULTI_TENANT_ARCHITECTURE.md`](MULTI_TENANT_ARCHITECTURE.md)).
3. On failure → `QUARANTINED` state; **no** conversation write.

**Never:** trust `metadata` fields that could be attacker-controlled without matching registry.

---

## 7. DLQ, retry, operator replay (OD-WBI-007)

| Concept | Definition |
|---------|------------|
| **Retryable failure** | Transient DB, downstream timeout, projection failure |
| **Non-retryable** | Schema violation, definitive business rule block |
| **DLQ** | Ingress or job queue with `processingState=DLQ` after max attempts |
| **Operator replay** | RBAC-scoped action: re-enqueue processing for ingress id(s) in tenant scope; Master Admin for quarantine |

| Control | Requirement |
|---------|-------------|
| Max attempts / backoff | Exponential; jitter; cap |
| Replay audit | Who, when, ingress ids, reason |
| Replay idempotency | Same `externalEventId` — handlers must be safe |

---

## 8. Sequence scenarios (contract test catalog)

Each scenario is a **mandatory** acceptance case for future implementation certification.

### S1 — Standard GET verify

| Step | Actor | Action |
|------|-------|--------|
| 1 | Meta | `GET ?hub.mode=subscribe&hub.verify_token=VALID&hub.challenge=12345` |
| 2 | Gateway | Validates token against app secret |
| 3 | Gateway | Response body `12345`, HTTP 200 |

### S2 — GET verify invalid token

| Step | Action | Expected |
|------|--------|----------|
| 1 | Meta sends wrong `hub.verify_token` | HTTP 403; no challenge body |

### S3 — POST valid message webhook

| Step | Action | Expected |
|------|--------|----------|
| 1 | Valid HMAC, payload with known `phone_number_id` | Ingress inserted |
| 2 | HTTP response | 200 immediately after commit |
| 3 | Worker | Conversation/message created under correct `organizationId` |

### S4 — POST invalid signature

| Step | Action | Expected |
|------|--------|----------|
| 1 | Tampered body or bad signature | 401/403; no ingress row |

### S5 — Unknown `phone_number_id`

| Step | Action | Expected |
|------|--------|----------|
| 1 | Valid signature, unknown id | Ingress + QUARANTINE; HTTP 200 after accept |
| 2 | Worker | No tenant message write |

### S6 — Ambiguous registry (duplicate active ids)

| Step | Action | Expected |
|------|--------|----------|
| 1 | Valid signature, id matching 2+ registry rows | QUARANTINE ambiguous; alert |

### S7 — Duplicate Meta delivery (idempotency)

| Step | Action | Expected |
|------|--------|----------|
| 1 | Same `externalEventId` POST twice | One ingress row; second is no-op side effects |
| 2 | Both HTTP | 200 after durable accept |

### S8 — Concurrent duplicate POST (race)

| Step | Action | Expected |
|------|--------|----------|
| 1 | Two replicas same event simultaneously | One wins insert; other unique-violation path enqueues single process job |

### S9 — Durable accept then worker failure

| Step | Action | Expected |
|------|--------|----------|
| 1 | Handler throws after accept | HTTP already 200 to Meta |
| 2 | Worker | Retry → DLQ |
| 3 | Operator replay | Succeeds without duplicate message |

### S10 — DB unavailable on accept

| Step | Action | Expected |
|------|--------|----------|
| 1 | Insert fails | HTTP 5xx; Meta retries |
| 2 | Meta retry | Eventually single accept |

### S11 — Status webhook before outbound row exists

| Step | Action | Expected |
|------|--------|----------|
| 1 | Early `statuses` delivery | Buffer or retry; no orphan tenant corruption |

### S12 — Out-of-order status (DELIVERED before SENT)

| Step | Action | Expected |
|------|--------|----------|
| 1 | Non-monotonic status | Apply monotonic merge rules |

### S13 — Entitlement suspended org

| Step | Action | Expected |
|------|--------|----------|
| 1 | Valid known number, org not entitled | Per suspension policy: accept + no outbound automation; no cross-tenant routing |

### S14 — Phone lifecycle SUSPENDED

| Step | Action | Expected |
|------|--------|----------|
| 1 | Inbound on suspended number | Routed to org; outbound blocked |

### S15 — Oversized / malformed payload

| Step | Action | Expected |
|------|--------|----------|
| 1 | JSON parse error | 400; no accept |
| 2 | Payload exceeds limit | 413/400 per platform policy |

### S16 — `account_update` (Embedded Signup)

| Step | Action | Expected |
|------|--------|----------|
| 1 | ES completion event | Updates WABA/phone registry FSM (OD-WBI-003); no tenant guess from payload alone without verified ids |

---

## 9. Observability

| Metric / log | Purpose |
|--------------|---------|
| `wbi_webhook_accept_total{result}` | Volume |
| `wbi_webhook_quarantine_total{reason}` | Unknown vs ambiguous |
| `wbi_webhook_dlq_depth` | Backlog |
| Correlation id | Ingress id in all worker logs |

---

## 10. Implementation authorization

| Item | Status |
|------|--------|
| Gateway contract as target | **Documented** |
| Runtime gateway implementation | **NOT AUTHORIZED** |
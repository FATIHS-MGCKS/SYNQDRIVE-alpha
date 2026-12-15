# POPS-P1 — Incident identity, correlation, and deduplication

**Owner binding:** INC-01 (B + D)

## Identity layers

| Layer | Identifier | Stability | Consumer |
|-------|------------|-----------|----------|
| Public | `publicId` | Stable across lifecycle; survives dedupe merge as alias redirect | URL `incidentId`, Dashboard, APIs |
| Internal | `id` (UUID) | Immutable | DB FK |
| Fingerprint | `fingerprint` | Stable for “same underlying condition” | Ingestion idempotency |
| Domain refs | `(domain, refType, refId)` | Federated | Diagnostics |

## Fingerprint construction

```
fingerprint = sha256(
  sourceSystem + "|" +
  normalizedSubjectKey + "|" +
  optional:organizationId
)
```

**Subject key examples:**

| Source | Subject key material |
|--------|---------------------|
| Monitoring alert | `alertRuleId` + `resourceKey` (vehicle id when present — addresses F15/P0B-AF08) |
| Billing | `billingIncidentKind` + org scope (not merely “count > 0”) |
| Support | `supportQueue` + severity bucket |
| Queue | `queueName` + failure class |

P0B gap: projection recomputed identities each request — persistence stores fingerprint registry (`07_`).

## Dedupe policies

| Scenario | Action |
|----------|--------|
| Same fingerprint, open incident exists | Append `observation` event; update `last_occurred_at` |
| Same fingerprint, only resolved exists within reopen window | **P2 policy** — default create new incident with `supersedes` link |
| Conflicting severity | Raise severity monotonically; event audit |
| Duplicate deliveries (webhook retry) | Idempotency key suppresses duplicate events |

## Correlation (not full merge)

**Correlation group** (`correlationId` optional): operator-initiated or rule-based linkage (e.g., billing + monitoring for same org). Does **not** imply shared lifecycle — each incident retains own state unless explicitly merged (P2 tool).

## Vehicle and org context

| Finding | Target |
|---------|--------|
| F15 no vehicle on DTO | `subject.vehicleId` optional on read model + diagnostic provider |
| F16 queue context | Domain ref `queue:{name}` + System tab drill-down |
| Empty `organizationIds` | Ingestion must populate from domain when known |

## Dashboard / Ops parity (XWS-01)

Same `publicId` must represent same incident on Action Center and Ops after migration — ingestion single writer eliminates input-path divergence (`14_`).

## Regression tests (P2)

- Fingerprint stability across refresh (P0B-AF01).
- No duplicate rows for repeated billing poll.
- Vehicle-bearing alert appears in drawer subject block.
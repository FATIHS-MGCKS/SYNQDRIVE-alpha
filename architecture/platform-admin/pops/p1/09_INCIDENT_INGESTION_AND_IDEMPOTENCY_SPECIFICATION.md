# POPS-P1 — Incident ingestion and idempotency specification

**Binding:** INC-01, INC-02  
**Aligns:** `05_`, `07_`, `08_`, `10_`, `26_`

## Purpose

Single coherent contract for ingesting operational signals into the **Central Incident Authority** without duplicate incidents, inflated occurrence counts, or conflated observation with occurrence.

## Event taxonomy

| Kind | Definition | Persists as | Affects `occurrenceCount` |
|------|------------|-------------|---------------------------|
| **Source business event** | Authoritative domain fact (e.g. Stripe webhook failure record) | Reference link + optional `incident_event` TYPE=`SOURCE_LINKED` | Only if policy maps 1:1 to new occurrence |
| **Genuine new occurrence** | Same fingerprint, new distinct failure episode per domain rules | `incident_event` TYPE=`OCCURRENCE` | **+1** |
| **Duplicate delivery** | Retry/replay of identical source payload with same idempotency key | **No new event** (idempotent ack) | **0** |
| **Monitoring observation** | Periodic evaluator sees condition still true | `incident_event` TYPE=`OBSERVATION` or aggregated observation row | **0** (updates `lastObservedAt` only) |
| **Threshold evaluation** | Rule evaluated (may be false→true transition) | `incident_event` TYPE=`THRESHOLD_CROSS` on edge only | **+1** only on false→true (open episode) |
| **Lifecycle transition** | Operator or system changes lifecycle | `incident_event` TYPE=`LIFECYCLE` | **0** |
| **Recurrence** | Resolved/closed episode reopens per policy | `incident_event` TYPE=`RECURRENCE` + new episode link | **+1** new episode (not continuous open) |

**Prohibited:** Treating each monitoring poll as `OCCURRENCE`. Treating API refresh as timestamp authority.

## Identity layers

1. **Canonical incident `publicId`** — stable string (migration preserves existing projection keys where possible).
2. **Fingerprint** — deterministic hash of `(incidentType, normalizedScope, correlationDimensions…)` per `08_`.
3. **Source idempotency key** — `(sourceSystem, sourceEventId)` when domain provides stable IDs (Stripe event id, queue job id, etc.).
4. **Ingestion dedupe key** — `UNIQUE(source_system, idempotency_key)` on ingestion ledger table (logical).

Duplicate delivery: same idempotency key → **200 idempotent**, no new `incident_event`.

## Occurrence semantics

- `occurrenceCount` increments **only** on `OCCURRENCE`, `THRESHOLD_CROSS` (false→true), or `RECURRENCE` opening a new episode.
- `lastOccurredAt` updates on occurrence events only.
- `lastObservedAt` updates on `OBSERVATION` without incrementing count.
- `evaluatedAt` on health evaluations **never** copied to `occurredAt`.

## Observation aggregation

Monitoring sources SHOULD emit observations at most on **state change** or **bounded rollup window** (e.g. 15m aggregate) — not every poll. Poll records may update read-model freshness only (`isStale`), not append unbounded `incident_event` rows.

## Transactions and concurrency

| Step | Guarantee |
|------|-----------|
| Ingest | Single DB transaction: idempotency insert → incident upsert → event append |
| Concurrent duplicate keys | Second writer hits unique constraint → read existing → return |
| Out-of-order | Events stored with `sourceSequence` / `occurredAt`; lifecycle FSM validates transitions |
| Restart | At-least-once sources safe via idempotency keys; consumers replay-safe |

## Retry safety

All ingestion handlers **must** be idempotent. Stripe webhooks, internal bus, and batch importers supply keys. Missing keys: derive bounded fingerprint from normalized payload hash **only** when domain accepts collision risk (documented per source).

## API alignment (`26_`)

- `POST /internal/.../incidents/ingest` (logical) — requires idempotency key header or body field.
- Read APIs never trigger ingestion as side effect.

## Migration (M1 dual-read)

Projection composer may still run; **write authority** moves to ingestion only at M2. Diff compares `publicId` sets — not occurrence counts from projection.

## Acceptance tests (future)

Idempotency replay, observation without count increment, threshold edge, recurrence vs continuous open, concurrent ingest (see `36_`).
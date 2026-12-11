# PRS — infrastructure contract

**Owner:** PRS-OD-018

## Allowed infrastructure

| Component | Use |
|-----------|-----|
| PostgreSQL | Canonical persistence |
| Redis | Idempotency, rate limits, geocode cache |
| BullMQ | Import parse, geocode, Mistral jobs |
| Existing NestJS deployment | Same monolith module `prospects` + `ai` integration |

**Prohibited:** separate DB, microservice, extra VPS, vector DB for PRS.

## Queues (proposed)

- `prospects.ingestion`
- `prospects.geocode`
- `prospects.ai.research`

Job dedupe via `jobId = hash(prospectId, flow, inputRevision)`.

## Multi-replica

- Stateless API replicas; queue consumers with concurrency limits.
- Distributed locks (Redis) for merge/conversion critical sections.

## Capacity (design envelopes — not measured)

| Workload | Target proposal |
|----------|-----------------|
| List API p95 | < 300ms @ 10k prospects |
| Import batch 500 rows | < 120s excl. Mistral |
| Mistral job timeout | align `agent` + custom cap (OPEN_PARAMS) |

## Monitoring

Reuse platform Prometheus patterns; metrics: import throughput, AI job failures, geocode errors.

## PRS Mistral budget (PRS-OP-004)

Dedicated **platform-global** namespace on existing AI limits infrastructure (no separate billing product).

| Config key | Initial value |
|------------|---------------|
| `PRS_AI_MONTHLY_BUDGET_EUR` | 30.00 |
| `PRS_AI_WARNING_THRESHOLD_PERCENT` | 80 |
| `PRS_AI_WARNING_THRESHOLD_EUR` | 24.00 |
| `PRS_AI_ADMISSION_LIMIT_PERCENT` | 100 |

**Accounting components (implementation must track):** input/output tokens; native `web_search` tool invocations; other billable provider operations; retries/partials.

**Concurrency:** reserve estimated cost before job admission; reconcile after completion; Redis + durable ledger for multi-replica safety.

**Isolation:** PRS budget exhaustion disables **PRS research jobs only** — not fleet/chat/document AI consumers.

## Production lifecycle (PRS-OP-016)

| Phase | Role |
|-------|------|
| P1 | Target architecture + parameter consolidation (**current**) |
| P2 | Master implementation plan + **explicit admission** |
| P3–P8 | Governed implementation/certification **after** P2 admission |
| P9 | **Separate** Owner production strategy, migration, cutover, release admission |

No P1 selection of cutover timestamp, migration order, or progressive vs single release.
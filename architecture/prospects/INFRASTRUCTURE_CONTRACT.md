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
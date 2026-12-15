# POPS-P1 — Canonical health authority architecture

**Owner binding:** HEALTH-01 (C)

## Problem statement (P0B)

Multiple divergent health narratives: platform evaluators, Ops `computeGlobalState`, incident severities, partial `unknown` domains (F14, F18, F25, P0B-AF07).

## Target: single Health Authority publisher

```mermaid
flowchart TB
  EV[Existing domain evaluators]
  FAC[Health Aggregation Facade]
  PUB[Snapshot publisher]
  CACHE[Auth-aware cache]
  API[PlatformHealthReadV1]
  EV --> FAC
  FAC --> PUB --> CACHE --> API
  API --> MAD[Master Dashboard]
  API --> OPS[Operations Center]
```

**Rule:** Reuse evaluators — **no competing scoring engine**.

## Six required dimensions (minimum)

| Dimension | Typical inputs |
|-----------|----------------|
| `platform_core` | API, auth, DB connectivity |
| `workers_queues` | BullMQ depth, failures, scheduler role |
| `integrations` | DIMO/HM/Stripe connectivity, last sync |
| `monitoring_alerts` | Active alert pressure |
| `resilience` | Backup, TLS, DR signals |
| `commercial_risk` | Billing drift signals (read-only) |

Each dimension exposes: `status`, `reasonRefs[]`, `evaluatedAt`, `evidenceRefs[]`.

## Activation vs health

| Concept | Meaning |
|---------|---------|
| Integration **activated** | Licensed / entitled to run |
| Integration **health** | Runtime success/failure |

Optional integration **non-penalty:** inactive integrations do not downgrade overall to `critical` solely for being off (P0B partial risk).

## Overall status derivation

Documented precedence matrix in `16_` — replaces opaque OR logic.

## Relationship to incidents

- Health dimensions may **raise** incidents via ingestion adapters.
- Incident list severity does **not** override health dimension status (XWS-04).

## Freshness

Publisher sets snapshot `evaluatedAt`; consumers display staleness when age > SLA (`P0B-AF02` addresses `isStale`).

## Failure modes

| Condition | Behavior |
|-----------|----------|
| Evaluator throws | Dimension `degraded` + reason ref; fail closed on invented green |
| Resilience null input | Do not emit resilience incidents conflicting with dimension (`P0B-AF07`) |
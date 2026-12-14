# POPS-P0B — Vehicle telemetry and worker operations audit

**Verdict:** **TELEMETRY_PARTIAL** | **WORKER_QUEUE_SPLIT**

## Chains audited (code)

- DIMO / HM / Smartcar ingestion paths referenced from ops health and monitoring alerts.
- Polling workers, enrichment queues (BullMQ), Redis, PostgreSQL; ClickHouse optional analytics path noted as non-blocking for hub critical path.

## Confirmed findings

| Theme | Status |
|-------|--------|
| Vehicles missing expected telemetry interval | **CONFIRMED_DEFECT** (signal present; per-vehicle IDs not on incident DTO — F15) |
| Enrichment jobs pending beyond threshold | **CONFIRMED_DEFECT** (F14); drawer lacks job-level context (F16) |
| Workers tab “healthy” vs queue alert critical | **ARCHITECTURAL_INCONSISTENCY** |
| `getWorkers()` vs queue metrics | Documented P0A; **still CONFIRMED** |

## Evidence

- `PlatformOpsService` / monitoring alert producers (backend sub-agent trace).
- P0A integration and worker inventory sections.

## Ownership

Vehicle integration workstreams (DIMO, HM, Smartcar); platform workers/queues — Core processing; POPS — aggregation/presentation only.

## Limitations

No production queue depth snapshot; no job ID sampling in P0B pass.
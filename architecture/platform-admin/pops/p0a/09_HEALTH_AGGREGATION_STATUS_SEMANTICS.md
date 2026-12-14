# POPS-P0A — Health aggregation & status semantics

## Chains

1. **Canonical evaluator** — `evaluatePlatformOperationalStatus` (shared package): freshness-aware CRITICAL > DEGRADED > HEALTHY; stale critical → UNKNOWN contribution.
2. **Monitoring `systemHealth`** — error rate, unhealthy workers, `enrichmentFailed`, stale vehicle ratio → warning/critical inputs.
3. **Domain chips** — `computeDomainStatus`: runtime, worker, dimo, billing, backup (+ support if provided).
4. **Ops `globalPlatformState`** — any critical **incident** OR critical domain → **critical** (can exceed domain chip optimism — F25).
5. **Processing vs enrichment** — Worker domain uses queue **observed** status; enrichment backlog alert is separate **alert incident** (F14).

## State vocabulary in UI

| State | Used for |
|-------|----------|
| healthy | domains, services, global |
| degraded | domains, global |
| critical | domains, global, incidents |
| unknown | edge, missing readiness, module errors |

**Not distinguished in UI:** DISABLED, NOT_CONFIGURED, NOT_MONITORED, MAINTENANCE (discovery hypotheses only).

## Screenshot scenario (F14 / F25)

- **Core/processing domains healthy** + **zero failed BullMQ jobs** compatible with **pending enrichment** alert and **billing reconciliation critical incident** forcing **global critical**.

## Threshold provenance

- Queue: `queue-monitoring-thresholds.ts` (aligned with OD-MD-QUEUE-THRESHOLD-ALIGN intent).
- Enrichment stuck: `delayedOrStuckJobs > 10` in `getMonitoringAlerts`.
- Billing: any open reconciliation drift → **critical** domain + source incident.

## P0B tasks

- Validate evaluator input on ops overview path (`resilience: null` in compose?).
- Document operator-facing explanation when global critical but domain chips green.
- Map unknown services (nginx/tls/notifications/voice/HM) to readiness vs integration config.
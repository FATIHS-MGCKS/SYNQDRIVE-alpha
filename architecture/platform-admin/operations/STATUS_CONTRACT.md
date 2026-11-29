# Operational status contract (proposed target)

**Status:** PROPOSED — **not implemented** in authority bootstrap PR  
**Package (proposed):** `shared/platform-operational-status/`  
**Evaluator owner (proposed):** Platform Admin → Platform Operations sub-domain (`PlatformOpsService` or dedicated evaluator service called from it)

## Approved safety principles (OD2 — PROPOSED until owner sign-off)

1. Fresh confirmed CRITICAL evidence takes precedence.
2. Else fresh confirmed DEGRADED.
3. Else required missing/stale/incomplete → current UNKNOWN (coverage may be INCOMPLETE).
4. HEALTHY requires all required applicable signals fresh with complete required coverage.
5. Empty applicable coverage cannot establish HEALTHY.
6. Configured optional services may contribute fresh negative evidence.
7. Optional unconfigured does not degrade unrelated domains.
8. Required unconfigured monitoring cannot be excluded.
9. Replica-local healthy cannot certify platform-wide health.
10. Current vs last-known remain separate (AC16 target).
11. Commercial attention separate from technical health (OD7).
12. Dashboard, sidebar, Platform Ops, Vehicles consume equivalent projection.

## Current vs target

| Aspect | `main` (CONFIRMED) | Target (PROPOSED) |
|--------|-------------------|-------------------|
| Evaluators | Six paths + PR #2547 seventh | One canonical evaluator |
| Dashboard | Computes `computeDomainStatus`, overrides overall | Read-only projection |
| Platform Ops | Imports dashboard helpers | Owns evaluator; exports projection |
| Frontend cache | 5m stale hint | Per-signal `freshUntil` / UNKNOWN |
| Package name | N/A (PR: `shared/master-dashboard`) | `shared/platform-operational-status/` |

## Fields (proposed signal model)

`signalId`, `domain`, `required`, `applicability`, `requiredScope`, `observedScope`, `coverage`, `observedStatus`, `freshness`, `sourceObservedAt`, `lastSuccessfulObservationAt`, `lastAttemptedObservationAt`, `freshUntil`, `lastKnownStatus`

## Forbidden in implementation (when authorized)

- `freshness !== 'STALE'` as HEALTHY gate
- Generic `DEFAULT_FRESH_MS` for all sources
- Dropping optional configured failures from severity
- `workers_not_enabled` as NOT_APPLICABLE for platform queue coverage
- Post-evaluator alert/incident overrides outside contract
- Dashboard-specific imports in Vehicles domain service
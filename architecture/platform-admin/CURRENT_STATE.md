# Platform Admin — current state

**Recorded at:** 2026-11-29 (authority bootstrap)  
**Repository baseline:** `origin/main` @ `aa1e105e9d85ddec1077038b60cc5dea843c4d39`  
**Production baseline:** `e8c2422064309501dc31685ddca4ab16966b3cea` @ `/opt/synqdrive/releases/20261128120347_v4994`

## Executive summary

Platform Admin is a **large NestJS module** exposing ~69 Master Admin HTTP routes, composing operational dashboard JSON from health, queues, billing overview, resilience, connectivity, support, and activity sources. **Six separate overall-status evaluation paths** exist on `main`; Platform Operations **imports dashboard helpers** (`computeDomainStatus`, `buildDashboardIncidents`), inverting the intended dependency direction. Master Dashboard and sidebar consume `GET /admin/dashboard/operational` via a module-global frontend cache with a **generic 5-minute stale hint** (not source-grounded).

**Target architecture (proposed, not implemented):** single evaluator under Platform Operations; package at `shared/platform-operational-status/`; dashboard/sidebar/vehicles as consumers only.

## Component hierarchy (repository)

- **Controllers:** `PlatformAdminController`, `SecurityGovernanceController`, `PlatformIntegrationsController`
- **Operations:** `PlatformOpsService`, alertmanager/infrastructure/DI-S4 satellites
- **Composition:** `PlatformDashboardService`, `PlatformConnectivitySummaryService`, `PlatformResilienceStatusService`
- **Health aggregation:** `PlatformAdminService.getPlatformHealth`
- **Producers (external modules):** `HealthService`, `QueueMonitoringService`, `BillingAdminService`, `DimoAuthService`, metrics cron, Prometheus rules

## Status evaluation paths on `main` (CONFIRMED)

1. `PlatformAdminService.getPlatformHealth` — readiness + monitoring + queues + alerts
2. `computeDomainStatus` in `platform-dashboard.service.ts`
3. `getOperationalDashboard` overall override (billing failed payments → critical)
4. `PlatformOpsService.computeGlobalState`
5. `VehiclesOperationalService.loadPlatformDimoContext` (token + errorRate>15)
6. Frontend `operationalToNavBadgeState` + fetch-failure → critical

**PR #2547 (proposed):** adds seventh path via `shared/master-dashboard/*` — still bypassed/overridden in places; **not merged**.

## Authorization (CONFIRMED)

- Class-level: `MASTER_ADMIN` + `MasterAdminMfaGuard` with `MASTER_PLATFORM_SETTINGS` on `PlatformAdminController`
- MFA enforced on **mutations** and sensitive reads per `MasterAdminMfaGuard` flags
- `SecurityGovernanceController` adds step-up on user/security mutations; billing grant/revoke MFA without StepUpGuard on route
- `PlatformIntegrationsController`: MASTER_ADMIN only, no MFA action metadata

## Production vs repository (reconciled)

| Observation | Production @ `e8c24220` | `origin/main` @ `aa1e105` |
|-------------|-------------------------|---------------------------|
| Dual replicas 3001/3002 | CONFIRMED up | Same PM2/ecosystem config |
| Readiness | ok both; LEADER/FOLLOWER | Same code path |
| Workers enabled metric | 1 on both targets | `RuntimeStatusRegistry` |
| DIMO poll 1h | 100 rows, latest ~16:55Z | Same DB-backed monitoring |
| Billing failed payments | **0** in DB | Same query semantics |
| Stripe webhook FAILED | **4** (historical, newest 2026-10-18) | Count used in dashboard if >0 → critical |
| Repo ahead of prod | — | +48 commits; **not** platform status logic |

## Failure and recovery (CONFIRMED behaviors)

- Queue Redis errors → zero counts, `idle` status (false healthy risk)
- `getOperationalDashboard` uses `Promise.allSettled`; partial modules → `moduleErrors` + `unknown` domains
- Sidebar fetch error → `platformCritical: true`
- Resilience: textfile `synqdrive_backup.prom` or JSON env path; missing → all `unknown`

## Explicit non-claims

- No claim that current overall status is safety-correct for P2A
- No claim of `AUTHORITY_ACTIVE`
- No claim that PR #2547 contract is authoritative

## Open gaps

See [contradictions/KNOWLEDGE_GAPS.md](contradictions/KNOWLEDGE_GAPS.md), [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) OD2–OD9.
# Platform Admin — current state

**Recorded at:** 2026-11-29 (authority bootstrap)  
**Repository baseline:** `origin/main` @ `aa1e105e9d85ddec1077038b60cc5dea843c4d39`  
**Production baseline:** `e8c2422064309501dc31685ddca4ab16966b3cea` @ `/opt/synqdrive/releases/20261128120347_v4994`

## Executive summary

Platform Admin is a **large NestJS module** exposing ~69 Master Admin HTTP routes, composing operational dashboard JSON from health, queues, billing overview, resilience, connectivity, support, and activity sources. **Six separate overall-status evaluation paths** exist on `main`. PR #2547's R1 branch introduces the approved shared evaluator, moves projection helpers under Platform Operations ownership, and makes Dashboard reuse that evaluation; it remains **not merged**. Master Dashboard and sidebar consume `GET /admin/dashboard/operational` via a **session-bound in-memory cache** with canonical client projection (`operational-client-projection.ts`), per-source freshness (OD3 conservative), last-known critical retention, and auth-generation isolation. Observations do not survive full reload (R2 limitation).

**Target architecture:** single evaluator under Platform Operations; package at `shared/platform-operational-status/`; dashboard/sidebar/vehicles as consumers only. The R1 backend path is implemented on PR #2547 but is not merged, deployed, or production-verified.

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

**PR #2547 (R1+R2+R3):** canonical package is `shared/platform-operational-status/`; Platform Dashboard reuses `getPlatformHealth().statusEvaluation`; projection helpers are Platform Operations-owned with backend mirror sync guard. **R2 owner-approved final remediation (2026-11-30):** OD-R2-01..05 recorded — evidence [`P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md`](evidence/P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION_2026-11-30.md). **R3 final acceptance certification (2026-11-30):** explicit S01–S15 / AC01–AC22 traceability, composer contract tests, nine-locale StatusHero, Playwright E01–E16 — evidence [`P2A_R3_FINAL_ACCEPTANCE_CERTIFICATION_2026-11-30.md`](evidence/P2A_R3_FINAL_ACCEPTANCE_CERTIFICATION_2026-11-30.md), matrix [`P2A_ACCEPTANCE_TRACEABILITY_MATRIX.md`](evidence/P2A_ACCEPTANCE_TRACEABILITY_MATRIX.md). **R3 certification correction closeout (2026-11-30):** producer-backed AC tests, semantic Playwright + 64/64 screenshot matrix, axe fingerprint baseline compare, individual A01–A20 rows — same evidence bundle updated. **MERGE_HOLD**; P3 OD-R2-01/02 not implemented; **not merged**.

## Authorization (CONFIRMED)

- Class-level: `MASTER_ADMIN` + `MasterAdminMfaGuard` with `MASTER_PLATFORM_SETTINGS` on `PlatformAdminController`
- MFA enforced on **mutations** and sensitive reads per `MasterAdminMfaGuard` flags
- `SecurityGovernanceController` adds step-up on user/security mutations; billing grant/revoke MFA without StepUpGuard on route
- `PlatformIntegrationsController`: MASTER_ADMIN only, no MFA action metadata
- **P2B.1 (2026-11-30):** HTTP certification AUTH01–AUTH16 on dashboard/health/ops reads; billing delegate denied; `RolesGuard` requires `platformRole` for `MASTER_ADMIN` (not forged `membershipRole`); evidence [`evidence/P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md`](evidence/P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md)
- **P2B.2 (2026-12-01):** Client operational cache `AbortSignal` transport cancellation on auth reset; CACHE01–CACHE20; R9 global cache authority spec (no principal fields); SEAL-06 renderHook isolation repair; evidence [`evidence/P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md`](evidence/P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md)
- **P2B.3 (merged 2026-12-02 @ `49bcd5f22`):** Caller deadlines, admission capacity PAD-DEC-025; evidence [`evidence/P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md`](evidence/P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md)
- **P2B.4 (merged 2026-12-03 @ `0886d3a15`):** Consumer-safe error contract OD-P2B-08; SEC01–SEC20; evidence [`evidence/P2B4_ERROR_REDACTION_INFORMATION_SECURITY_2026-12-02.md`](evidence/P2B4_ERROR_REDACTION_INFORMATION_SECURITY_2026-12-02.md)
- **P2B.5 (branch):** Integrated certification entrypoint + permanent CI workflow (PAD-DEC-024 / OD-P2B-09); evidence [`evidence/P2B5_INTEGRATED_CERTIFICATION_PERMANENT_CI_2026-12-03.md`](evidence/P2B5_INTEGRATED_CERTIFICATION_PERMANENT_CI_2026-12-03.md)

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

- `main`: Queue Redis errors → zero counts, `idle` status (false healthy risk)
- PR #2547 R1 edge seal: complete expected queue coverage is required for `observed`; mixed reads are `partial`; unavailable counters are `null`; retained failed-job history does not set current severity
- `getOperationalDashboard` uses `Promise.allSettled`; partial modules → `moduleErrors` + `unknown` domains
- Sidebar fetch error → `platformCritical: true`
- Resilience: textfile `synqdrive_backup.prom` or JSON env path; missing → all `unknown`

## Explicit non-claims

- No claim that current overall status is safety-correct for P2A
- No claim of `AUTHORITY_ACTIVE`
- No claim that PR #2547 contract is authoritative

## Open gaps

See [contradictions/KNOWLEDGE_GAPS.md](contradictions/KNOWLEDGE_GAPS.md), [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) OD2–OD9.
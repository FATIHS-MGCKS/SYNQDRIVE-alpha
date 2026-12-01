# P2B.3 — Timeout and failure resilience (OD-P2B-04 / PAD-DEC-019)

**Status:** IMPLEMENTED (repository evidence; merge/deploy not performed in this workstream)  
**Branch:** `cursor/master-dashboard-p2b3-timeout-resilience-90d9`  
**Baseline:** `92ad08c13a6c888e0b87fa48c2f882391885e7e7`

## Configuration ownership

| Budget | Value | Owner |
|--------|-------|-------|
| `DEPENDENCY_TIMEOUT_MS` | 5000 | `shared/master-dashboard/p2b3-deadline-budget.config.ts` (mirrored backend) |
| `PLATFORM_HEALTH_TIMEOUT_MS` | 8000 | same |
| `DASHBOARD_COMPOSER_TIMEOUT_MS` | 12000 | same |
| `FRONTEND_REQUEST_TIMEOUT_MS` | 15000 | same |
| `OPERATIONAL_REFRESH_MS` | 60000 | same (unchanged product refresh) |

Validated by `validateMasterDashboardP2b3Budgets()` at load via `master-dashboard-p2b3.config.ts` (`registerAs('masterDashboardP2b3')`) and unit tests (TIME22 / `master-dashboard-p2b3.config.spec.ts`).

## Deadline propagation

- **Composer:** `PlatformDashboardService.composeOperationalDashboard` uses `createComposerDeadline` for nested `childBudgetMs` per dependency invocation.
- **Caller-side enforcement:** `withCallerDeadline` (Promise.race + timer cleanup); `moduleErrors.*` → `timeout` via `moduleErrorFromDependencyFailure`.
- **Parallelism:** Platform health and independent dependencies run concurrently; connectivity waits for platform health resolution then uses remaining child budget.
- **Not claimed:** Prisma/DB work and providers without AbortSignal support are **caller deadline only** (documented in `p2b3-deadline.ts`).

## Frontend

- `operational-cache.ts` applies `FRONTEND_REQUEST_TIMEOUT_MS` from dispatch start (`p2b3-frontend-budget.ts`); `mayCommitInflightOperationalResponse` blocks late HTTP success; localized `master.dashboard.operationalRequestDeadlineExceeded` (9 locales); distinguishes deadline from supersession/auth via `inflightDispatchOutcome` + abort reason.

## Preserved

- Canonical `platform-operational-status.evaluator` / projection — no second status authority.
- P2B.2 cache/session isolation, R9 contracts, PAD-DEC-011–024.
- No new freshness TTLs, automatic dashboard retries, schema, or MFA policy changes.

## Tests (representative)

- `backend/src/synq/master-dashboard/p2b3-deadline.spec.ts`
- `backend/src/modules/platform-admin/master-dashboard-p2b3-timeout.p2b3.spec.ts` (TIME01–TIME11+)
- `frontend/src/master/dashboard/operational-cache.p2b3.test.ts`
- Mirror: `p2b3-deadline-budget.mirror.sync.spec.ts`

## Remediation seal (P2B3 runtime architecture — 2026-12-01)

| Fix | Summary |
|-----|---------|
| FIX01 | `master-dashboard-p2b3.config.ts` (`registerAs`) + env validation; shared defaults/mirror preserved |
| FIX02 | `p2b3-monotonic-clock.ts` + absolute `deadlineAtMs` composer budgets |
| FIX03 | `DashboardDependencyAdmission` — slot held until work completes (`maxInFlight` env, default 1) |
| FIX04 | End-to-end client deadline from dispatch start; `mayCommitInflightOperationalResponse`; i18n key all 9 locales |
| FIX05 | Corrected TIME09 (authoritative technical critical), TIME06 HTTP harness, frontend adversarial tests |
| FIX06 | **Partial** — see certification table below |

**OD-P2B-14 (PAD-DEC-025, OWNER_APPROVED 2026-12-01):** `MAX_IN_FLIGHT_PER_DEPENDENCY_PER_REPLICA=1`; fail-fast admission; no queue; slot held until actual work completes; rejected observations `admission_unavailable` / unknown; scope dashboard dependencies only — **not** a measured production SLA.

### Configuration ownership (FIX03)

| Surface | Authority | Notes |
|---------|-----------|--------|
| Backend runtime | `registerAs('masterDashboardP2b3')` + `ConfigModule` | Env validation at boot |
| Shared contract | `shared/master-dashboard/p2b3-deadline-budget.config.ts` | Canonical numeric defaults + cross-budget ordering |
| Backend mirror | `backend/src/synq/master-dashboard/p2b3-deadline-budget.config.ts` | Sync-guarded only |
| Frontend refresh/deadline | `p2b3-frontend-budget.ts` + `VITE_MASTER_DASHBOARD_P2B3_*` | Build-time Vite env; no Nest duplication in `PlatformDashboardService` constructor |

### FIX06 certification (agent run — Europe/Berlin 2026-12-01)

| Gate | Result | Notes |
|------|--------|-------|
| Backend P2B3 + composer jest (`p2b3`, `platform-dashboard.composer`) | **PASS** | 26/26 |
| Frontend `operational-cache.p2b3.test.ts` (TIME12–15) | **PASS** | 4/4 |
| `npm run i18n:check` | **PASS** | new key in 9 locales |
| Backend `tsc -p tsconfig.build.json` | **PASS** | |
| Frontend `tsc -b --noEmit` | **PASS** | |
| P2A / P2B1 30-case / P2B2 CACHE01–20 / Playwright 67 / R2×3 / full CI exact-head | **NOT RUN (this pass)** | mandatory before `INDEPENDENT_ACCEPTANCE_READY=YES` |
| Inherited IAM 13 + cross-product 21 baselines | **NOT RE-RUN** | documented on P2B.2 evidence — **not waived** |

### Admission + deadline seal (2026-12-01)

| Fix | Result |
|-----|--------|
| OD-P2B-14 / PAD-DEC-025 | Recorded **OWNER_APPROVED** |
| FIX01 admission lifecycle | `tryAcquire` + caller `Promise.race`; slot `release` on **work** `finally` only |
| FIX02 hard caller deadline | `Promise.race([runTransportWork(), hardCallerDeadline()])`; request-local lifecycle |
| FIX03 config | No constructor budget literals; `ConfigService` required |
| FIX04 inventory | `hardcoded-copy-inventory.json` restored to `origin/main` |
| Backend ADV01–04 + p2b3 suite | **27/27** local |
| Frontend dashboard vitest | **131/131** incl. ADV05 |

Full regression matrix (P2A, P2B1 30, P2B2 CACHE, Playwright 67, R2×3, exact-head CI) **not executed** this pass — `MERGE_HOLD` unchanged.
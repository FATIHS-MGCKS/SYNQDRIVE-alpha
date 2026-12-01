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

Validated by `validateMasterDashboardP2b3Budgets()` at load (backend `p2b3-deadline.ts`) and unit tests (TIME22).

## Deadline propagation

- **Composer:** `PlatformDashboardService.composeOperationalDashboard` uses `createComposerDeadline` for nested `childBudgetMs` per dependency invocation.
- **Caller-side enforcement:** `withCallerDeadline` (Promise.race + timer cleanup); `moduleErrors.*` → `timeout` via `moduleErrorFromDependencyFailure`.
- **Parallelism:** Platform health and independent dependencies run concurrently; connectivity waits for platform health resolution then uses remaining child budget.
- **Not claimed:** Prisma/DB work and providers without AbortSignal support are **caller deadline only** (documented in `p2b3-deadline.ts`).

## Frontend

- `operational-cache.ts` applies `FRONTEND_REQUEST_TIMEOUT_MS` via AbortController + deterministic `requestDeadlineFired` flag; distinguishes deadline from supersession/auth abort.

## Preserved

- Canonical `platform-operational-status.evaluator` / projection — no second status authority.
- P2B.2 cache/session isolation, R9 contracts, PAD-DEC-011–024.
- No new freshness TTLs, automatic dashboard retries, schema, or MFA policy changes.

## Tests (representative)

- `backend/src/synq/master-dashboard/p2b3-deadline.spec.ts`
- `backend/src/modules/platform-admin/master-dashboard-p2b3-timeout.p2b3.spec.ts` (TIME01–TIME11+)
- `frontend/src/master/dashboard/operational-cache.p2b3.test.ts`
- Mirror: `p2b3-deadline-budget.mirror.sync.spec.ts`

Full regression matrix (P2A, P2B1, P2B2, Playwright 67, CI exact-head) **not re-certified in this change set** — required before independent acceptance merge.
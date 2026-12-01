# P2B.2 — Cache authority and session transport isolation

**Date:** 2026-12-01  
**Baseline merge:** `7435e4da1ecd0b1720cefba405358d4c1871828b` (P2B.1 #2550)  
**Scope:** P2B.2 only — OD-P2B-05 transport cancellation; OD-P2B-03 cache inventory + R9 authority verification (no new server dashboard DTO cache)

## Cache inventory (OD-P2B-03)

| Store | Class | Principal/session binding | Notes |
|-------|--------|---------------------------|-------|
| `frontend/src/master/dashboard/operational-cache.ts` in-memory module | Principal/session-bound operational observations | Bound via `operationalIdentityKey`; cleared on auth reset | Request-local composition + projection tick only |
| `useMasterDashboardOperational` React local state | Request-local composition | Per hook instance | Unmount clears interval |
| `DimoR9WebhookHealthService` memory + Redis | Authorization-independent platform snapshot | No user/org fields in DTO | CACHE15/16 spec |
| Nest dashboard composer | No persistent server-side DTO cache | N/A | Per-request composition (unchanged) |

## Transport cancellation (OD-P2B-05)

- `AbortController` per operational dashboard inflight GET; aborted on logout (`clearAuthSession` / `resetOperationalDashboardAuthBoundary`), account switch (`beginAuthenticatedSession`), authorization downgrade, identity key change, superseded forced refresh.
- `AbortError` does not set `fetchError`, does not mark retained signals uncertain, does not commit stale payloads.
- Request-generation guards remain authoritative for late responses.

## Inherited baseline debt (documented, not waived)

From differential audit at P2B.1 merge hold review:

- IAM canonical `test:iam:security`: **13 failures** on `main` (stale mocks / harness drift).
- Cross-product HTTP matrix: **21 failures** on `main` (DI, routes, MFA expectation drift).

**Not modified in P2B.2** per scope. **OD-P2B-10..13** not waived without explicit owner approval.

## Acceptance

- `frontend/src/master/dashboard/operational-cache.p2b2.test.ts` — CACHE01–CACHE20 + `CACHE_PRE_TRANSPORT_RACE` (frontend matrix).
- `backend/.../r9-global-cache-sanitizer.spec.ts` + `dimo-r9-webhook-health.service.spec.ts` — CACHE15/16 (producer memory + Redis, canary sanitization).
- `operational-api-abort-signal.test.ts` — `fetch` `AbortSignal` propagation on operational GET.
- SEAL-06 test isolation: renderHook unmount hygiene in `operational-projection.r2.test.ts`.
- P2B.1 real-JWT + operational HTTP specs unchanged and re-run on HEAD.

## Targeted correction seal (P2B.2)

| Fix | Outcome |
|-----|---------|
| FIX01 pre-transport / post-import race | Synchronous inflight registration; per-dispatch `transportPromise` (no shared `await inflight`); generation checks before/after shared `loadOperationalApiModule()` |
| FIX02 transport abort | Abort-aware deferred mocks; original-signal assertions CACHE04–05; `operational-api-abort-signal` |
| FIX03 discriminating CACHE tests | Per-ID describes; multi-incident CACHE12; dashboard vs sidebar CACHE14; transport queue pattern for late isolation CACHE06/08/09/PRE |
| FIX04 R9 authority | `sanitizeR9GlobalCachePayload` on `DimoR9WebhookHealthService` store/read; removed manual-only cache-authority spec |
| Runtime security seal | `recoverFromUnauthorized` honors caller `AbortSignal` (pre-refresh, post-refresh, pre-retry); `operational-auth-recovery.a01-a10.test.ts` uses real `api.ts` + `fetch` stub; R9 explicit allowlist projection replaces denylist-only sanitization |

## Final boundary correction (F01–F05)

| ID | Outcome |
|----|---------|
| F01 | `fetchAndCache` returns canonical `storeCache` projection only; rejected producer snapshots fail closed (`R9_CACHE_PROJECTION_REJECTED`) |
| F02 | R9 sanitizer: contract webhook UUIDs, closed enums, known diagnostics/cohort codes only; no `SAFE_TEXT` arbitrary string admission |
| F03 | Invalid/missing `generatedAt` rejected; malformed `HEALTHY` evidence rejected; no synthetic timestamps |
| F04 | Post-retry abort gates; `request` / `requestResult` abort before step-up dispatch and response body parse |
| F05 | A04/A05/A07/A08 deterministic barriers; A11–A13 abort-retry/401/403 side-effect tests; CACHE16c/d parity + legacy HEALTHY rejection |

## Residual seal (post independent audit)

| Item | Outcome |
|------|---------|
| Lock contention | Fail-closed `R9_CACHE_PROJECTION_REJECTED` — no raw fallback |
| Alert projection | Closed `R9_AUTHORITATIVE_ALERT_CODES` + contract field/status enums |
| stableId | Bound to `r9DefinitionStableId` derivation |
| IAM cross-cut | [`USR_P2B2_SHARED_AUTH_TRANSPORT_P2B2_CROSSCUT.md`](../../users-and-invites/evidence/USR_P2B2_SHARED_AUTH_TRANSPORT_P2B2_CROSSCUT.md) |
| Regression | CACHE16e + sanitizer alert/stableId specs |
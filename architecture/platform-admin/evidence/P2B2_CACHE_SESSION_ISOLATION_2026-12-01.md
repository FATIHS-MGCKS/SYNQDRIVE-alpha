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

- `frontend/src/master/dashboard/operational-cache.p2b2.test.ts` — CACHE01–CACHE20 (CACHE15/16 backend spec).
- SEAL-06 test isolation: renderHook unmount hygiene in `operational-projection.r2.test.ts`.
- P2B.1 real-JWT + operational HTTP specs unchanged and re-run on HEAD.
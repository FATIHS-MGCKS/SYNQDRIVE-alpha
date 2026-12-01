# USR — Shared authentication transport (P2B.2 cross-cut)

**Date:** 2026-12-01  
**Scope:** Master Dashboard P2B.2 operational GET cancellation and 401 recovery only — **no MFA policy change** (PAD-DEC-017 / OD-P2B-02).

## Owning authority

IAM session transport remains under **users-and-invites** (`frontend/src/lib/auth-api-transport.ts`, `auth-session-refresh.ts`). Platform Admin P2B.2 consumes this transport via `frontend/src/lib/api.ts` (`request` / `requestResult`) and Master operational cache.

## P2B.2 behavioral delta (evidence-only)

| Surface | Change |
|---------|--------|
| `recoverFromUnauthorized` | Honors caller `AbortSignal`; abort checks before/after coalesced refresh and before/after idempotent GET retry; aborted paths avoid `clearAuthSession` on retry 401 |
| `retryAfterRefreshWithoutMutation` | Post-retry abort gate before session clear |
| `request` / `requestResult` | Abort before recovery, step-up dispatch, and async body parse |
| `clearAuthSession` | Unchanged contract; still calls `resetOperationalDashboardAuthBoundary()` |

## Regression evidence

- `frontend/src/lib/auth-api-transport.test.ts` (17 cases)
- `frontend/src/master/dashboard/operational-auth-recovery.a01-a10.test.ts` (A01–A13)

## Invariants preserved

- Single coalesced refresh per stale-access family (USR-P2E)
- No automatic POST replay on 401
- Step-up grant admission unchanged; only dispatch suppressed when aborted

**MERGE_HOLD / no deploy claim** — repository evidence only.
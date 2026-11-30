# P2A-R2 observation lifecycle and session safety — 2026-11-29

Status: **SUPERSEDED for FIX closure by [`P2A_R2_FINAL_SAFETY_SEAL_2026-11-29.md`](P2A_R2_FINAL_SAFETY_SEAL_2026-11-29.md)** — base R2 implementation on PR #2547; not merged, deployed, or production-verified

## Scope

- Canonical client projection in `shared/platform-operational-status/operational-client-projection.ts` with backend mirror sync guard.
- Session-bound in-memory operational cache (`operational-cache.ts`) — no localStorage or DB persistence.
- Dashboard and sidebar share `projectOperationalDashboardState` / `operationalToNavBadgeState` parity.
- Auth-boundary clears: `clearAuthSession`, `beginAuthenticatedSession` (`operational-auth-hook`).
- Billing-only principals do not fetch or retain Master Admin operational observations.

## Durability limitation

Retained last-known observations and merged partial states exist **only for the current browser session and authenticated identity generation**. Full page reload or process restart clears the in-memory store; this is intentional for R2 (no new persistence infrastructure).

## Findings addressed

| ID | Closure |
|----|---------|
| F06 | Manual refresh no longer wipes cache via `invalidateOperationalDashboard` |
| F08 | Failed refresh preserves last successful payload |
| F09 | Per-source `resolveObservationFreshness` (OD3 conservative); no generic 5m TTL |
| F10 | Dashboard and sidebar consume the same effective projection |
| F11 | Identity generation + session epoch isolation; late responses rejected |
| AC15 | Observation coverage surfaced in projection (`coverage`) |
| AC16 | Effective current status separated from `lastKnownCritical` display |

## Validation

- `operational-projection.r2.test.ts` exercises R2-01 .. R2-16 (matrix).
- Dashboard render regression + mirror sync + backend/frontend builds on branch head.
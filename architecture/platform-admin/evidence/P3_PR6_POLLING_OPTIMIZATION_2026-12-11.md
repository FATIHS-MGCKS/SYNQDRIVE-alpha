# P3-PR6 — polling optimization evidence

| Field | Value |
|-------|-------|
| DAG item | P3-PR6 |
| Predecessor | P3-PR5 merged @ `32af259bb6c69e754a80f99f5d6d407d2e8569b8` |
| Owner decision | **OD-MD-P3-POLL-BUDGET** — internal dashboard polling/DB/cache only |
| Acceptance | `P3-POLL-01` |

## Scope

- Shared polling budget: `shared/master-dashboard/master-dashboard-polling-budget.ts` (+ `backend/src/synq/master-dashboard/` mirror for Jest).
- Client operational cache: background interval uses non-forced fetch; skips network when cache is fresh within **60s** refresh budget or when `document.visibilityState === 'hidden'`.
- `useMasterNavBadges` scheduled poll uses `background` intent (was default `initial`) so refresh UI matches dashboard interval semantics.
- **Unchanged:** `OPERATIONAL_REFRESH_MS` (60s) and manual refresh still forces network.
- **P2C.5 E2E REF05:** advances fake clock 121s so a background fetch runs after coalesced first tick (P3-POLL-01).
- **Non-goals (no code changes):** DIMO/HM/telemetry/trip/provider ingestion cadence.

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
cd frontend && npx vitest run src/master/dashboard/master-dashboard-polling-optimization.p3.test.ts
```

Independent review: [`P3_PR6_INDEPENDENT_REVIEW_2026-12-11.md`](P3_PR6_INDEPENDENT_REVIEW_2026-12-11.md)
# Master Dashboard V2 P2C.5 — refresh UX (OD-P2C-04)

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MASTER_DASHBOARD_V2_P2C5_REFRESH_UX` |
| Owner decision | OD-P2C-04 |
| Baseline main (admission) | `f71adde0e868f8c08a411c0b9210d503da53b3e9` |
| Refresh authority | `frontend/src/master/dashboard/operational-cache.ts` (`OperationalFetchIntent`, `refreshUi` on snapshot) |

## P2C.4 baseline acceptance (canonical, main)

| Field | Value |
|-------|-------|
| PR | #2568 |
| Pre-merge exact-head | `4073cf400e662290562e23eb9be3d7a4ca06e42c` / run `48187677529` / aggregate `147946564102` |
| Post-merge main | `f71adde0e868f8c08a411c0b9210d503da53b3e9` / post-merge cert run `48250054448` (admission gate) |
| Outcome | 15/15 PASS at pre-merge head; main sync merged P2C.4 |

## Scope (bounded)

- Manual vs background refresh presentation on `MasterDashboardView` / `useMasterDashboardOperational`.
- **No** polling interval change (60s), **no** 15s frontend deadline change, **no** new cache authority, **no** backend contract changes.
- P3 polling optimization **deferred**.

## Implementation summary

| Layer | Change |
|-------|--------|
| `operational-cache.ts` | Optional `OperationalFetchIntent` on `fetchOperationalDashboard`; `refreshUi` on `OperationalDashboardSnapshot` |
| `useMasterDashboardOperational.ts` | `initial` / `manual` / `background` loads; `isManualRefreshing` / `isBackgroundRefreshing` |
| `MasterDashboardView.tsx` | Spinning manual refresh control; subtle background indicator (`aria-hidden`) |
| i18n | `master.dashboard.refresh.inProgress`, `master.dashboard.refresh.backgroundIndicator` (9 locales) |
| Tests | `master-dashboard-p2c5-refresh-ux.test.ts` (REF17, REF21, manual/background UI, retained data) |

## Acceptance matrix (REF01–REF22)

Executable coverage is primarily in `master-dashboard-p2c5-refresh-ux.test.ts` plus existing P2B2–P2B5 / P2C.4 suites for regression (REF12–REF16, REF20–REF21). Full dashboard certification workflow (P2A 67, screenshot 64, org nav 32, P2C.4 4, 15 gates) runs on PR exact-head.
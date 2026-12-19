# P8-PR3 — Action Center UI

| Field | Value |
|-------|-------|
| Inventory | P8-PR3 |
| Predecessors | P8-PR1 + P6-PR6 closed on `main`; P8-PR2 DAG closed @ `909a6e4fe` |
| Regression | **P8-UX-01** (hub IA with action center mounted) |
| FEUX screen ID | `master.dashboard.v2.actions` |
| Governance | **MCE V1.3** · MOI OPEN fragment-only on feature PR · no `PROGRESS_LEDGER` on feature |
| Gate | Playwright desktop-1280 + vitest `master-dashboard-v2-action-center.p8-pr3*` |

## Delivered (feature PR — target)

- **`frontend/src/master/dashboard-v2/action-center/`** — consumes `GET /admin/dashboard/read-model/v2/envelope` `action_center` slot (P6-ACT-01 / v1.1.0); summary metrics + prioritized list on **Overview** hub (execution plan critical actions surface).
- **Drilldown** — `drilldownView` / `drilldownParams` via existing `applyMasterDrilldownUrl` + `onViewChange`.
- **No placeholder action values** — unavailable / blocked-external paths show explicit copy.
- **i18n:** action center keys in all **9** product locales.

## Explicit non-goals

- Business / Technical hub content (P8-PR4/PR5), historical charts (P8-PR6), axe primary gate (P8-PR7).
- Production deploy.

## Verification

```bash
cd frontend && npx vitest run master-dashboard-v2-action-center.p8-pr3
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr3-action-center.spec.ts --project=desktop-1280
```

| Feature PR | [#2822](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2822) → `main` @ `c4154aa55` |
| Certified feature HEAD | `4eb2118582c5055a81dd8d773270840a148445c8` (**75/75**) |

Independent review: [`P8_PR3_INDEPENDENT_REVIEW_2026-12-19.md`](P8_PR3_INDEPENDENT_REVIEW_2026-12-19.md) **PASS**. **P8-PR3 DAG closed** (MAD-73/MAD-75).
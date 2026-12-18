# P8-PR2 — Executive KPI UI

| Field | Value |
|-------|-------|
| Inventory | P8-PR2 |
| Predecessors | P8-PR1 closed `main` @ `6c4962c55`; P4 executive read-model on `main` |
| Primary acceptance | **P8-FEUX-01**, **P8-UX-01**, **P8-UX-02** |
| Regression | **P8-A11Y-01** deferred primary ownership to P8-PR7 |
| FEUX screen ID | `master.dashboard.v2.overview` |
| Governance | **MCE V1.3** · MOI OPEN fragment-only on feature PR · no `PROGRESS_LEDGER` on feature |
| Gate | Playwright desktop-1280 + mobile-375 + vitest `master-dashboard-v2-executive.p8-pr2` |

## Delivered (feature PR — target)

- **`frontend/src/master/dashboard-v2/executive/`** — consumes `GET /admin/dashboard/read-model/v2/envelope` executive slot (P4-KPI-01/02); MetricCard strip + attention list on Overview hub above operational shell.
- **No placeholder KPI values** — unavailable / query-failed paths show explicit unavailable copy.
- **i18n:** executive keys in all **9** product locales.

## Explicit non-goals

- Action Center (P8-PR3), Business/Technical hubs (P8-PR4/PR5), historical charts (P8-PR6), full axe gate (P8-PR7 primary).
- Production deploy.

## Verification

```bash
cd frontend && npx vitest run master-dashboard-v2-executive.p8-pr2
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr2-executive-kpi.spec.ts --project=desktop-1280 --project=mobile-375
```

| Feature PR | [#2815](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2815) → `main` @ `e89cdac4f` |
| Certified feature HEAD | `41ac3984a8fa4b295fc4bdb9d029ea7609138571` (**75/75**) |

Independent review: [`P8_PR2_INDEPENDENT_REVIEW_2026-12-18.md`](P8_PR2_INDEPENDENT_REVIEW_2026-12-18.md) **PASS**. **P8-PR2 DAG open** until MAD-65 closeout.
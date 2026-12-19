# P8-PR4 — Business hub UI

| Field | Value |
|-------|-------|
| Inventory | P8-PR4 |
| Predecessors | P8-PR1 + P5-PR2 on `main` (billing_snapshot financial DTO) |
| Regression | **P8-UX-01**, **P8-I18N-01** |
| FEUX screen ID | `master.dashboard.v2.business` |
| Governance | **MCE V1.3** · MOI OPEN fragment-only · no `PROGRESS_LEDGER` on feature |
| Gate | Playwright desktop-1280 + vitest `master-dashboard-v2-business.p8-pr4*` |

## Delivered (feature PR — target)

- **`frontend/src/master/dashboard-v2/business/`** — Business hub consumes v2 `billing_snapshot` (financial v1.3.0) + `organizations` sections; MRR/cash/receivables + org lifecycle KPIs; Stripe TEST watermark on LIVE-separated money KPIs (OD-MD-STRIPE-MODE-DISPLAY).
- Fail-closed `displayState` / `BLOCKED_EXTERNAL` copy — no fabricated KPIs.
- Nine-locale keys.

## Non-goals

- Technical hub (P8-PR5), charts (P8-PR6), production deploy.

## Verification

```bash
cd frontend && npx vitest run master-dashboard-v2-business.p8-pr4
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr4-business-hub.spec.ts --project=desktop-1280
```

## Status

- Feature [#2828](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2828) merged → `main` @ **`776b9ea1e`** (certified HEAD **`62f890060`**, MD **75/75**).
- Independent review: [`P8_PR4_INDEPENDENT_REVIEW_2026-12-19.md`](P8_PR4_INDEPENDENT_REVIEW_2026-12-19.md) **PASS**.
- Attest [#2831](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2831) @ **`759ff4add`** (**40/40** @ `e946510a4`). **P8-PR4 DAG closed** (MAD-77/MAD-78).
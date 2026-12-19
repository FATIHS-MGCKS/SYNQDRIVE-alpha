# P8-PR5 — Technical hub UI

| Field | Value |
|-------|-------|
| Inventory | P8-PR5 |
| Predecessors | P8-PR1, P6-PR6 on `main` |
| Regression | **P8-A11Y-01**, **P8-UX-01** |
| FEUX screen ID | `master.dashboard.v2.technical` |
| Governance | **MCE V1.3** · MOI OPEN fragment-only · no `PROGRESS_LEDGER` on feature |
| Gate | Playwright desktop-1280 + vitest `master-dashboard-v2-technical.p8-pr5*` |

## Delivered (feature PR — target)

- **`frontend/src/master/dashboard-v2/technical/`** — Technical hub consumes v2 envelope `technical` section (connectivity reader v1.0.0); tabular signal presentation with state/freshness/observed-at; fail-closed unavailable/blocked-external copy.
- Nine-locale keys.

## Non-goals

- Historical charts (P8-PR6), production deploy.

## Verification

```bash
cd frontend && npx vitest run master-dashboard-v2-technical.p8-pr5
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr5-technical-hub.spec.ts --project=desktop-1280
```

## Status

- Feature [#2833](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2833) merged → `main` @ **`8a521697a`** (certified HEAD **`76b519c24`**, MD **75/75**).
- Independent review: [`P8_PR5_INDEPENDENT_REVIEW_2026-12-19.md`](P8_PR5_INDEPENDENT_REVIEW_2026-12-19.md) **PASS**.
- Attest [#2834](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2834) @ **`e74eb7511`** (**40/40** @ `bf24178fe`). **P8-PR5 DAG closed** (MAD-80/MAD-81).
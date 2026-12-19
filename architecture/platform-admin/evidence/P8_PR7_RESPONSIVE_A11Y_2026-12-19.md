# P8-PR7 — Responsive + a11y + nine-locale completion

| Field | Value |
|-------|-------|
| Inventory | P8-PR7 |
| Predecessors | P8-PR2 … P8-PR6 on `main` |
| Primary acceptance | **P8-A11Y-01**, **P8-I18N-01** |
| Phase exit | **`GATE_PHASE_P8_EXIT`** |
| Governance | **MCE V1.3** · MOI OPEN fragment-only · no `PROGRESS_LEDGER` on feature |

## Delivered (feature PR — target)

- **`GATE_PHASE_P8_EXIT`** in `master-dashboard-p2b5-gate-suite-manifest.json` — Playwright axe per FEUX screen ID (`overview`, `actions`, `business`, `technical`) on **desktop-1280** + **mobile-375**, `i18n:check:ci`, consolidated nine-locale vitest across P8-PR1..PR6 keys.
- **`frontend/e2e/master-dashboard-p8-pr7-phase-exit.spec.ts`** + helpers; vitest `master-dashboard-v2-p8-pr7-nine-locale-completion`.
- Historical chart surface: labeled `role="img"` wrapper + section `aria-labelledby`; decorative Recharts SVG hidden from accessibility tree.

## Non-goals

- Production deploy; P9 cert harness (**P9-PR1**).

## Verification

```bash
cd backend && npm run test:master-dashboard-p8-phase-exit
cd frontend && npx vitest run master-dashboard-v2-p8-pr7-nine-locale-completion
cd frontend && npx playwright test -c e2e/playwright.config.ts master-dashboard-p8-pr7-phase-exit.spec.ts --project=desktop-1280 --project=mobile-375
```

## Status

- Feature PR in flight (MAD-85).
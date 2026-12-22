# PDI-P7 — PDI-PR-007-CERT implementation evidence

**Tasks:** PDI-T-701 · **Contract:** [`PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md`](PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md) (Playwright row)  
**Base:** `922043fde` (`origin/main` @ branch start) · **Branch:** `cursor/pdi-pr-007-cert-a1b2`

## Scenario IDs

| ID | Viewport | Coverage |
|----|----------|----------|
| P7-PDI-E2E-01 | desktop-1440, mobile-375 | Hub load (`physical-device-inventory-hub`), seeded list row visible |
| P7-PDI-E2E-02 | desktop-1440 | Status filter → `GET …/devices?status=INSTALLED` |
| P7-PDI-E2E-03 | desktop-1440 | Server pagination `offset=50` via Next control |
| P7-PDI-E2E-04 | desktop-1440 | Row click → `?pdiDeviceId=` + `physical-device-inventory-detail-drawer` |
| P7-PDI-E2E-05 | desktop-1440 | Deep link `view=device-inventory&pdiDeviceId=` opens drawer |
| P7-PDI-E2E-06 | mobile-375 | Hub + drawer on mobile viewport |

## Delivered

| Area | Change |
|------|--------|
| Playwright | `frontend/e2e/master-physical-device-inventory-p7-cert.spec.ts`, `master-pdi-p7-fixtures.ts` (Master Admin auth reuse from `master-sidebar-v1-fixtures`) |
| Stable hooks | `data-testid="physical-device-inventory-detail-drawer"` on drawer body (hub hook pre-existing) |
| Governance | `PDI_EXECUTION_STATE.json` P7 refresh; `CURRENT_STATE.md`; `research/CHANGE_LEDGER.md`; MOI ledger fragment |

## Validation (local PR branch)

```bash
cd frontend && npm test -- physical-device-inventory
cd frontend && npx playwright test -c e2e/playwright.config.ts master-physical-device-inventory-p7-cert.spec.ts --project=desktop-1440 --project=mobile-375
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-pr-policy.mjs
```

**Local results @ branch (CET):**

| Command | Result |
|---------|--------|
| `npm test -- physical-device-inventory` | 27/27 pass |
| Playwright `master-physical-device-inventory-p7-cert.spec.ts` (`desktop-1440` + `mobile-375`) | 7 executed / 7 pass (5 skipped per project); flaky parallel worker race on E2E-04 mitigated by `setTimeout(0)` row open + Playwright `retries: 1` in CI |
| `validate-module-registry.sh` | pass |
| `moi-ledger-validate.mjs --layer-a-only` | pass |
| `moi-ledger-pr-policy.mjs` | pass |

## Closes partial finding

- **PDI-P0-F-015** — Playwright hub/drawer journey (partial → addressed on P7 scope; axe/a11y drawer focus remains P8/backlog per P6 deferrals).

## Out of scope (intentional)

- `.github/workflows/**` edits (write matrix forbidden)
- Backend `physical-device-inventory-postgres-ci.sh` (no BE changes)
- Production deploy
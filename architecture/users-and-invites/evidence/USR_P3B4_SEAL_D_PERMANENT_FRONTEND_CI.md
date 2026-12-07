# USR-P3B.4 SEAL-D — Permanent Security & Access frontend CI

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Workflow:** `.github/workflows/usr-p3b4-seal-d-frontend-ci.yml`  
**Manifest:** `backend/scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json`

## Checks (GitHub Actions job names)

| Job | Purpose |
|-----|---------|
| `USR-P3B.4 SEAL-D Vitest (Security & Access expanded floor)` | **225** tests / **42** files (includes **206** `src/master/security-access` tests) |
| `USR-P3B.4 SEAL-D Playwright (Security & Access browser)` | Five mandatory specs; fail-closed selection counts |
| `USR-P3B.4 SEAL-D gate negative harness` | Local-equivalent fail-closed proofs |
| `USR-P3B.4 SEAL-D CI gate` | Aggregate pass |

## Vitest invocation

`bash backend/scripts/test/usr-p3b4-seal-d-vitest-gate.sh` — JSON + summary under `usr-p3b4-seal-d-evidence/vitest/`.

## Playwright matrix (SEAL-C parity)

| Spec | Projects |
|------|----------|
| `master-security-access-seal-c-acceptance.spec.ts` | `desktop-1440` |
| `master-security-access-responsive.spec.ts` | `desktop-1440`, `tablet-768`, `mobile-390` |
| `master-security-access-p3a2-provisioning.spec.ts` | all **12** projects from `e2e/playwright.config.ts` |
| `master-security-access-p3a3c-acceptance.spec.ts` | all **12** |
| `master-security-access-p3a3c-step-up.spec.ts` | all **12** |

Minimum listed tests: **576** (manifest `minTotalTests`). Machine-readable summary: `usr-p3b4-seal-d-evidence/playwright/usr-p3b4-seal-d-playwright.summary.json`. On failure, upload `playwright-report/**` and `test-results/**`.

## Negative harness (agent / CI)

`bash backend/scripts/test/usr-p3b4-seal-d-frontend-gate-negative-harness.sh` → `MANIFEST_NEGATIVE_REGRESSIONS=PASS`.

## SEAL-D verdict rule

**`SEAL_D_VERDICT=PASS`** only when on the exact PR HEAD both SEAL-D checks, SEAL-D negative harness, and inherited critical gates (Vehicle, Legal, Dashboard, USR-P3A PG) are green.
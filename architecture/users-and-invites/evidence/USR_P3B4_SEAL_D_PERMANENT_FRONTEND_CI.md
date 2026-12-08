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
| `USR-P3B.4 SEAL-D CI gate` | Explicit pass/fail over **three** mandatory jobs (negative harness, Vitest, Playwright) |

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

Minimum listed tests: **576** (manifest `minTotalTests`).

### Per-suite execution reports (machine-readable)

For each manifest suite `id`, the Playwright gate writes:

- `usr-p3b4-seal-d-evidence/playwright/usr-p3b4-seal-d-playwright-suite-<ID>.execution.json` — mandatory cases reconciled to **`passed` | `failed` | `skipped` | `missing`** per **project + spec line + title**
- `usr-p3b4-seal-d-evidence/playwright/usr-p3b4-seal-d-playwright-suite-<ID>.json` — Playwright JSON reporter output for that suite run
- Aggregate: `usr-p3b4-seal-d-evidence/playwright/usr-p3b4-seal-d-playwright.summary.json`

The gate **fails** if any mandatory case is not `passed` (including `skipped` or `missing`). Regular gates have **no** success side paths on negative env flags.

On failure, upload `playwright-report/**` and `test-results/**`.

## Negative harness (agent / CI)

`bash backend/scripts/test/usr-p3b4-seal-d-frontend-gate-negative-harness.sh` — isolated temp manifests + harness-only fixtures; each regular gate invocation must **exit non-zero**:

| Proof | Mechanism |
|-------|-----------|
| Empty Vitest selection | Manifest paths → nonexistent file |
| Failing Vitest assertion | `src/test-fixtures/usr-p3b4-seal-d-negative-vitest-fixture.test.ts` |
| Missing Playwright spec | Trimmed `requiredSpecs` / `suites` |
| Empty Playwright selection | `minTests` above listed total |
| Skipped mandatory Playwright case | `master-security-access-seal-d-negative-harness-skip.spec.ts` |
| Failing Playwright assertion | `master-security-access-seal-d-negative-harness-fail.spec.ts` |

Expect: `MANIFEST_NEGATIVE_REGRESSIONS=PASS`.

## Path filters (MFA + CI helpers)

`pull_request` / `push` paths include shared MFA surfaces (`frontend/src/lib/mfa.ts`, `frontend/src/lib/mfa-*.ts`, `frontend/src/components/mfa/**`, `frontend/src/master/master-mfa-step-up-orchestration.ts`, privileged mutation + governance admission hooks) and `backend/scripts/test/ci-playwright-install-chromium.sh` plus `usr-p3b4-seal-d-*` gate scripts. An **MFA-only** diff touching e.g. `frontend/src/lib/mfa.ts` matches the workflow filter without Security & Access UI changes.

## CI aggregate gate

`bash backend/scripts/test/usr-p3b4-seal-d-ci-gate.sh <negative-result> <vitest-result> <playwright-result>` — **PASS** only when all three inputs are `success`.

## SEAL-D verdict rule

**`SEAL_D_VERDICT=PASS`** only when on the exact PR HEAD both SEAL-D checks, SEAL-D negative harness, and inherited critical gates (Vehicle, Legal, Dashboard, USR-P3A PG) are green.

## Attestation

| Field | Value |
|-------|-------|
| Prior PASS (matrix bind) | `e4e150059` — run `47941101445` |
| **SEAL_D_ACCEPTANCE** | Pending exact-head GH after suite reconciliation + negative harness expansion (this change set) |
| Local proofs | `MANIFEST_NEGATIVE_REGRESSIONS=PASS`; Vitest gate **225/225**; Playwright list preflight **576** |

Update this row and `SEAL_D_VERDICT` in the progress ledger when GitHub finishes on the final PR commit.
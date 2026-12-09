# USR-P3B.4 SEAL-D — Permanent Security & Access frontend CI

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Workflow:** `.github/workflows/usr-p3b4-seal-d-frontend-ci.yml`  
**Manifest:** `backend/scripts/test/usr-p3b4-seal-d-frontend-gate-manifest.json`

### Central registry (Users & Invites)

Per [`architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../../SYNQDRIVE_RENTAL_ARCHITECTURE.md) overview: **Users & Invites** registry coverage status is **`AUDIT_IN_PROGRESS`** (USR_P0 discovery audit; Production baseline **NOT_STARTED**). SEAL-D attestation is implementation/CI evidence under that authority — not a promotion to `AUTHORITY_ACTIVE`.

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

## Production selection isolation (negative fixtures)

Intentionally failing/skipped fixtures live **outside** production gate paths:

| Kind | Path |
|------|------|
| Vitest fail fixture | `frontend/src/test-fixtures/negative-harness-only/seal-d-vitest-fail.test.ts` |
| Playwright skip | `frontend/e2e/negative-harness-only/seal-d-skip.spec.ts` |
| Playwright fail | `frontend/e2e/negative-harness-only/seal-d-fail.spec.ts` |
| Playwright zero listed | `frontend/e2e/negative-harness-only/seal-d-zero-listed.spec.ts` (file exists; **0** listable tests) |

- **`frontend/vitest.config.ts`** — `exclude: ['**/negative-harness-only/**']` so harness Vitest fixtures are outside the normal frontend `vitest list` selection.
- **`frontend/vitest.seal-d-negative-harness.config.ts`** — used **only** when SEAL-D vitest gate manifest paths include `negative-harness-only` (negative harness / JSON proof).
- **`bash backend/scripts/test/usr-p3b4-seal-d-production-selection-proof.sh`** — manifest Vitest paths exclude `negative-harness-only`; **`npx vitest list`** output must not reference `seal-d-vitest-fail` / `negative-harness-only`; explicit list of the harness fixture path must be empty; Playwright `testIgnore: **/negative-harness-only/**` (see `frontend/e2e/playwright.config.ts`); default `--list` contains no harness specs unless `USR_P3B4_SEAL_D_INCLUDE_NEGATIVE_HARNESS=1`.
- Negative Playwright proofs use **temp manifests** pointing at harness specs only; production manifest lists five `master-security-access-*.spec.ts` files only.

## Negative harness (agent / CI)

`bash backend/scripts/test/usr-p3b4-seal-d-frontend-gate-negative-harness.sh` — runs production selection proof, then six **regular gate** invocations; each must **exit non-zero** with a grep-verified cause:

| Proof | Gate | Expected exit | Expected cause (substring) |
|-------|------|---------------|----------------------------|
| `vitest_empty_selection` | `usr-p3b4-seal-d-vitest-gate.sh` | ≠ 0 | `Vitest floor failed` / zero tests |
| `vitest_failing_assertion` | `usr-p3b4-seal-d-vitest-failing-assertion-negative-proof.sh` (regular gate + fresh JSON) | ≠ 0 | `NEGATIVE_vitest_failing_assertion_JSON=PASS` — file `seal-d-vitest-fail.test.ts`, test `always fails for failing-assertion negative proof`, `status=failed`, `AssertionError`; **fails if `numTotalTests=0`** |
| `playwright_missing_declared_spec` | playwright gate + declared `master-security-access-seal-d-DECLARED-MISSING.spec.ts` (not on disk) | ≠ 0 | `Missing required Playwright spec` |
| `playwright_empty_selection` | playwright gate + `seal-d-zero-listed.spec.ts` (on disk, **listed=0**) | ≠ 0 | `Playwright selection invalid … listed=0` |
| `playwright_skipped_mandatory` | playwright gate + `negative-harness-only/seal-d-skip.spec.ts` | ≠ 0 | `skipped` / `mandatory reconciliation failed` |
| `playwright_failing_assertion` | playwright gate + `negative-harness-only/seal-d-fail.spec.ts` | ≠ 0 | `failed` / `Playwright SEAL-D gate failed` |

Harness emits `NEGATIVE_<name>=PASS` and `NEGATIVE_<name>_CAUSE=…` per row. Expect: `MANIFEST_NEGATIVE_REGRESSIONS=PASS`.

## Path filters (MFA + CI helpers)

`pull_request` / `push` paths include shared MFA surfaces (`frontend/src/lib/mfa.ts`, `frontend/src/lib/mfa-*.ts`, `frontend/src/components/mfa/**`, `frontend/src/master/master-mfa-step-up-orchestration.ts`, privileged mutation + governance admission hooks) and `backend/scripts/test/ci-playwright-install-chromium.sh` plus `usr-p3b4-seal-d-*` gate scripts. An **MFA-only** diff touching e.g. `frontend/src/lib/mfa.ts` matches the workflow filter without Security & Access UI changes.

## CI aggregate gate

`bash backend/scripts/test/usr-p3b4-seal-d-ci-gate.sh <negative-result> <vitest-result> <playwright-result>` — **PASS** only when all three inputs are `success`.

## SEAL-D verdict rule

**`SEAL_D_VERDICT=PASS`** only when on the exact PR HEAD both SEAL-D checks, SEAL-D negative harness, and inherited critical gates (Vehicle, Legal, Dashboard, USR-P3A PG) are green.

## Attestation — prior SEAL-D green (`a31a69bb4`)

| Field | Value |
|-------|-------|
| **PR HEAD** | `a31a69bb4a1d58210f6ff4ec4c99a07d94a889d8` |
| **SEAL_D_ACCEPTANCE** | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48030769556 |
| Vitest | **225/225** (42 files; SA **206**) |
| Playwright | **576** — suite `*.execution.json` all **passed** |

## Attestation — SEAL-D closeout pre-push (2026-12-08 CET)

| Field | Value |
|-------|-------|
| **PR HEAD (closeout)** | `e7a37cd13428832dbbdeb6313c542a755ba94013` (merge base `73f24bf7c` + evidence) |
| **merge** | `origin/main` integrated; ledger + billing P1 surfaces from main retained |
| **Production selection proof** | `USR_P3B4_SEAL_D_PRODUCTION_SELECTION_PROOF=PASS` (local) |
| **Negative harness** | 6/6 `NEGATIVE_*=PASS` + causes; `MANIFEST_NEGATIVE_REGRESSIONS=PASS` (local, ~15 min) |
| **SEAL-D workflow (pull_request)** | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48056470910 |
| Vitest (CI) | **225/225** — job `USR-P3B.4 SEAL-D Vitest` **success** |
| Playwright (CI) | **576** — job `USR-P3B.4 SEAL-D Playwright` **success** |
| Negative harness (CI) | job **success** — `MANIFEST_NEGATIVE_REGRESSIONS=PASS` |
| CI aggregate | `USR-P3B.4 SEAL-D CI gate` **success** |
| Vehicle Detail | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48056470785 |
| Legal Documents | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48056470859 |
| Dashboard P2B.5 | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48056470906 |
| USR-P3A PostgreSQL | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48056470877 |
| **SEAL_D_VERDICT** | **PASS** (same-head `e7a37cd13428832dbbdeb6313c542a755ba94013`, 2026-12-08 ~15:05 CET) |

## Attestation — open proofs closed (`88f4b5178`)

| Field | Value |
|-------|-------|
| **Proof-closure SHA** | `88f4b51782a8b33d2c0c3924cdc1abf24430e5cc` |
| **Vitest isolation** | `frontend/vitest.config.ts` `exclude`; `production-selection-proof` asserts `vitest list` omits harness fixture |
| **Vitest negative** | harness runs `seal-d-vitest-fail.test.ts` only → `Vitest floor failed` / `AssertionError` |
| **Playwright zero listed** | `seal-d-zero-listed.spec.ts` on disk → gate `listed=0 mandatory=0` |
| **Playwright missing declared** | unchanged — `DECLARED-MISSING.spec.ts` not on disk |
| **Local harness** | `MANIFEST_NEGATIVE_REGRESSIONS=PASS` |
| **SEAL-D CI (push @ 88f4b5178)** | **PASS** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48086874152 |
| **SEAL-D CI (push @ 575117910)** | **FAIL** (Playwright flake `mobile-390` timeout) — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48096793957 |
| **Inherited four gates @ 88f4b5178 / tip** | `pull_request` batch **not observed** after proof push (Vehicle/Legal/Dashboard/USR-P3A); prior same-branch green @ `e7a37cd13` |
| **SEAL_D_VERDICT @ proof SHA** | **HOLD** until inherited four gates re-run on same HEAD as green SEAL-D |

## Attestation — Vitest JSON negative proof + merge `main` (pending final HEAD CI)

| Field | Value |
|-------|-------|
| **`origin/main` merge** | `PROGRESS_LEDGER` conflict resolved (P2C2 **MERGED** @ main + P2C3 branch row retained) |
| **Vitest JSON script** | `backend/scripts/test/usr-p3b4-seal-d-vitest-failing-assertion-negative-proof.sh` |
| **Local** | `MANIFEST_NEGATIVE_REGRESSIONS=PASS` including JSON line |
| **Final PR HEAD** | `098f5ca01fadeaf8ce8a47ce1afc316c54e06e28` |
| **PR mergeable** | **MERGEABLE** (with `main`; ledger conflict resolved) |
| **SEAL-D** | **success** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48137319055 |
| **Vehicle** | **success** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48137319165 |
| **Legal** | **success** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48137319323 |
| **Dashboard P2B.5** | **success** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48137318998 |
| **USR-P3A PG** | **success** — https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/48137319003 |
| **SEAL_D_VERDICT** | **PASS** (same-head five workflows, 2026-12-08 ~22:30 CET) |

### Suite execution artifacts (CI)

`usr-p3b4-seal-d-evidence/playwright/usr-p3b4-seal-d-playwright-suite-{SEAL_C_ACCEPTANCE,SEAL_C_RESPONSIVE,P3A2_PROVISIONING,P3A3C_ACCEPTANCE,P3A3C_STEP_UP}.execution.json`
# HM-P3 P3-E implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P3 P3-E |
| **Branch** | `cursor/hm-p3e-implementation-29cb` |
| **Prerequisite** | Reviews #2763 merged @ `cf39bdbbd`; cert HEAD `5a36bfbd4` |
| **Scope** | #2761 @ `b69c0b60d` |
| **MCE_ADOPTION** | **COMPLETE** — MOI fragments only; no `PROGRESS_LEDGER` / reconcile-admissions on feature PR ([#2757](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2757)) |
| **Credentialed / production / P8 execution** | **DENIED** |

## Regression inventory (authoritative VO-5B pin table)

| npm script | Gate env | Role |
|------------|----------|------|
| `test:vehicle-onboarding:vo5a:postgres` | `VO5A_OFFBOARDING_PG` | VO5A offboarding |
| `test:vehicle-onboarding:vo5b:postgres` | `VO5B_REGISTRY_BILLING_PG` | Registry/billing bridge |
| `test:vehicle-onboarding:v2b-hm-only-pg03:postgres` | `V2B_HM_ONLY_CANONICAL_PG` | V2B HM_ONLY canonical convergence |
| `test:high-mobility:p3a-register-canonical:postgres` | `HM_P3A_REGISTER_CANONICAL_PG` | P3-A register |
| `test:high-mobility:p3b-exclusivity-identity:postgres` | `HM_P3B_EXCLUSIVITY_IDENTITY_PG` | P3-B exclusivity |
| `test:high-mobility:p3c-disconnect-offboard:postgres` | `HM_P3C_DISCONNECT_OFFBOARD_PG` | P3-C disconnect |
| `test:high-mobility:p3d-legacy-upgrade:postgres` | `HM_P3D_LEGACY_UPGRADE_PG` | P3-D legacy upgrade (**wired into VO-5B orchestration**) |
| `test:vehicle-onboarding:v2b-provider-billing-parity:postgres` | `V2B_PROVIDER_BILLING_PARITY_PG` | Billing outbox parity |
| `test:vehicle-onboarding:v2b-hm-readiness-observation:postgres` | `V2B_HM_CANONICAL_READINESS_OBSERVATION_PG` | Readiness + shadow legacy |
| `test:high-mobility:p3e-regression-matrix:unit` | (default Jest) | Pin table + VO-5B wiring guard |
| `test:high-mobility:p3e-regression-matrix:postgres` | `HM_P3E_REGRESSION_MATRIX_PG` | Disposable PG smoke |

**DIMO fence (FSD2 CI, not duplicated in VO-5B slice):** `dimo-source-link-reactivation-fsd-fence.postgres.integration.spec.ts` — inventory asserted by P3-E unit guard; remains on `fsd2-persistence-postgres-ci.sh`.

## Delivered

1. **Matrix manifest** — `hm-p3e-regression-matrix.manifest.ts` pins scripts + VO-5B env gates.
2. **Unit guard** — fails CI if `package.json` or `vo5b-vehicle-onboarding-postgres-ci.sh` drops a pinned suite or HM P3 gate export.
3. **PG smoke** — tenant-scoped org/vehicle bootstrap under `HM_P3E_REGRESSION_MATRIX_PG=1`.
4. **VO-5B fix** — schedule P3-D legacy upgrade PG suite (export existed; npm invoke was missing).
5. **Negative characterization** — extends P3-D register-path `HM_ONLY` block assertion in matrix unit spec.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p3e-regression-matrix.unit.spec.ts` | default Jest |
| `high-mobility-p3e-regression-matrix.postgres.integration.spec.ts` | `HM_P3E_REGRESSION_MATRIX_PG=1` |

## Architecture reuse

- VO disposable DB harness — same pattern as P3-A…P3-D PG specs.
- Writer inventory — `high-mobility-p3d-writer-inventory.unit.spec.ts` unchanged; matrix unit adds register-path re-check.
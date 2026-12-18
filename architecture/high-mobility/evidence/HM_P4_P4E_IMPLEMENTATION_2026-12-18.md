# HM-P4 P4-E implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P4 P4-E |
| **Branch** | `cursor/hm-p4e-implementation-29cb` |
| **Prerequisite** | Reviews #2797 merged @ `cb9588f4d75f1778ed5afede7ce22d9411e800d1`; cert `bd46f43120588dce509430ef435d4fb44a0722a8` |
| **Scope** | #2796 @ `ded23034ea1aff754daae894f1fbff1d09cbefdb` |
| **MCE** | MOI fragments only |

## Delivered

1. **Manifest** — `hm-p4e-dimo-regression-matrix.manifest.ts` (P3-E superset + P4-A..D npm pins + DIMO inventory paths).
2. **Unit guard** — VO-5B / `package.json` drift detection; HM CH table boundary vs `telemetry_snapshots`.
3. **PG smoke** — `HM_P4E_DIMO_REGRESSION_MATRIX_PG=1` tenant org + `dimoVehicle` fixture.
4. **VO-5B** — schedules P4-A unit + P4-E unit/PG gates; exports `HM_P4E_DIMO_REGRESSION_MATRIX_PG`.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p4e-dimo-regression-matrix.unit.spec.ts` | default Jest |
| `high-mobility-p4e-dimo-regression-matrix.postgres.integration.spec.ts` | `HM_P4E_DIMO_REGRESSION_MATRIX_PG=1` |

## Out of scope

HM-P4 phase exit attestation PR (follows merge), P5 consumers, production deploy.
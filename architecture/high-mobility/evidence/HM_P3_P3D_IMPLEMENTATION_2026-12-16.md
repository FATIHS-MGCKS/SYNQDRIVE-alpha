# HM-P3 P3-D implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P3 P3-D |
| **Branch** | `cursor/hm-p3d-implementation-29cb` |
| **Prerequisite** | Reviews #2732 merged @ `1f5902d29`; cert HEAD `7b5146828` |
| **MCE_ADOPTION** | **COMPLETE** — MOI fragments only; **MCE_LEDGER_HOTFIX** (#2757 @ `1fd71e677`): no `PROGRESS_LEDGER` / reconcile-admissions on #2750 |
| **Credentialed / production / P8 execution** | **DENIED** |

## Delivered

1. **Legacy cohort fixtures (PG)** — dual-link DIMO + HM_HEALTH remnants; historical `DIMO_PLUS_HM` mirror rows; mixed lifecycle on disposable DB.
2. **Upgrade / rollback proofs** — canonical `HM_ONLY` registration with convergence armed; reject `DIMO_PLUS_HM` on register path; disconnect rollback preserves legacy history + `Vehicle.id`.
3. **Writer inventory** — unit characterization of remaining `DIMO_PLUS_HM` operational creation sites (`fleet` default / activation path); register path blocks non-`HM_ONLY`.
4. **CI** — `HM_P3D_LEGACY_UPGRADE_PG=1` + VO-5B orchestration; `high-mobility-p3d-writer-inventory.unit.spec.ts` in default backend matrix.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p3d-legacy-upgrade.postgres.integration.spec.ts` | `HM_P3D_LEGACY_UPGRADE_PG=1` |
| `high-mobility-p3d-writer-inventory.unit.spec.ts` | default Jest |

## Production prerequisites (dry-run only — execution denied until P8)

- Read-only cohort query: count `high_mobility_vehicle` where `source_mode = DIMO_PLUS_HM` and `is_active` grouped by `organization_id`.
- Row invariants: no silent survivor selection on dual-link rows; `Vehicle.id` stable; append-only HM status history.
- Deployment blocker if unresolved live cohort requires Owner disposition (P8).

## Architecture reuse

- Canonical registration → `HighMobilityRegistrationService` + VO convergence harness (P3-A).
- Link rollback → `HighMobilityVehicleLinkService.deactivateHealthLink` (P3-C).

## CI (2026-12-16 Europe/Berlin)

| Check | Result @ `4162c9f69` / `8abf48fa2` |
|-------|-------------------------------------|
| VO-5B (incl. `HM_P3D_LEGACY_UPGRADE_PG=1`) | **PASS** |
| moi-certification / ledger | **PASS** (post `3f14cc512` reconcile) |
| FSD unit, adapter, Postgres, quality gates | **FAIL** — foreign flake: `fsd3-one-shot.postgres.integration.spec.ts` concurrent catalog gate **180s Jest timeout** (2× on `4162c9f69` + empty retrigger `8abf48fa2`) |

**MCE recovery:** do **not** patch FSD on this HM branch — [`ACTIVE_WORKSTREAM_RECOVERY.md`](../../platform-reorientation/audits/merge-ci-efficiency/ACTIVE_WORKSTREAM_RECOVERY.md). §27 merge blocked until FSD matrix green on exact HEAD or Owner/coordinator routes an FSD fix via `main`.
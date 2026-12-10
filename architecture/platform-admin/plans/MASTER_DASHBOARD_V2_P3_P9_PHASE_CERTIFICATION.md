# Master Dashboard V2 — phase certification contracts (incremental gates)

**Resolves:** R06-002 · Preserves **15** mandatory P2B.5 gates — **append only** via manifest version bump.

## Rules

1. Each phase adds `GATE_PHASE_Px_EXIT` job to `master-dashboard-p2b5-gate-suite-manifest.json`.
2. Phase exit runs on PR merge to `main` — **not** deferred to P9.
3. External `BLOCKED_EXTERNAL` → job `skipped` with `exit 2` fails aggregate (fail-closed).
4. `NOT_APPLICABLE` only when criterion explicitly marked and **not** in mandatory list for that phase.

## Phase exit gates

| Phase | Manifest gate ID | Jobs / tests added | Pass condition |
|-------|------------------|-------------------|----------------|
| P3 | `GATE_PHASE_P3_EXIT` (**P3-PR7** only) | arch-boundary, monitoring-observation p3 spec, P3-SIG smoke, P3-PERF budgets (incl. P3-PR5), legacy compat | all green + 15/15 baseline; never PASS while mandatory P3 criteria BLOCKED_EXTERNAL |
| P4 | `GATE_PHASE_P4_EXIT` | P4-KPI jest suite + PG denominators | green |
| P5 | `GATE_PHASE_P5_EXIT` | verify-billing-dashboard-kpi-gate + P5-FIN suite + no-billing-prisma | green |
| P6 | `GATE_PHASE_P6_EXIT` | P6-SEP + action center + P6-BAK | HM tests N/A not in manifest until unblocked |
| P7 | `GATE_PHASE_P7_EXIT` | P7-MIG + aggregation PG + scheduler | green |
| P8 | `GATE_PHASE_P8_EXIT` | Playwright v2 IA + axe per screen IDs + i18n:check:ci | green |
| P9 | `GATE_PHASE_P9_EXIT` | rollup traceability script `verify-p3-p9-acceptance-trace.sh` | 100% mapped ids |

## P6-HM handling (R06-001)

| State | Manifest |
|-------|----------|
| HM gate closed | `GATE_P6_HM_SIGNALS` **absent** from mandatory list |
| HM gate open | add `GATE_P6_HM_SIGNALS` with HM integration tests — **must pass** |

Never `skipped` counting as PASS.

## FEUX screen IDs (R06-004)

| Screen ID | Phase | Playwright project |
|-----------|-------|-------------------|
| `master.dashboard.v2.overview` | P8-PR2 | desktop-1280 + mobile-375 |
| `master.dashboard.v2.business` | P8-PR4 | desktop-1280 |
| `master.dashboard.v2.technical` | P8-PR5 | desktop-1280 |
| `master.dashboard.v2.actions` | P8-PR3 | desktop-1280 |

Axe serious/critical = 0 on each (extends P2C.4 pattern).
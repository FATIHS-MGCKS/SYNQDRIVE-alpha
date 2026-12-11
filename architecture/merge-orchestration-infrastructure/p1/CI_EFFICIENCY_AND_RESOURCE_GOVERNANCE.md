# MOI — CI efficiency & resource governance (F06)

## Design constraints

- **No** removal of mandatory gates (`CI gate (all critical jobs)`, module registry, i18n debt, S4 paths per ruleset evolution).
- Cancel **superseded** workflow runs on same PR when `head_sha` changes (MOI-OD-015).
- Integration mutex: one integration CI fan-out at a time.

## Baseline (P0)

Documented in `evidence/MOI_P0_GITHUB_INFRASTRUCTURE_AUDIT_2026-12-11.md` — duplicate PG/S4 fan-out on concurrent PRs.

## Targets (P8 measurement)

| Metric | Direction |
|--------|-----------|
| Redundant runs per superseded HEAD | − measurable |
| Queue wait vs CI minutes | tracked in `state/metrics.jsonl` |

## Backpressure

When `queue_depth > threshold` or GitHub rate limit headers → delay admission API.
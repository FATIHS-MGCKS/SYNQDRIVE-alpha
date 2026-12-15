# POPS-P1 — Health status semantics and aggregation matrix

**Owner binding:** HEALTH-01 (C)

## Status enum (per dimension and overall)

`healthy` | `degraded` | `critical` | `unknown` | `not_configured`

### Definitions

| Status | Operator meaning |
|--------|------------------|
| healthy | Within SLO thresholds |
| degraded | Elevated risk; action may be needed |
| critical | Active platform risk |
| unknown | Insufficient telemetry (not same as healthy) |
| not_configured | Feature off / no evaluator wired — **not** penalized in overall (I18N-01 copy distinct from `disabled`) |

## Overall aggregation matrix

Precedence (highest wins unless policy suppresses):

1. Any dimension `critical` with `contributesToOverall: true` → overall `critical`
2. Else any `degraded` → overall `degraded`
3. Else if all contributing dimensions `healthy` → overall `healthy`
4. Else if only `unknown` / `not_configured` remain → overall `unknown`

**Documented exception:** Maintenance suppression window (P2) — dimension may be excluded with audit.

## Threshold ownership

| Dimension | Owner module | POPS role |
|-----------|--------------|-----------|
| workers_queues | platform-operational | Display + explain |
| monitoring_alerts | monitoring | Display + link incidents |
| integrations | per integration authority | Integrations tab |
| commercial_risk | billing | Read-only rollup |

## UI explainability requirements

| Finding | Requirement |
|---------|-------------|
| F18 `edge: unknown` | Show dimension chip + tooltip reason |
| F26 title vs warning severities | Separate health status from incident title styling |
| F14 worker vs alert | Worker tab uses dimension status; incidents list separate |

## Semantic copy

Each `reasonRef` resolves to nine-locale strings — no raw enum in UI (P0B-AF14).

## Testing

Golden snapshots for aggregation inputs; regression when queue zero failed but backlog critical (P0B verified paradox).
# POPS-P1 — Hybrid observability architecture

**Owner binding:** OBS-01 (C)

## Design stance

Native in-product signals + **contextual** Grafana deep links + **bounded** authorized log access — not a Grafana/Prometheus replacement.

```mermaid
flowchart TB
  UI[Observability tab + drawer]
  GW[Observability Gateway]
  PROM[Existing Prometheus metrics]
  GRAF[Grafana]
  LOG[Log query backend bounded]
  UI --> GW
  GW --> PROM
  GW --> GRAF
  GW --> LOG
```

## Observability Gateway (logical boundary)

| Responsibility | Out of scope |
|----------------|--------------|
| Translate incident/queue context → dashboard variables | Store metrics |
| Enforce auth + rate limits on log queries | Full log archival |
| Return link templates + freshness metadata | New VPS |

## Native surfaces

| Surface | Content |
|---------|---------|
| Overview | Snapshot cards, `evaluatedAt`, staleness |
| System tab | Queue metrics already in platform services |
| Observability tab | Curated panels, link-outs |

## No new paid SKU

OBS-01 forbids new monitoring vendor prerequisite — use existing Hostinger VPS stack (`14_INFRASTRUCTURE_*` P0B).

## Draft Grafana PR

AF12 partial — P2 merges authorized deep link contract (`25_`) before claiming complete.

## Incident integration

Diagnostic `metrics` sections may embed gateway sparkline descriptors — fetched on demand (`27_`).
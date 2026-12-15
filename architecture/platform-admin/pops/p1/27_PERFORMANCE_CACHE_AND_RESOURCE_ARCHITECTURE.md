# POPS-P1 — Performance, cache, and resource architecture

**Informed by:** `p0b/20_PERFORMANCE_AND_RELIABILITY_AUDIT.md`

## Goals

| Goal | Metric direction |
|------|------------------|
| Incidents list TTFB | < 500ms p95 cached |
| Drawer open | < 800ms p95 including diagnostics kickoff |
| Overview poll cost | Scoped to visible tab |

## Caching layers

| Layer | Key includes | TTL |
|-------|--------------|-----|
| Health snapshot Redis | `snapshotVersion`, permission hash | 30s (align MAD) |
| Incident list | filters + permission hash | 15s |
| Diagnostic bundle | incidentId + provider + permission hash | 60s |
| Grafana links | template static | 5m |

Invalidate on lifecycle write or ingestion event for affected fingerprint.

## Polling coordination

| Anti-pattern | Fix |
|--------------|-----|
| F20 duplicate refresh | Single scheduler per tab |
| P0B-AF13 overview poll off-tab | `document.visibility` + route guard |

## Resource limits

| Resource | Cap |
|----------|-----|
| Log query | `25_` |
| Diagnostic orchestrator | 8s total |
| Incident list page size | 50 default, 200 max |

## Backend composition

Remove full `loadContext()` monolith for drawer detail — split endpoints (`19_`, `26_`).

## Frontend

React Query or existing pattern with shared stale times; drawer does not trigger parent full recompose (P0B-AF01).
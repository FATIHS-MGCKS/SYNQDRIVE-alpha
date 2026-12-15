# POPS-P1 — Canonical authority and ownership matrix

**Domain classification:** Platform Admin **Core** capability (Master Admin product surface). Rental business services are **consumers only** via existing entitlements — not incident producers in P1 target.

## Authority layers

| Layer | Authority | Owns | Does not own |
|-------|-----------|------|--------------|
| **L0 — Domain record** | Billing, Support, Monitoring, Telemetry integrations, Workers/queues, Resilience | Source facts, domain audit trails, webhook/poll logs | Unified incident lifecycle |
| **L1 — POPS canonical** | Central Incident Authority, Incident Event History, Canonical Health Authority, Diagnostic Orchestrator, Runbook Registry, Investigation Progress, Observability Gateway | Stable incident IDs, lifecycle, chronology, health dimensions, read APIs, runbook binding | Domain remediation, Stripe mutations, DIMO onboarding |
| **L2 — Presentation** | Operations Center UI, Master Dashboard read models | Filters, layout, KPI rollup, Action Center composition | Authoritative incident state |
| **L3 — External observability** | Grafana/Prometheus (existing) | Metric/log stores | Product incident persistence |

## Module placement (logical — Nest monolith)

| Logical component | Suggested Nest boundary | Registry touchpoints |
|-------------------|-------------------------|----------------------|
| Incident Authority | `platform-admin` / `platform-ops` elevation or dedicated `incidents` submodule under platform-admin | Platform Admin module authority (update at P2 implementation) |
| Health Authority | Reuse `platform-operational` evaluators; **single publisher** facade | Health / platform-operational |
| Diagnostic providers | Plugin registry per domain (`billing`, `monitoring`, `telemetry`, …) | Per-domain authorities |
| Observability Gateway | Thin adapter over existing metrics/logging clients | Infrastructure / observability |
| Runbook Registry | Platform-admin content service + object storage or DB metadata | Platform Admin |

**Invariant:** No new microservice; one database (PostgreSQL) for incident persistence at P2.

## Producer → canonical → consumer matrix

| Signal | Record owner (L0) | Normalization | Canonical artifact | Dashboard consumer | Ops consumer |
|--------|-----------------|---------------|-------------------|--------------------|--------------|
| Monitoring alert | Monitoring module | Alert → incident fingerprint | `OperationalIncidentReadV1` | Action Center (full inventory post-XWS) | Incidents tab |
| Billing drift / payment risk | Billing admin | Count + domain refs | Same contract | KPI port (unblocked) | Incidents + billing provider |
| Queue/worker critical | Platform operational | Queue depth evaluators | Health dimension + optional incident | MAD sections | System tab |
| Support critical open | Support | Stats snapshot | Incident + health input | Support snapshot | Incidents (parity) |
| Resilience backup/TLS | Resilience service | DTO mapping | Health + incidents | Shared | Shared |
| Poll/telemetry failure | Vehicle integrations | Integration health | Integrations tab + diagnostics | Attention (filtered) | Integrations + drawer |

## Federated diagnostics (INC-01 option D)

Domain modules remain **diagnostic record owners**. Incident Authority stores:

- References (`domainRefType`, `domainRefId`)
- Cached summary snapshots (TTL-bound, auth-aware)
- Provider invocation tokens — not full telemetry lakes

## Write vs read authority

| Operation | Writer | Readers |
|-----------|--------|---------|
| Lifecycle transition (ack, investigate, resolve) | Incident Authority (operator API) | UI, audit, Dashboard (read-only) |
| Domain fact change | Domain module | Ingestion adapter → event append |
| Health snapshot publish | Health Authority job/on-demand | Cache, APIs, both surfaces |
| Runbook progress | Investigation Progress service | Drawer, audit |

## Cross-workstream ownership (summary)

Detailed matrix: `32_CROSS_WORKSTREAM_OWNERSHIP_AND_DEPENDENCY_MATRIX.md`.  
Billing KPI bilateral producer: **Shared** (Billing + Master Dashboard + POPS).  
HM-P3 integration lifecycle: **HM authority** — POPS **reads** integration health only (`17_`).
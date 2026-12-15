# POPS-P1 — Canonical target architecture

**Product:** Master Admin → Platform & Operations (**Operations Center**)  
**Vision:** Comprehensive technical operations hub — reliable health, **persisted incidents**, traceable history, modular diagnostics, runbooks, hybrid observability, nine-locale UX, defense-in-depth security.  
**Not:** Duplicate Dashboard, Billing system, telemetry lake, Grafana clone, second IAM, or unrestricted admin console.

## Architecture principles

1. **Single authoritative Incident Authority** (persisted) with **federated** domain facts (INC-01).
2. **Single canonical Health Authority** — multi-dimensional, explainable (HEALTH-01).
3. **Shared operational read contracts** for Dashboard + POPS consumers (XWS-01).
4. **Semantic i18n** — language-neutral persisted incident semantics (I18N-01).
5. **Logical components ≠ new microservices** — extend Nest monolith modules per `AGENTS.md` guardrails.

## Canonical authority diagram

```mermaid
flowchart TB
  subgraph producers [Domain authorities - unchanged ownership]
    BILL[Billing / Stripe]
    TEL[Vehicle telemetry integrations]
    MON[Monitoring / alerts]
    WRK[Workers / queues]
    SUP[Support]
    RES[Resilience / backup]
  end

  subgraph pops_core [POPS canonical logical authorities - new or elevated]
    INC[Central Incident Authority]
    EVT[Incident Event History]
    HLT[Canonical Health Authority]
    DIAG[Diagnostic Orchestrator]
    RB[Runbook Registry]
    INV[Investigation Progress]
    OBSGW[Observability Gateway]
  end

  subgraph consumers [Consumers]
    MAD[Master Dashboard read models]
    POPS_UI[Operations Center UI]
  end

  producers -->|normalized signals + references| INC
  INC --> EVT
  INC --> DIAG
  producers --> HLT
  MON --> HLT
  DIAG -->|provider calls| producers
  INC --> OBSGW
  OBSGW -->|bounded queries| MON
  INC --> RB
  RB --> INV
  INC -->|operational read API v1| MAD
  INC -->|operational read API v1| POPS_UI
  HLT -->|health read API v1| MAD
  HLT -->|health read API v1| POPS_UI
```

## Incident lifecycle (state machine)

**Primary lifecycle states** (mutually exclusive `lifecycleStatus`):

`DETECTED` → `OPEN` → (`ACKNOWLEDGED` | `INVESTIGATING`) → `RECOVERED` → `RESOLVED`

| State | Meaning |
|-------|---------|
| DETECTED | Signal first persisted; optional auto-promote to OPEN |
| OPEN | Actionable; not yet acknowledged |
| ACKNOWLEDGED | Operator aware; **not** recovered |
| INVESTIGATING | Active investigation/runbook in progress |
| RECOVERED | Underlying condition cleared; pending formal resolve |
| RESOLVED | Closed with retention per policy |

**Separate dimensions** (not conflated with lifecycle):

- `severity` (operational impact class)
- `investigationRunbookId` / progress (RUN-01)
- `acknowledgedAt` timestamp (INC-02)

**Invariants:** Ack ≠ recover ≠ resolve. Resolved incidents remain queryable historically.

```mermaid
stateDiagram-v2
  [*] --> DETECTED
  DETECTED --> OPEN: promote
  OPEN --> ACKNOWLEDGED: operator_ack
  ACKNOWLEDGED --> INVESTIGATING: start_investigation
  OPEN --> INVESTIGATING: start_investigation
  INVESTIGATING --> RECOVERED: recovery_detected
  ACKNOWLEDGED --> RECOVERED: recovery_detected
  OPEN --> RECOVERED: recovery_detected
  RECOVERED --> RESOLVED: operator_resolve
  RESOLVED --> [*]: retained_history
```

## End-to-end operational data flow

```mermaid
sequenceDiagram
  participant Src as Domain source
  participant Ing as Incident ingestion
  participant Inc as Incident Authority
  participant Hlt as Health Authority
  participant Cache as Auth-aware read cache
  participant API as Ops read API
  participant UI as Operations Center
  participant MAD as Master Dashboard

  Src->>Ing: signal / measurement
  Ing->>Ing: fingerprint + idempotency key
  Ing->>Inc: upsert incident + append events
  Inc->>Hlt: dependency observations
  Hlt->>Cache: publish health snapshot
  Inc->>Cache: publish incident read models
  API->>Cache: fetch bounded snapshot
  UI->>API: poll / drawer on-demand
  MAD->>API: shared contracts (filtered)
  Note over UI: Drawer does not recompose full snapshot
```

## Operations Center information architecture (NAV-02)

**Single sidebar entry:** `?view=platform-ops` (preserved).

| Tab | Route segment | Purpose |
|-----|---------------|---------|
| 1 Overview | `...&opsTab=overview` | Platform summary, health dimensions, attention, freshness |
| 2 Incidents | `...&opsTab=incidents` | Canonical inventory + drawer |
| 3 System | `...&opsTab=system` | Infra, DB, queues, workers, TLS, backup |
| 4 Integrations | `...&opsTab=integrations` | Lifecycle + health per integration |
| 5 Observability | `...&opsTab=observability` | Metrics, Grafana links, runbooks, logs |

**Drawer (NAV-01):** `...&opsTab=incidents&incidentId={canonicalId}` — overlay; preserves tab, filters, scroll.

## Master Dashboard preservation (XWS-01)

- **Unchanged product role:** executive KPIs, Action Center, Attention Aggregator, financial/technical summaries.
- **Changed ingress:** Dashboard consumes **same** `OperationalIncidentReadV1` and `PlatformHealthReadV1` as POPS (after migration), with presentation filters only.
- **Conflict resolution:** see `14_MASTER_DASHBOARD_CROSS_AUTHORITY_CONFLICT_RESOLUTION.md`.

## Migration from `buildDashboardIncidents()`

| Phase | Behavior |
|-------|----------|
| M0 (today) | Projection-only; documented |
| M1 | Dual-read: persistence + projection diff telemetry |
| M2 | Write authority cutover to Incident Authority; projection **read-only adapter** |
| M3 | Remove projection as authority; adapter deleted |

**Consumers to migrate:** `PlatformOpsService`, `PlatformDashboardService`, `MasterDashboardActionCenterSectionReader`, tests, certification scripts (`33_COMPATIBILITY_MIGRATION_AND_ROLLBACK.md`).

## Non-goals (explicit)

- Automatic webhook/queue/billing remediation (RUN-01, SEC-01).
- New VPS or paid observability SKU (OBS-01).
- Replacing Grafana/Prometheus as metric stores.

## Related documents

Full specification set: `p1/README.md` deliverable index.
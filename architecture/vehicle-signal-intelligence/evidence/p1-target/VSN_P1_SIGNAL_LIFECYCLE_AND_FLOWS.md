# VSN P1 — signal lifecycle and data flows

## Lifecycle states (canonical key × link)

```mermaid
stateDiagram-v2
  [*] --> NOT_APPLICABLE: powertrain_or_policy
  [*] --> UNKNOWN: insufficient_declared_and_observed
  DECLARED_ONLY --> OBSERVED: empirical_proof
  DECLARED_ONLY --> NOT_LISTED: negative_catalog_proof
  UNKNOWN --> DECLARED_ONLY: declared_evidence
  UNKNOWN --> OBSERVED: empirical_without_declared
  OBSERVED --> STALE: freshness_policy
  STALE --> OBSERVED: new_observation
  OBSERVED --> UNKNOWN: link_deactivated
  NOT_LISTED --> DECLARED_ONLY: catalog_refresh
```

**Rules:** Transitions are **computed** by VSI evaluator — VSN supplies mapping + declared metadata; VSN does not store per-vehicle state.

## End-to-end data flow (target)

```mermaid
flowchart TB
  subgraph providers [Provider ingest - existing]
    DIMO[DIMO snapshot/HF]
    HM[HM MQTT/REST/webhook]
    DIMO --> VLS[VehicleLatestState]
    HM --> HMP4[HM-P4 normalize + PG/CH]
  end

  subgraph vsn [VSN authority]
    ONTO[Ontology revision]
    MAP[Mapping registry]
    COMPAT[HM_REFERENCE_IMPORT_VSN_v1]
    CONS[Consumer registry]
    ONTO --> MAP
    COMPAT --> MAP
  end

  subgraph vsi [VSI intelligence]
    MAT[Profile materialization]
    PROF[Capability profiles]
    RES[Read-only resolver]
    MAT --> PROF
    PROF --> RES
  end

  subgraph consumers [Domain modules - migrated]
    BAT[Battery V2]
    DI[Driving Intelligence]
    APDS[APDS]
    FSD[FSD]
  end

  VLS --> MAT
  HMP4 --> MAP
  MAP --> MAT
  PREFLIGHT[DIMO preflight caches] --> MAT
  PROF --> APDS
  RES --> BAT
  RES --> DI
  MAP --> FSD
  CONS -.-> BAT
  CONS -.-> DI
```

## Delivery interval semantics (VSN tab)

| Source | What VSN displays | What VSN must not claim |
|--------|-------------------|-------------------------|
| HM compatibility import | Documented OEM interval / push vs poll | Observed fleet cadence without CH/PG proof |
| DIMO HF/LV profiles (VSI) | Empirical cadence classifiers | HM-documented interval |
| APDS poll logs | Scheduled poll attempts | Provider source time advance |
| Webhook/MQTT timestamps | Last ingress event time | End-to-end OEM guarantee |

## Exclusive telemetry provider (per vehicle)

```mermaid
flowchart LR
  VO[VO link registry] -->|at most one active telemetry| PICK[Active telemetry link]
  PICK --> DIMO_PATH[DIMO materialization]
  PICK --> HM_PATH[HM materialization]
  DIMO_PATH --> PROF[Single profile set per link]
  HM_PATH --> PROF
```

If zero or multiple telemetry links violate target: **fail-closed** materialization with explicit limitation (no silent pick-first).

## Historical evidence timestamps (VSI)

| Timestamp | Meaning | UI label class |
|-----------|---------|----------------|
| `sourceTimestamp` / HM `eventTime` | Provider observation time | Evidence observed at |
| `providerFetchedAt` | Last successful fetch boundary | Last provider fetch |
| `ingestionTime` | Platform receive | Received at |
| `updatedAt` | Row mutation | Persisted at |
| UI render clock | N/A | Must not masquerade as evidence |

## FSD vs signal ledger (dedupe target)

- **One** evidence timeline component per native/canonical pair in VSI.
- FSD run ids appear as **provenance chips**, not duplicate tables.
- Full FSD inspector remains **drill-down drawer**, not top-level tab.
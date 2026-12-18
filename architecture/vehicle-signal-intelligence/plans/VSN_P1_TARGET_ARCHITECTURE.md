# VSN / VSI — P1 target architecture (conceptual)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P1_FINAL_OWNER_DECISION_SEAL` |
| **Workstream** | VSN |
| **Mode** | **Final P1 architecture candidate** (docs only) |
| **Predecessor** | PR [#2800](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2800) merged → `main` |
| **P0 baseline** | Conditional acceptance — [`P0_FINAL_RECONCILIATION_REPORT.md`](../evidence/p0-reconciliation/P0_FINAL_RECONCILIATION_REPORT.md) |
| **Owner seal** | [`../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md) — **VSN-OD-01 … 10 SEALED** |
| **HM binding** | [`P0_HM_ARCHITECTURE_ALIGNMENT.md`](../evidence/p0-reconciliation/P0_HM_ARCHITECTURE_ALIGNMENT.md) |
| **HM reference** | **`HM_REFERENCE_IMPORT_VSN_v1`** (Option D sealed) — **no production SDK** |
| **IMPLEMENTATION_AUTHORIZED** | **NO** |
| **Catalog freeze** | **NOT REQUESTED** |
| **STOP** | `AWAIT_INDEPENDENT_P1_REVIEW` |

## 0. Executive contract

This document is the **final P1 architecture candidate** for Vehicle Signal Normalization (VSN) and Vehicle Signal Intelligence (VSI) after Owner decision seal on PR [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804). It remains **design-only** — no implementation, deploy, or catalog freeze.

- **Single canonical signal authority:** one versioned ontology and one mapping registry — no competing normalization stacks in Core.
- **Reuse ingestion:** DIMO and High Mobility **existing** contracts (VDC/VLS/DIMO processors; HM-P4 normalize + persist) — VSN does not re-parse provider transports.
- **Two Master Admin surfaces:** **VSN** (registry, mappings, consumers, intervals) and **VSI** (per-link declared / observed / availability intelligence).
- **HM admitted invariants:** one active telemetry provider per vehicle (**HM-OWN-04**); one HM app per environment (**HM-OWN-10**); HM-P4 reuse (**HM-OWN-24**).
- **No implementation, deploy, or production certification** is authorized by this document.

Supporting artifacts:

| Document | Role |
|----------|------|
| [`../evidence/p1-target/VSN_P1_DATA_MODEL_AND_BOUNDARIES.md`](../evidence/p1-target/VSN_P1_DATA_MODEL_AND_BOUNDARIES.md) | Entities, ownership, stores |
| [`../evidence/p1-target/VSN_P1_SIGNAL_LIFECYCLE_AND_FLOWS.md`](../evidence/p1-target/VSN_P1_SIGNAL_LIFECYCLE_AND_FLOWS.md) | Lifecycle + data-flow diagrams |
| [`../evidence/p1-target/VSN_P1_UI_INFORMATION_ARCHITECTURE.md`](../evidence/p1-target/VSN_P1_UI_INFORMATION_ARCHITECTURE.md) | Two-tab IA, VSN/VSI UX |
| [`../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md`](../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md) | Consumer cutover strategy |
| [`../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md) | Sealed Owner decisions |
| [`../evidence/p1-target/VSN_P1_OWNER_DECISION_REGISTER.md`](../evidence/p1-target/VSN_P1_OWNER_DECISION_REGISTER.md) | Options archive + sealed table |
| [`../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md`](../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md) | Gates G1–G6 + P1 extensions |
| [`../evidence/p1-target/VSN_P1_TARGET_INDEX.md`](../evidence/p1-target/VSN_P1_TARGET_INDEX.md) | Index |

## 1. Design principles (target)

1. **Provider-independent ontology** — Product semantics use stable `VsiCanonicalSignalKey` (and explicit extensions via **on-demand Owner-approved batch** ontology revisions — **VSN-OD-03**). Provider native names are **mapped**, never primary keys. **No duplicate canonical keys** for semantically identical signals across providers.
2. **One normalization registry** — Versioned **provider-native → canonical** rows (units, transforms, quality hints, provenance class) live under VSN authority; HM seed / DIMO GraphQL inventory **feed** the registry, not duplicate it.
3. **Ingestion stays in provider modules** — DIMO snapshot/HF paths and HM-P4 `HmNormalizedTelemetryDto` remain authoritative for **bytes → typed observation** at the provider boundary.
4. **Declared ≠ observed ≠ current availability** — HM documented intervals and compatibility matrices inform **declared** metadata; VLS/HM current-state inform **observed**; freshness/classifiers inform **current availability** for operations.
5. **Traceability** — Every canonical key links to **module consumer registry** entries (from P0 static trace + runtime registry in implementation phase).
6. **Exclusive telemetry authority** — Per vehicle, at most one active telemetry provider (**HM-OWN-04**); VSN materialization selects that link — no blended DIMO+HM profiles in target state.
7. **Nine locales** — All new Master Admin product copy uses platform i18n (`frontend/src/i18n/*`); no English-only surfaces.
8. **Zero new infrastructure** — PostgreSQL, ClickHouse, Redis, existing workers only (**HM-OWN-18** alignment).

## 2. Logical architecture (layers)

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Master Admin FEUX                                                       │
│   Master Intelligence shell (existing VSI anchor)                         │
│   Tab VSN — one row per canonical signal · read-only catalog initially   │
│   Tab VSI — per-org/link intelligence (declared / observed / limits)    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ read APIs (MASTER_ADMIN)
┌───────────────────────────────▼─────────────────────────────────────────┐
│ VSN (Core) — canonical authority                                        │
│   Ontology revision · mapping registry · consumer registry · intervals  │
│   HM compatibility import slot · DIMO catalog union metadata            │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ feeds profiles / resolver
┌───────────────────────────────▼─────────────────────────────────────────┐
│ VSI (Core) — capability intelligence                                    │
│   Declared/observed profiles · fingerprints · limitations · FSD inputs│
│   Read-only resolver (existing P4) · future APDS read contracts (P5+)   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ reads typed observations
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Provider persistence (no duplicate parsers)                             │
│   DIMO: VDC/VLS + preflight caches + snapshot processors                │
│   HM: P4 normalize → PG current state → CH history                      │
└─────────────────────────────────────────────────────────────────────────┘
```

## 3. Unified provider-independent signal ontology

### 3.1 Canonical key set (baseline)

- **Starting set:** **21** keys in `backend/.../canonical-signal-keys.ts` (P0 reconciled count).
- **Target rule:** Keys are **semantic and stable**; new keys require **on-demand Owner-approved batch** ontology revision (`vsn_ontology_revision` monotonic integer) — **no quarterly mandate** (**VSN-OD-03**).
- **Alias rule:** Providers map into **existing** canonical keys where semantics match; creating a provider-prefixed duplicate canonical key for the same quantity is **forbidden**.
- **Extensions:** Optional **namespace prefixes** for non-DIMO/HM sources (e.g. future Smartcar) without parallel enum files — single registry table keyed by `(ontology_revision, canonical_key)`.

### 3.2 What the ontology defines (per key)

| Field class | Purpose |
|-------------|---------|
| Identity | `canonical_key`, human label i18n id, domain tags (powertrain, location, OBD, …) |
| Value semantics | Physical quantity, allowed units, enum sets, null vs zero rules |
| Evidence classes | Minimum proof for OBSERVED vs DECLARED_ONLY vs NOT_APPLICABLE |
| Consumer hints | Optional links to domain requirement ids (Battery, DI, Trip, …) — not algorithms |

**Non-goal:** Ontology does not encode polling schedules (APDS) or trip boundaries (Trip FSM / DIMO Segments).

## 4. Single canonical signal authority

| Concern | Owner module | Forbidden parallel authorities |
|---------|--------------|-------------------------------|
| Canonical keys & ontology revisions | **VSN** | Duplicate enums in domain modules |
| Provider-native → canonical mappings | **VSN** | Ad-hoc maps in Battery/Tires/DIMO UI |
| HM MQTT parsing | **HM (P4)** | VSN reimplementation |
| DIMO GraphQL field inventory | **DIMO + VSN metadata** | Shadow field lists in consumers |
| Declared catalog (DIMO) | **VO preflight writers + VSI resolver read** | VSN writing preflight rows |
| Empirical observation | **VSI profiles** | Consumers inferring from raw VLS without profile |
| FSD LISTED/OBSERVED states | **FSD orchestration** | VSN inventing FSD without catalog proof |

**Registry freeze:** G3 blocks **production** freeze until Owner selects catalog scope — P1 design may define **mechanism** only.

## 5. Reuse DIMO and HM ingestion contracts

### 5.1 DIMO (unchanged writers)

- Snapshot / HF ingestion → **VDC-ordered VLS** (`VehicleLatestState` with `providerBindingId`, `sourceTimestamp`, `rawPayloadJson`).
- Declared `availableSignals` → **preflight tables** (vehicle-scoped today; per-link attribution rules remain per [`VSI_CROSS_WORKSTREAM_CONTRACTS.md`](../VSI_CROSS_WORKSTREAM_CONTRACTS.md)).
- VSN **indexes** DIMO native paths from [`P0B_DIMO_SIGNAL_INVENTORY.json`](../evidence/p0b/P0B_DIMO_SIGNAL_INVENTORY.json) into mapping registry **metadata**, without altering DIMO fetch code in P1 design phase.

### 5.2 HM (HM-P4 mandatory reuse)

Per [`P0_HM_ARCHITECTURE_ALIGNMENT.md`](../evidence/p0-reconciliation/P0_HM_ARCHITECTURE_ALIGNMENT.md): VSN reads **HmNormalizedTelemetryDto** and HM PostgreSQL/CH projections via **ports** — no `normalizeHmMqttTelemetryPayload` copy.

### 5.3 VSN mapping execution (future implementation shape)

```text
Provider observation (typed) + provider_native_path/id
  → lookup mapping registry (version pin per link or fleet)
  → unit transform + quality tag
  → canonical observation record (input to VSI materialization)
```

Mapping execution may live in a **thin VSN service** called from existing VSI materialization hooks — still **one** registry source.

## 6. Versioned mappings, units, transforms, quality, provenance

**Target entity (conceptual):** `vsn_provider_signal_mapping_v1`

| Dimension | Content |
|-----------|---------|
| Provider | `DIMO` \| `HIGH_MOBILITY` \| … |
| Native identity | GraphQL path, HM MQTT path, or schema pin id |
| Canonical key | `VsiCanonicalSignalKey` or extension key |
| Mapping revision | Monotonic per provider corpus |
| Unit transform | Declarative spec (scale, offset, enum map) — no eval |
| Provenance class | `DECLARED_COMPAT` \| `OBSERVED_INSTRUMENTED` \| `INFERRED` |
| Quality defaults | Staleness tier hints feeding VSI classifiers |
| Supersession | `supersedes_mapping_id`, `retired_at` |

**HM declared delivery** (`HM_REFERENCE_IMPORT_VSN_v1` extract): per **model + package + signal** — `declared_delivery_mode`, `declared_interval_ms` (when periodic), `declared_trigger_conditions` (event-triggered / ignition-off / journey-end per OEM docs), `declared_source_doc_pin`, `unknown_reason` when public docs silent. **No empirical profiling.**

## 7. Declared and observed availability (DIMO + HM)

| Axis | DIMO | HM |
|------|------|-----|
| Declared | `availableSignals` preflight + future per-link catalog | Official compatibility matrix import |
| Observed | VLS + composer extractors | HM-P4 current state + CH history |
| Current availability | Freshness classifiers + VDC connectivity (DIMO); HM-P5 connectivity projection when available | Same VSI limitation model |

**Rule:** HM documented interval **never** alone upgrades empirical axis to OBSERVED.

## 8. Module-level consumer traceability

- **P0 artifact:** [`P0_RECONCILIATION_CONSUMER_TRACE.json`](../evidence/p0-reconciliation/P0_RECONCILIATION_CONSUMER_TRACE.json) (+ P0B matrix).
- **Target:** `vsn_module_consumer_registry` — rows: `(canonical_key, module_slug, file_symbols, evidence_class: STATIC|RUNTIME, cutover_phase)`.
- **VSN UI:** **read-only** registry — **one table row per canonical signal**; provider mappings and HM interval rows in **signal detail**; filters include signal-filtered vehicle/model lists **per provider**.
- **VSI UI** links from signal row → consumers and operational matrix.
- **Migration:** **existing** direct consumers move through phased cutover — not new-path-only — see migration doc.

## 9. Master Admin — two tabs only (existing Intelligence anchor)

**Navigation:** **VSN-OD-01 C+** — retain current **Master Intelligence** route (VSI anchor today); **exactly two** sibling tabs — **VSN** and **VSI**.

| Tab | Audience intent | Replaces (from 7-tab shell) |
|-----|-----------------|----------------------------|
| **VSN** | Platform catalog — **one row per canonical signal** (read-only initially); provider mappings + declared HM intervals in detail | `signals`, registry facets of `profiles` |
| **VSI** | Operations — per vehicle/link declared vs observed, evidence, runs | `overview`, `queries`, `evidence`, `runs`, `ledger` (consolidated) |

**FSD / Ledger:** Technical FSD run/evidence moves under **VSI** sub-panels with deduplicated presentation — not a third top-level tab. Details: [`VSN_P1_UI_INFORMATION_ARCHITECTURE.md`](../evidence/p1-target/VSN_P1_UI_INFORMATION_ARCHITECTURE.md).

**FEUX:** Full SYNQDRIVE-native redesign under registered Master Admin contract + `SHARED_DESIGN_SYSTEM.md`; Figma is reference for approved redesign tasks only.

## 10. License plate and vehicle identification (VSI)

**Known defect (P0):** list DTO `license` vs UI `licensePlate`. **Target:** **VSN-OD-02 B** — `licensePlate` API alias + deprecate `license` — implemented only after implementation admission.

## 11. Constraints checklist

| Constraint | Architecture response |
|------------|----------------------|
| HM Owner Decisions | Inherited; see §5.2 and alignment doc |
| One telemetry provider / vehicle | Exclusive link selection in VSI materialization |
| No catalog freeze | Ontology + mapping **revisions**, not a single frozen enum PR |
| P0 gates preserved | Extended in [`VSN_P1_DEPENDENCY_GATES.md`](../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md) |
| 9 locales | All VSN/VSI tab copy via i18n keys |
| Zero new infra | PG/CH only |
| MOI retired | Ledger fragments only for milestones |
| HM workstream independence | No HM tree edits in VSN P1 design PR |

## 12. Owner decisions and gates (summary)

- **All VSN-OD-01 … 10** → **SEALED** — [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md).
- **Certification** follows **acyclic** gate rules in [`VSN_P1_DEPENDENCY_GATES.md`](../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md) — G3 declared import does not require G2 native OBSERVED; G2 does not require G3 freeze.
- **Implementation / merge / production** remain blocked (**G5 DENIED**).

## 13. Profile mapping revision (**VSN-OD-04**)

- Profile root stores global `mapping_revision` / ontology pin.
- **Per-signal** `mapping_id` + `mapping_revision` required when root revision cannot alone reconstruct mappings (multi-provider rows, partial supersession, disputed overlays).

## 14. STOP

`AWAIT_INDEPENDENT_P1_REVIEW` — independent architecture review (e.g. Grok 4.7) against sealed candidate + remote HEAD; **no** implementation, catalog freeze, merge, or production mutations authorized.
# VSN P1 — data model and authority boundaries

**Status:** Final P1 candidate (no migrations authorized).

**Seal:** [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](VSN_P1_FINAL_OWNER_DECISION_SEAL.md).

## Authority matrix

| Store / concept | Writer authority | Reader authorities | Notes |
|-----------------|------------------|--------------------|-------|
| `VsiCanonicalSignalKey` ontology metadata | **VSN** (revisioned) | VSI, APDS, domains (read) | Code enum today; target adds DB revision metadata |
| `vsn_provider_signal_mapping_*` | **VSN** | VSI materialization, Master VSN UI detail | Many rows per **one** canonical key — **no provider-specific canonical aliases** |
| `vsn_hm_declared_delivery_*` | **VSN** (import extract) | VSN signal detail, VSI declared | Model + package + signal; periodic + **event-triggered** |
| `vsn_module_consumer_registry` | **VSN** (static + runtime hooks) | VSN UI, governance | Traceability |
| `HM_REFERENCE_IMPORT_VSN_v1` blobs | **VSN** (offline import job) | VSN registry, VSI declared | Option D sealed; provenance + QA gates |
| `vehicle_driving_capabilities` / battery preflight | **DIMO/VO writers** | VSI declared resolver | VSN read-only |
| `VehicleLatestState` | **VDC ingest** | VSI composer, domains (legacy) | VSN does not write VLS |
| HM current state / CH history | **HM-P4** | VSN mapping input, VSI | No VSN HM writers |
| `vehicle_signal_capability_profiles` | **VSI** | APDS (read), Master VSI | Unchanged store; richer inputs from VSN mappings |
| FSD evidence tables | **FSD orchestration** | VSI sub-panel | Presentation dedupe only |
| `VehicleDataSourceLink` | **VO** | All | Exclusive telemetry link policy enforced VO-side (target) |

## Conceptual entities

### Ontology revision (`vsn_ontology_revision_v1`)

- `revision_id`, `effective_at`, `changelog`, `approved_by_owner_ref`.
- **Admission:** **on-demand Owner-approved batches** only (**VSN-OD-03**) — no quarterly mandate.
- Maps to **set of canonical keys** + metadata JSON (labels point to i18n key ids).

### Provider mapping row (`vsn_provider_signal_mapping_v1`)

- Keys: `mapping_id`, `provider`, `native_path`, `ontology_revision`, `canonical_key` (**many:1** to canonical).
- `unit_spec_id`, `transform_spec` (JSON schema validated).
- `schema_pin_ref` (DIMO query hash, HM P4-A manifest id).
- `provenance_class`, `quality_hint`.
- Lifecycle: `ACTIVE` | `RETIRED` | `DRAFT`.
- **UI:** surfaced only inside **canonical signal detail**, not as primary table rows.

### HM declared delivery row (`vsn_hm_declared_delivery_v1`)

- Scoped: `oem`, `model`, `model_year` (nullable), `package_id`, `canonical_key` or native path link, `mapping_id`.
- `delivery_mode`: `POLL` | `MQTT_PUSH` | `STREAM` | `MIXED` | `UNKNOWN`.
- `declared_interval_ms` (nullable — absent when event-only).
- `trigger_conditions[]` — e.g. `IGNITION_OFF`, `JOURNEY_END`, `EDGE_TRIGGERED` (from OEM docs extract).
- `source_ref` — pin to `llms-full` excerpt or schema doc id.
- `coverage_status`: `DOCUMENTED` | `UNKNOWN` (never upgraded without source).

### Canonical observation (transient / derived)

- Produced at materialization: `(link_id, canonical_key, value, unit, source_time, ingestion_time, mapping_revision)`.
- Persisted inside profile JSON / profile v3 per **VSN-OD-04**.

### Profile mapping revision (**VSN-OD-04**)

- Profile root: global `mapping_revision` + ontology revision id.
- Per-signal: `mapping_id` + `mapping_revision` **required** when root revision alone cannot reconstruct effective mappings.

### Consumer registry row (`vsn_module_consumer_registry_v1`)

- `canonical_key`, `consumer_module`, `symbol_refs[]`, `static_trace_sha`, `cutover_phase` (`DIRECT` | `PROFILE` | `RESOLVER` | `RETIRED`).

## Boundary violations to eliminate (target)

| Anti-pattern (P0 proven) | Target end state |
|--------------------------|------------------|
| Domain reads DIMO natives without canonical key | Resolver or profile gate — **migrate existing** call sites |
| HM native strings in VSI without mapping row | Block materialization + limitation |
| FSD LISTED without registry proof | FSD guard reads VSN mapping + declared evidence |
| Vehicle list `license` mismatch | **VSN-OD-02 B** |
| Duplicate canonical keys per provider semantics | **Forbidden** — single canonical, multiple mappings |

## Multi-tenant and link scope

- VSN registry rows are **global platform catalog** (not per org).
- Profiles and observations remain **org + vehicle + link** scoped.
- Mapping versions fleet-global (**VSN-OD-05 A** — no org overrides initially).
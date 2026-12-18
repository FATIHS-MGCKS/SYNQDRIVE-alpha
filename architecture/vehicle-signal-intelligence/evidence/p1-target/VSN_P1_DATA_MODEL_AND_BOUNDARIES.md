# VSN P1 — data model and authority boundaries

**Status:** Conceptual target (no migrations authorized).

## Authority matrix

| Store / concept | Writer authority | Reader authorities | Notes |
|-----------------|------------------|--------------------|-------|
| `VsiCanonicalSignalKey` ontology metadata | **VSN** (revisioned) | VSI, APDS, domains (read) | Code enum today; target adds DB revision metadata |
| `vsn_provider_signal_mapping_*` | **VSN** | VSI materialization, Master VSN UI | Versioned native → canonical |
| `vsn_module_consumer_registry` | **VSN** (static + runtime hooks) | VSN UI, governance | Traceability |
| `HM_COMPATIBILITY_IMPORT_v*` | **VSN** (import job) | VSN registry, VSI declared | Owner-authorized import only |
| `vehicle_driving_capabilities` / battery preflight | **DIMO/VO writers** | VSI declared resolver | VSN read-only |
| `VehicleLatestState` | **VDC ingest** | VSI composer, domains (legacy) | VSN does not write VLS |
| HM current state / CH history | **HM-P4** | VSN mapping input, VSI | No VSN HM writers |
| `vehicle_signal_capability_profiles` | **VSI** | APDS (read), Master VSI | Unchanged store; richer inputs from VSN mappings |
| FSD evidence tables | **FSD orchestration** | VSI sub-panel | Presentation dedupe only |
| `VehicleDataSourceLink` | **VO** | All | Exclusive telemetry link policy enforced VO-side (target) |

## Conceptual entities

### Ontology revision (`vsn_ontology_revision_v1`)

- `revision_id`, `effective_at`, `changelog`, `approved_by_owner_ref` (nullable until G4).
- Maps to **set of canonical keys** + metadata JSON (labels point to i18n key ids).

### Provider mapping row (`vsn_provider_signal_mapping_v1`)

- Keys: `mapping_id`, `provider`, `native_path`, `ontology_revision`, `canonical_key`.
- `unit_spec_id`, `transform_spec` (JSON schema validated).
- `declared_interval_ms`, `declared_delivery_mode` (`POLL` | `MQTT_PUSH` | `WEBHOOK` | `MIXED` | `UNKNOWN`).
- `schema_pin_ref` (DIMO query hash, HM P4-A manifest id).
- `provenance_class`, `quality_hint`.
- Lifecycle: `ACTIVE` | `RETIRED` | `DRAFT` (draft requires Owner preview in VSN UI).

### Canonical observation (transient / derived — not a new permanent CH table in P1 design)

- Produced at materialization: `(link_id, canonical_key, value, unit, source_time, ingestion_time, mapping_revision)`.
- Persisted **inside profile JSON** or normalized profile v3 — **VSN-OD-04** selects shape.

### Consumer registry row (`vsn_module_consumer_registry_v1`)

- `canonical_key`, `consumer_module`, `symbol_refs[]`, `static_trace_sha`, `cutover_phase` (`DIRECT` | `PROFILE` | `RESOLVER` | `RETIRED`).

## Boundary violations to eliminate (target)

| Anti-pattern (P0 proven) | Target end state |
|--------------------------|------------------|
| Domain reads DIMO natives without canonical key | Resolver or profile gate |
| HM native strings in VSI without mapping row | Block materialization + limitation |
| FSD LISTED without registry proof | FSD guard reads VSN mapping + declared evidence |
| Vehicle list `license` mismatch | API/UI contract fix (VSI concern) |

## Multi-tenant and link scope

- All VSN registry rows are **global platform catalog** (not per org).
- Profiles and observations remain **org + vehicle + link** scoped.
- Mapping **versions** may be fleet-global; per-org overrides are **VSN-OD-05** (not assumed).
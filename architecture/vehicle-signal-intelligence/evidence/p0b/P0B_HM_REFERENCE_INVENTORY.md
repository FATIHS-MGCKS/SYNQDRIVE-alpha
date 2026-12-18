# P0B High Mobility official reference inventory

| Field | Value |
|-------|-------|
| **Retrieval window** | 2026-12-18 (Europe/Berlin) |
| **Method** | Official public documentation + repository seed cross-check |
| **Bulk Airtable import** | **NOT PERFORMED** (access restriction — see §Airtable) |
| **Empirical HM cadence profiling** | **NOT REQUIRED** (Owner constraint); documented intervals recorded only |

## Canonical public sources

| Source | URL | Content captured in P0B |
|--------|-----|-------------------------|
| HM Car Data API overview | https://www.high-mobility.com/car-data | 26 capability families; certainty metric for update frequency; sample package frequencies |
| HM OEM guides index | https://docs.high-mobility.com/oem-guides | Per-OEM compatibility, regions, packages, consent |
| HM docs corpus (agent/plain) | https://docs.high-mobility.com/llms-full.txt | OEM package frequency tables (Mercedes, VW Group, Hyundai, Kia, Nissan, Ford, Polestar excerpts) |
| MQTT V2 | https://docs.high-mobility.com/docs/vehicle-data/mqtt-v2 | Broker `mqtt-v2.high-mobility.com:8883`; topic `live/level13/{application_id}`; batched JSON |
| Streaming Schema V2 | https://docs.high-mobility.com/api-references/data/streaming-schema-v2 | `diagnostics`, `vehicle_location` capability groups; unit+value+timestamp arrays |
| JSON schema pointers | `json-schema/janus/0002/spec.json`, `json-schema/auto-api/0002/spec.json` | Versioned schema authority (not vendored in-repo in P0B) |
| VW Group OEM guide | https://docs.high-mobility.com/oem-guides/volkswagen-group | Package frequencies; **Audi live GPS limitation**; `fleet-interface.de/supported-brands` model list link |
| Mercedes-Benz OEM guide | https://docs.high-mobility.com/oem-guides/mercedes-benz | Per-package update table (e.g. Vehicle Location 15s/30s/2min) |
| Hyundai OEM guide | https://docs.high-mobility.com/oem-guides/hyundai | Model/year frequency matrix; Gen 3.0 10s–60s streaming |

## Documented update intervals (cadence reference — not SynqDrive observation)

Recorded as **expected cadence authority** per Owner scope. Examples:

| OEM / package (documented) | Stated interval | Notes |
|--------------------------|-----------------|-------|
| Mercedes Vehicle Location | 15s / 30s / 2min | Package-tier dependent |
| Mercedes Mileage | Every 2 min | |
| VW Group Vehicle Location | Every 30s * | *Not available live for Audi; EV location end-of-journey |
| VW Mileage / Base / Trip | Ignition Off | |
| VW Vehicle Health / Maintenance | Every 24 h | |
| Hyundai newer models | every 60s (per model table) | Legacy: ignition off |
| HM marketing sample (generic) | Mileage 60s; Location 5s or 60s | Illustrative — not fleet-specific |

**Push vs pull:** Repository operational note (ChangesView V4.6.39 attestation): Airtable `sampling_frequency` may describe **REST pull** while MQTT push is **edge-triggered** — must not conflate in VSN normalization.

## Native signal identifier namespaces (HM)

| Namespace | Examples | SynqDrive mapping status |
|-----------|----------|--------------------------|
| MQTT V2 `data.diagnostics.*` | `odometer`, `battery_voltage`, DTC-related paths | P4-A normalizer → staging DTO (`hm-p4a-schema-pin.manifest.ts`, 4 fixtures) |
| MQTT V2 `data.vehicle_location.*` | `coordinates`, `altitude`, `heading` | Normalized to lat/lon/speed in P4-A tests |
| Seed compatibility keys (Health app) | `odometer`, `fuel_level`, `battery_level`, … (9) | **Not** 1:1 with VSI `vsi-canonical-signal-v1` |
| Seed compatibility keys (Telemetry app) | `gps_latitude`, `speed`, `trip_derivation_readiness`, … (8) | **Not** 1:1 with VSI canonical |

Repository seed: `backend/scripts/seed-hm-compatibility.ts` (label V4.6.77) — **starter** data, not authoritative OEM universe.

## Production database (read-only)

| Table | Count (2026-12-18) | Interpretation |
|-------|-------------------:|----------------|
| `hm_compatibility_records` | 17 | Starter-scale |
| `hm_compatibility_signals` | 289 | Derived from seed tuples |
| Active `HIGH_MOBILITY` links | 0 | No live HM telemetry attribution on this deploy |

## Airtable official compatibility matrices

| Item | Detail |
|------|--------|
| Public marketing link | HM Car Data page references “detailed data catalog in Airtable” (no stable export URL in marketing HTML) |
| Known share id (internal repo reference) | `shr4Tv65uPkaf5wzy` — cited in `ChangesView.tsx` (Mercedes-Benz Fleets availability verification, 90 rows cited historically) |
| P0B fetch attempt | `https://airtable.com/shr4Tv65uPkaf5wzy` → browser-gated / unsupported shell; **no JSON rows retrieved** |
| Prior authorized method (documented in repo) | `readSharedViewData` with session/CSRF — **requires Owner/HM-authorized operator session**; not rerun in P0B |
| Import feasibility | **FEASIBLE** with authorized shared view or HM platform export; **BLOCKED** for autonomous bulk import in P0B |

## Repository HM implementation cross-reference

| Area | Path | P0B note |
|------|------|----------|
| Module authority | `architecture/high-mobility/` | P4-A–E on `origin/main`; production deploy lags |
| Compatibility API | `HighMobilityCompatibilityService` | Reads DB seed |
| Telemetry normalize | `high-mobility-telemetry-normalize.util.ts` | Partial path coverage |
| VSI declared catalog | DIMO-only for per-link LISTED proof today | HM native → VSI canonical bridge **immature** |

## Completeness verdict

| Dimension | Status |
|-----------|--------|
| Official docs & OEM interval tables | **Captured** (representative, not every OEM page transcribed) |
| Full Airtable matrix rows | **INCOMPLETE** — blocker without authorized export |
| MQTT schema V2 full capability enum | **PARTIAL** (schema URLs + 4 pinned fixtures) |
| Production HM runtime evidence | **INCOMPLETE** (0 active links) |

**Proposed Owner deferral:** Authorize HM Airtable/shared-view export or platform API pull for P1 versioned import (`HM_COMPATIBILITY_IMPORT_v1`).
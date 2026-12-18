# P0 reconciliation — High Mobility source requirements (consolidated)

Consolidates P0, P0B, and adversarial review. **No empirical HM cadence profiling required.**

## Required authoritative sources

| Source type | Purpose | P0 recon status |
|-------------|---------|-----------------|
| Official OEM guides (`docs.high-mobility.com/oem-guides/*`) | Package list, documented intervals, restrictions | **Partial capture** in `P0B_HM_REFERENCE_INVENTORY.md` |
| MQTT V2 + Streaming Schema V2 | Native path names, unit arrays | **Partial** (URLs + 4 repo fixtures) |
| JSON schema pins (`janus` / `auto-api` 0002) | Versioned native identity | **Referenced not vendored** |
| Official Airtable compatibility matrix | Full model × signal × package grid | **BLOCKED** unauthorized bulk export |
| HM platform export (Owner-authorized) | Versioned `HM_COMPATIBILITY_IMPORT_v1` | **Not performed** |

## Documented cadence vs observed freshness

| Layer | Rule |
|-------|------|
| HM OEM tables | **Expected delivery authority** for product copy and VSN “documented interval” field |
| MQTT push | Edge-triggered; may differ from REST `sampling_frequency` in Airtable (repo attestation in ChangesView) |
| SynqDrive DIMO empirical cadence | **Separate evidence class** — HF/LV profiles on VSI; must not be conflated with HM docs |
| Production HM links | **0** active — no HM observed freshness on cited deploy |

## Seed compatibility validity

| Fact | Verdict |
|------|---------|
| `hm_compatibility_records` ×17 / signals ×289 | **Starter seed** (`seed-hm-compatibility.ts`), not OEM-complete |
| HM→VSI canonical mapping | **Immature** for `VsiCanonicalSignalKey` — **HM-P4 normalization contracts exist** on `main`; VSN must reuse [`P0_HM_ARCHITECTURE_ALIGNMENT.md`](P0_HM_ARCHITECTURE_ALIGNMENT.md) § HM-P4 reuse |
| Production runtime HM telemetry | **Not observable** on 2026-12-07 release |

## Import feasibility (authorized only)

1. Owner grants Airtable shared view or HM platform API export.
2. Store as **versioned, append-only** reference artifact (`HM_COMPATIBILITY_IMPORT_v1`).
3. Distinguish **legal reviewed** vs **machine imported** vs **UI localized** per compliance standard.
4. **No** autonomous scrape of gated Airtable in agent runs.

## Workstream boundary

HM implementation / P4 deploy is **HM workstream** — this document **does not** modify HM code or request deploy. **Reconciliation after HM on production** remains `HM_BASELINE_RECONCILIATION_STATUS=PENDING`.
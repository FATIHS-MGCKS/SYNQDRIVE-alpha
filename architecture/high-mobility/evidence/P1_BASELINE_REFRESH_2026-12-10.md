# HM-P1 baseline refresh (repository)

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 1 |
| **`origin/main` @ refresh** | `1091533de529112b461165f78bb7796045809244` |
| **Admitted plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **P0 merge** | `63064a4d841dac8a9d86eac1820323e053d9ef58` (PR #2580) |
| **Production inspection** | **NO** |

## P0 / plan merge evidence (preserved)

Historical HOLD reviews, P0 CI @ `ab2f240f`, plan publication, and admission-prep HOLD @ `c94a33f27` remain append-only. This refresh **adds** post-admission `main` facts without rewriting prior attestations.

## Active HM runtime (summary)

Authoritative curated list: [`ACTIVE_RUNTIME_INVENTORY.md`](ACTIVE_RUNTIME_INVENTORY.md). Mechanical census: `FILE_CENSUS.tsv` (915 paths).

| Layer | Count / note |
|-------|----------------|
| HTTP routes (mounted) | 72 rows in `HTTP.tsv` |
| Nest controllers (active) | 5 (+ compatibility submodule) |
| Workers | `hm-health-polling.scheduler.ts` |
| Master FE | `HighMobilityDataView`, `HighMobilityCompatibilityView` |
| Prisma HM models | `HighMobilityVehicle`, sync logs, latest state tables, compatibility tables — see `DATABASE_MODELS.tsv` |

## Schema / migration / flags (names only)

| Area | Repository fact |
|------|-----------------|
| HM config | `backend/src/config/high-mobility.config.ts` — dual app `HM_HEALTH_APP_*`, `HM_TELEMETRY_APP_*`, optional `HM_MQTT_V2_*` |
| Convergence flags | `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` default **false**; `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` **throws if armed** |
| Offboarding | `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE` can trigger live fleet DELETE (HM-F-014) |
| ClickHouse | No HM-dedicated writer in P0 data plane evidence — HM-F-005 |
| Contract tests | Webhook/signature regression **absent** (HM-F-028); HM unit tests under `backend/src/modules/high-mobility/` |

## FE registration entrypoints

Canonical Vehicle Onboarding owns case/activation. HM-specific registration services exist under `high-mobility-registration.service.ts` / activation helpers — **dual path** until P3. Master Overview registration dialog: see `FRONTEND.md` and VO authority (cross-read required before P3).

## Delta since P0 audit base (`7d22e19dd`)

| Change | SHA / PR |
|--------|----------|
| P0 comprehensive audit merged | `63064a4d` #2580 |
| Master plan candidate merged | `f64c6ad6` #2582 |
| Admission record merged | `1091533de` #2584 |
| HM **implementation** code | **No delta** on audited module paths between P0 merge and admission merge |

## G10 (SynqDrive Code views)

HM-GAP-CODE-VIEWS-001 remains **OPEN** until first applicable HM implementation PR (not closed by P1 docs).
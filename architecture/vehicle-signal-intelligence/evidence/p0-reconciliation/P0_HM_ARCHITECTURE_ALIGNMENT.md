# P0 reconciliation — HM architecture alignment (binding admissions)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P0_HM_ARCHITECTURE_ALIGNMENT` |
| **Mode** | Targeted documentation reconciliation |
| **PR** | [#2800](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2800) |
| **IMPLEMENTATION_AUTHORIZED** | NO |
| **HM workstream** | **Read-only reference** — no HM code, ledger, or phase changes from VSN |

## Immutable HM authorities (do not reopen)

| Authority | Pin |
|-----------|-----|
| HM Master Implementation Plan | PR [#2582](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2582) merge `f64c6ad6fec994689f202c7781cef9c6d46475d9`; content SHA256 `483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7` — [`HM_MASTER_PLAN_CONTENT_PIN.md`](../../../high-mobility/evidence/HM_MASTER_PLAN_CONTENT_PIN.md) |
| Owner admission | PR [#2584](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2584); decision **HM-OD-PLAN-ADMIT** — [`HM_OWNER_ADMISSION_HM_OD_PLAN_ADMIT_2026-12-10.md`](../../../high-mobility/evidence/HM_OWNER_ADMISSION_HM_OD_PLAN_ADMIT_2026-12-10.md) |
| Owner decisions | **HM-OWN-01 … HM-OWN-36** — register §1 in [`HM_MASTER_IMPLEMENTATION_PLAN.md`](../../../high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md) (body **immutable** post-admission) |
| P1 normative contracts | [`P1_NORMATIVE_CONTRACTS_2026-12-10.md`](../../../high-mobility/evidence/P1_NORMATIVE_CONTRACTS_2026-12-10.md) (NC-01 … NC-11) |
| Phase contracts | HM-P2 … HM-P6 execution exits in master plan §4; HM-P4 telemetry foundation is the **normalization/persistence** boundary for VSN |

VSN documentation **accepts** these as binding product/architecture direction. VSN **does not** modify admitted HM decisions, re-litigate HM-OWN rows, or claim HM phase completion.

## Target vs legacy (mandatory distinction)

### Approved HM target architecture (binding)

| Invariant | Owner decision / contract | VSN implication |
|-----------|---------------------------|-----------------|
| One HM application per deployment **environment** | **HM-OWN-10**, NC-01/02; plan §3.1 | VSN must not assume separate Health-APP vs Telemetry-APP product identities in target state |
| **No** separate active Health vs Telemetry **HM integrations** as parallel runtime authorities | HM-P2 exit (single adapter); plan §3.2, §3.6 | VSN treats HM as **one provider stream** with unified provenance after P2/P4 convergence |
| **At most one active telemetry provider per vehicle** | **HM-OWN-04**, NC-04; plan §3.1 | VSN normalization owner is **exclusive** per vehicle: DIMO **or** HM (not simultaneous telemetry authorities); provider switch preserves `Vehicle.id` (**HM-OWN-03**, NC-05) |
| No DIMO+HM combination for **new** operational paths | **HM-OWN-01**, **HM-OWN-11** | `DIMO_PLUS_HM` legacy cohort only — not a VSN design target |
| HM telemetry: normalized observation + PG current state + CH history | **HM-OWN-14/16/25/26**, NC-06 | VSN **reads** HM-persisted semantics; does not re-ingest MQTT natively |
| Downstream intelligence deferred until Rental redesign | **HM-OWN-15**, NC-06.4; HM-P5 | VSN profile/catalog **design** may proceed under G1; **no** HM→trip/health/battery wiring from VSN PRs |
| Reuse provider-neutral telemetry contracts | **HM-OWN-24** | VSN maps **to** `VsiCanonicalSignalKey` **from** HM normalized outputs — no duplicate HM parser |

### Current production / repository legacy (observed P0 — not target)

| Legacy surface | Epistemic status | Notes |
|----------------|------------------|-------|
| `high-mobility.config.ts` dual Health/Telemetry app model | **LEGACY vs HM-OWN-10** | Target is single-app consolidation (HM-P2) |
| Separate `high-mobility-telemetry-app-ingestion` vs health polling schedulers | **LEGACY split transport** | Target: one shared transport/OAuth/webhook authority (plan §3.2) |
| `VehicleDataSourceLink` partial unique per `(vehicle_id, source_type, source_subtype)` | **IMPLEMENTED** | Allows multiple **active** rows differing by subtype — **conflicts with HM-OWN-04 target** when interpreted as DIMO + HM or HM Health + HM Telemetry concurrently |
| Production fleet (2026-12-18 recon) | **4 vehicles, DIMO active links only** | **0** active HM links on cited deploy — HM target not observable in production yet |
| HM→`vsi-canonical-signal-v1` mapping | **NOT DELIVERED** | Compatibility seed ≠ OEM matrix; VSN P1 mapping is **downstream of** HM-P4 normalization |

**Rule:** P0 evidence describes **legacy + partial main** honestly; P1 VSN architecture **must align to HM target**, not extrapolate legacy dual-app/subtype patterns as permanent.

## HM-P4 canonical normalization — reuse contract (no duplication)

HM-P4 delivers **provider-native → normalized observation** and persistence. VSN **must reuse** these artifacts instead of parallel HM parsing or provenance:

| Contract | Location | Role |
|----------|----------|------|
| Pinned MQTT schema fixtures | `backend/src/modules/high-mobility/hm-p4a-schema-pin.manifest.ts` | Versioned native shape authority for tests |
| Shared MQTT normalizer | `backend/src/modules/high-mobility/high-mobility-telemetry-normalize.util.ts` | `normalizeHmMqttTelemetryPayload` — single parse path |
| Normalized DTO | `backend/src/modules/high-mobility/dto/high-mobility.dto.ts` — `HmNormalizedTelemetryDto` | Typed values + units post-normalize |
| NC-06.1 provenance | `backend/src/modules/high-mobility/high-mobility-p4a-telemetry-provenance.util.ts` — `buildHmTelemetryProvenance`, `assertHmTelemetryPersistenceIdentityScope` | Provider, app container, schema version, event/ingestion time, **authorized link id**; **denies VIN-only persistence** |
| Current-state merge logic | `backend/src/modules/high-mobility/high-mobility-telemetry-current-state.logic.ts` | Per-signal ordering / partial updates (P4-B) |
| Current-state service | `backend/src/modules/high-mobility/high-mobility-telemetry-current-state.service.ts` | PostgreSQL projection writer |
| CH history handoff | `backend/src/modules/high-mobility/high-mobility-telemetry-clickhouse-history.service.ts` | Historical stream (P4-C) |
| P4-A unit gate | `npm run test:high-mobility:p4a-mapping-contract:unit` | Mapping/provenance contract regression |
| NC-06.4 routing guard | `HighMobilityTelemetryRoutingService` characterization (P4-A) | **No** trip/health/battery invocation until HM-P5/Rental scope |

**Out of scope for HM-P4 (VSN must not expect here):** `VsiCanonicalSignalKey` enum mapping, declared/observed VSI profiles, FSD LISTED/OBSERVED, Master VSI UX — **VSN-owned**, fed from HM outputs + compatibility reference data per [`P0_HM_SOURCE_REQUIREMENTS.md`](P0_HM_SOURCE_REQUIREMENTS.md).

## Precise HM → VSN/VSI handoff

```text
[HM-P2] Single HM app + unified ingest (target)
    → MQTT / REST / webhook
[HM-P4-A] normalizeHmMqttTelemetryPayload + HmNormalizedTelemetryDto + HmTelemetryProvenance
    → assertHmTelemetryPersistenceIdentityScope(link + tenant; not VIN-only)
[HM-P4-B] HM current-state projection (PostgreSQL; per-signal monotonic rules)
[HM-P4-C] HM ClickHouse history (durable handoff; idempotent writes)
[HM-P5] VDC minimal connectivity projection (HM-F-010); still no Trip/Health/Battery intelligence
────────────────────────────────────────── VSN boundary ──────────────────────────────────────────
[VSN P1+] Read HM-projected current state + provenance via approved Core ports/DI
    → Map supported HM native paths → VsiCanonicalSignalKey (versioned mapping table; reuse HM compatibility seed only as starter)
    → Materialize link-scoped declared/observed profiles (existing VSI composer rules)
    → APDS/FSD consume VSI truth; APDS does not parse HM MQTT directly
```

**Attribution rules (aligned with NC-06 + VO):**

1. Profile materialization uses **`authorizedVehicleDataSourceLinkId`** from HM provenance — same class as VSI link-scoped DIMO rules in [`VSI_CROSS_WORKSTREAM_CONTRACTS.md`](../../VSI_CROSS_WORKSTREAM_CONTRACTS.md).
2. **HM documented interval** (OEM tables / `HM_COMPATIBILITY_IMPORT_v1`) feeds **declared** metadata only — not empirical OBSERVED.
3. **One telemetry provider per vehicle (target):** composer chooses **one** active telemetry link for normalization owner; HM and DIMO observations **must not** be merged as co-equal authorities on the same vehicle in target state.
4. VSN **does not** register HM vehicles, mutate clearance, or change HM-P4 writers.

## HM phase map vs VSN dependency (read-only)

| HM phase | Relevance to VSN P0/P1 |
|----------|------------------------|
| HM-P2 | Single-app + security — prerequisite for trustworthy HM provenance fields |
| HM-P3 | Exclusive provider link / no new DIMO_PLUS_HM — aligns with one-telemetry-provider |
| HM-P4 | **Mandatory reuse layer** for any HM empirical observation in VSN |
| HM-P5 | Connectivity only; **explicitly not** VSI profile delivery (**HM-OWN-15**) |
| HM-P6 | Master Admin UX — separate from Master **VSI** intelligence tabs (7 vs 2 target documented in P0 recon) |
| HM-P7/P8 | Certification/deploy — `HM_BASELINE_RECONCILIATION_STATUS` remains **PENDING** until Owner-authorized production evidence |

## Workstream independence & MOI

- **HM:** execution, merge, and ledger fragments remain HM-owned; VSN does not edit `architecture/high-mobility/**` in this reconciliation.
- **VSN:** updates only under `architecture/vehicle-signal-intelligence/**` (+ cross-reference in `VSI_CROSS_WORKSTREAM_CONTRACTS.md`).
- **MOI:** no `PROGRESS_LEDGER.md` hand-edits; optional milestone fragments follow MCE fragments-only policy if ledger row needed later.

## Reconciled corrections to prior P0 prose

| Prior statement | Correction |
|-----------------|------------|
| “Owner must define whether HM Health + Telemetry + DIMO is allowed” | **Superseded for target architecture** by **HM-OWN-04** and **HM-OWN-10**: not allowed as simultaneous telemetry authorities / dual HM integrations. Legacy DB subtype rows are **migration debt**, not an open product option. |
| “HM→VSI mapping immature” | **Still true** for canonical keys; **HM-P4 normalization is mature in repo** on `main` — VSN must **reuse** it, not rebuild. |
| HM cadence profiling required | **Unchanged NO** — documented HM intervals vs DIMO empirical cadence remain separate evidence classes. |

## STOP

`AWAIT_OWNER_P0_BASELINE_ACCEPTANCE` — docs reconciliation only; does not grant implementation, HM deploy, or observed-capability certification.
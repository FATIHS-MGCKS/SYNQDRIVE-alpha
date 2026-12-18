# VSN / VSI P0 Comprehensive Audit Report

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_VSI_COMPREHENSIVE_P0_AUDIT` |
| **Workstream** | VSN (Vehicle Signal Normalization & Vehicle Signal Intelligence Redesign) |
| **Mode** | ARCHITECTURE_FIRST_DEEP_AUDIT — `IMPLEMENTATION_AUTHORIZED=NO` |
| **Auditor run** | 2026-12-18 (Europe/Berlin) |
| **Repository baseline** | `origin/main` @ `cb9588f4d75f1778ed5afede7ce22d9411e800d1` |
| **Production baseline** | Hostinger VPS read-only @ `2026-12-18`; release symlink `20261207204716_v4994` (deploy **2026-12-07** UTC) |
| **HM workstream** | Not modified; HM-P4 slices through P4-E on `main` **not** on cited Production release |

---

## 1. Executive summary

SynqDrive already has a **mature Vehicle Signal Intelligence (VSI)** vertical (profiles, declared vs observed reconciliation, FSD persistence, Master Admin read surfaces) but **no separate VSN product module or authority**. Owner-mandated **VSN** is a **greenfield normalization layer** atop existing VSI canonical vocabulary (`vsi-canonical-signal-v1`, **21** keys) and parallel domain registries (Driving Intelligence chassis catalog, Battery V2 canonical envelopes, HM compatibility seed).

**P0B extension (same PR #2800):** inventories under [`evidence/p0b/`](p0b/P0B_EVIDENCE_INDEX.md).

**P0 final reconciliation (authoritative baseline):** [`evidence/p0-reconciliation/P0_RECONCILIATION_INDEX.md`](p0-reconciliation/P0_RECONCILIATION_INDEX.md) supersedes conflicting P0/P0B narrative; this document remains the preliminary architecture discovery narrative with reconciled footnotes.

**Audit verdict:** P0 reconstruction is **sufficient for Owner P0 review** on architecture, gaps, and dependencies, with **explicit incomplete coverage** on: (a) fleet-wide DIMO `availableSignals` union at scale, (b) full official High Mobility compatibility matrix import, (c) structured Ruptela SVL export, (d) production parity with `main` after HM closeout. **Do not certify production-equivalent behavior** until post-HM deploy reconciliation (Owner stop condition).

**Canonical authority preserved:** Single VSI registry file `backend/src/modules/vehicle-intelligence/vehicle-signal-intelligence/canonical-signal-keys.ts` — **no competing authority created** in this audit.

---

## 2. Baselines

### 2.1 Repository (`origin/main` @ `cb9588f4d`)

| Surface | Evidence |
|---------|----------|
| VSI module authority | `architecture/vehicle-signal-intelligence/` — registry `AUDIT_IN_PROGRESS` |
| VSI implementation | `backend/src/modules/vehicle-intelligence/vehicle-signal-intelligence/` (~293 TS files) |
| FSD | `full-signal-discovery/`, `fsd-integration/` + Prisma `fsd_discovery_*` |
| HM integration | `architecture/high-mobility/` — P4-A–P4-E on `main`; telemetry CH mirror migration `008_hm_telemetry_observations.sql` |
| Master VSI UI | `frontend/src/master/intelligence/VsiMasterIntelligenceView.tsx` |

### 2.2 Production (read-only SQL + release path)

| Metric | Value | Confidence |
|--------|-------|------------|
| Active DIMO links | 4 | CONFIRMED |
| Active HM links | 0 | CONFIRMED |
| `vehicle_signal_capability_profiles` | 4 | CONFIRMED |
| `vsi_provider_catalog_axes` rows | 32 | CONFIRMED |
| Distinct P3A native names (catalog) | 8 | CONFIRMED |
| `fsd_discovery_runs` | 4 | CONFIRMED |
| `fsd_discovery_signal_evidence` | 187 rows, **56** distinct `signal_name` | CONFIRMED |
| FSD evidence by state | DEFERRED 67, DECLARED_ONLY 67, NOT_EVALUABLE 49, **OBSERVED 4** | CONFIRMED (rows) — **reconciled:** all 4 OBSERVED = synthetic `__fsd3_declared_catalog_fingerprint__`; **0 native signals OBSERVED** — see [`p0-reconciliation/P0_HISTORICAL_EVIDENCE_ATTRIBUTION.md`](p0-reconciliation/P0_HISTORICAL_EVIDENCE_ATTRIBUTION.md) |
| `vehicle_latest_states` | 6 | CONFIRMED |
| `vehicle_provider_source_observations` (VSI03 P2C) | 1288 | CONFIRMED |
| HM compatibility DB | 17 records, 289 signal rows | CONFIRMED (starter seed scale) |
| Deploy vs `main` | **>10 days skew**; HM-P4 CH/history not on cited release | CONFIRMED |

**Limitation:** No production flag/env dump performed (read-only aggregate SQL only; no customer payload export).

---

## 3. Architecture reconstruction

### 3.1 Ownership (from `VSI_CROSS_WORKSTREAM_CONTRACTS.md`)

```mermaid
flowchart TB
  VO[Vehicle Onboarding / VehicleDataSourceLink]
  VDC[VDC + DimoSnapshotProcessor]
  VLS[(VehicleLatestState)]
  CH[(ClickHouse telemetry_*)]
  VSI[VSI Profiles + Evaluator]
  FSD[FSD Runs + Evidence]
  APDS[APDS Shadow]
  DOM[Battery / DI / DTC consumers]

  VO --> VDC
  VDC --> VLS
  VDC --> CH
  VLS --> VSI
  VDC --> VSI
  FSD --> FSDT[(fsd_discovery_*)]
  VSI --> PROF[(vehicle_signal_capability_profiles)]
  APDS -. read-only planned .-> VSI
  VSI -. capability resolver .-> DOM
```

| Component | Owns | Does not own |
|-----------|------|----------------|
| **VSI** | Per-link capability profiles; declared/observed; fingerprints; cadence intelligence | Trip boundaries; poll schedules; domain health algorithms |
| **VSI03 P2C** | Forensic per-poll observations | Product profile truth |
| **FSD** | Provider discovery runs, stage evidence, catalog/historical probes | Routine profile materialization |
| **Signal Ledger (UI)** | Presentation of `signalsSnapshot` on profile | Separate persistence |
| **VDC** | Monotonic VLS; connectivity runtime (DIMO-centric today) | `availableSignals` semantics |
| **APDS** | Shadow polling optimization | Mutating VSI; declaring LISTED without catalog proof |

### 3.2 Data stores (PostgreSQL + ClickHouse)

| Store | Role |
|-------|------|
| `vehicle_signal_capability_profiles` | Durable VSI product artifact `(org, vehicle, providerSourceLinkId)` |
| `vehicle_signal_capability_profile_revisions` | P5-H1 history (flag default OFF) |
| `vsi_provider_catalog_axes` | P3A per-link declared catalog from preflight |
| `vehicle_latest_states` | VLS / latest telemetry bundle |
| `vehicle_provider_source_observations` | VSI03 P2C ledger |
| `fsd_discovery_runs` / `stages` / `signal_evidence` | FSD-2 persistence |
| `vehicle_driving_capabilities` / `vehicle_battery_capabilities` | Vehicle-scoped preflight (legacy declared catalog) |
| `hm_compatibility_records` / `hm_compatibility_signals` | HM Master checker (seed-scale in Production) |
| CH `telemetry_snapshots`, `telemetry_hf_*`, `hm_telemetry_observations` | Historical / HF mirrors |

### 3.3 APIs (representative)

| API | Path pattern | Notes |
|-----|--------------|-------|
| VSI internal inspection | `api/v1/internal/vsi/signal-profiles/...` | MASTER_ADMIN |
| Capability resolver | `api/v1/internal/vsi/capability-resolver/...` | Read-only P4 |
| Master VSI read | `admin/master-intelligence/vsi` | Overview, profile, revisions |
| Master FSD read | `admin/master-intelligence/vsi/.../fsd/*` | Summary, signals, runs, inspector |
| Master APDS read | `admin/master-intelligence/apds` | Correlation with VSI |

### 3.4 Duplication / technical debt (high signal)

| ID | Sev | Finding | Evidence |
|----|-----|---------|----------|
| VSN-F-001 | HIGH | **Parallel canonical vocabularies** — VSI 22-key registry vs Driving `CHASSIS_SIGNAL_CATALOG` vs Battery canonical envelopes vs HM seed keys — no unified VSN layer | `canonical-signal-keys.ts`, `driving-signals/`, `canonical-battery/` |
| VSN-F-002 | HIGH | **Declared catalog vehicle-scoped** — multi-active link → declared UNKNOWN; P3A per-link writer/resolver flags default **false** | `CURRENT_STATE.md`, `vsi-declared-catalog.resolver.ts` |
| VSN-F-003 | MED | **Master VSI 7 tabs** vs Owner target **2 tabs (VSI + VSN)** | `VsiMasterIntelligenceView.tsx` tabs array |
| VSN-F-004 | MED | **FSD catalog vs Signal Ledger overlap** — FSD explorer + profile ledger both list signals with different completeness semantics | FSD read DTOs + `VsiSignalLedgerTab` |
| VSN-F-005 | HIGH | **Production deploy lag** — VSI/HM/FSD fixes on `main` not on Production release | SSH release symlink vs `git log` |
| VSN-F-006 | MED | **HM → VSI canonical bridge immature** — P4-A pins 4 MQTT fixtures; HM compatibility DB is seed not official matrix | `hm-p4a-schema-pin.manifest.ts`, `seed-hm-compatibility.ts` |
| VSN-F-007 | MED | **brake_pedal_position** registry-only; consumer requirement exists but not materialized | `canonical-signal-keys.ts`, `vsi-consumer-requirements.registry.ts` |
| VSN-F-008 | LOW | **Timestamp UX** — `formatUtcProvenance` shows ISO UTC string plus locale (dual display); conflates evaluation vs observation | `VsiMasterIntelligenceView.tsx` |
| VSN-F-009 | HIGH | **Consumer registry pending** — all runtime ELIGIBLE gates need `maxSignalAgeMs` Owner/domain approval | `vsi-consumer-requirements.registry.ts` |
| VSN-F-010 | MED | **VSI capability resolver not wired** to domain runtime (adapter contracts only) | `CURRENT_STATE.md` P4 section |

---

## 4. DIMO signal inventory (repository-grounded)

### 4.1 Inventory method layers

| Layer | Mechanism | Count (this audit) |
|-------|-----------|-------------------|
| **A. VSI canonical registry** | `VSI_CANONICAL_SIGNAL_DEFINITIONS` | **22** keys |
| **B. VSI materialization** | `VSI_PROFILE_MATERIALIZATION_KEYS` | **12** keys with profile snapshots |
| **C. P3A declared catalog mapping** | `VSI_P3A_MATERIALIZATION_CATALOG_KEYS` | **8** DIMO `availableSignals` axes |
| **D. Routine DIMO snapshot poll** | `buildLatestSnapshotQuery` field selection | **~30** scalar/location signals per poll |
| **E. HF historical poll** | `high-frequency.query.ts` | **15** averaged fields (not native frequency) |
| **F. Native discovery (VLS walk)** | Top-level `rawPayloadJson` keys, bounded 512 | **Unbounded union** per vehicle; merged into profile JSONB when flags ON |
| **G. FSD persisted evidence** | Production `fsd_discovery_signal_evidence` | **56** distinct names (small fleet) |
| **H. Audit scripts** | brake/tire/fleet connectivity audits | Module-specific DIMO name lists |

**Reconciliation:** There is **no single automated DIMO universe table** in-repo. Full-fleet union requires offline aggregation (FSD runs, native discovery inventory, or privileged `availableSignals` sweep) — **not executed** in P0 (zero cost, no live discovery).

### 4.2 VSI canonical ↔ DIMO primary mapping (authoritative)

| Canonical key | DIMO primary | Materialized | P3A catalog |
|---------------|-------------|--------------|-------------|
| lv_voltage | lowVoltageBatteryCurrentVoltage | yes | yes |
| hv_battery_soc | powertrainTractionBatteryStateOfChargeCurrent | yes | yes |
| hv_charging_active | powertrainTractionBatteryChargingIsCharging | no | no |
| fuel_level_relative | powertrainFuelSystemRelativeLevel | yes | yes |
| engine_rpm | powertrainCombustionEngineSpeed | yes | no |
| vehicle_speed | speed | yes | yes |
| odometer | powertrainTransmissionTravelledDistance | yes | yes |
| position_coordinates | currentLocationCoordinates | yes | yes |
| diagnostic_trouble_code | obdDTCList | yes | yes |
| tire_pressure | chassisAxleRow1WheelLeftTirePressure (family) | no | no |
| warning_indicator | chassisTireSystemIsWarningOn | no | no |
| accelerator_pedal_position | powertrainCombustionEngineAcceleratorPedalPosition | yes | yes |
| brake_pedal_position | *(none — registry only)* | no | no |
| device_connectivity, provider_* , trip_activity, events | metadata / derived | partial | no |

### 4.3 DIMO poll signals observed in code but not VSI-canonical

Examples from `latest-vehicle-snapshot.query.ts` without `primaryDimoSignalName` in VSI registry:  
`powertrainFuelSystemAbsoluteLevel`, `powertrainTractionBatteryStateOfHealth`, `powertrainTractionBatteryCurrentPower`, `powertrainTractionBatteryCurrentVoltage`, charging cable/power/limit/addedEnergy, `powertrainTractionBatteryRange`, `powertrainCombustionEngineECT`, per-wheel tire pressures (4 wheels), `isIgnitionOn`, `obdIsPluggedIn`, `obdEngineLoad`, `powertrainType`, etc.

**Status:** **OBSERVED_BUT_NOT_MAPPED** or consumed only via **domain-specific** paths (Battery V2 HV snapshots, tire health, connectivity).

### 4.4 Cadence semantics (DIMO)

| Source | Rule |
|--------|------|
| VSI profile cadence | Trip-scoped HF for RPM; LV from `battery_measurements`; **aggregation ≠ native rate** documented |
| APDS | Poll scheduling — orthogonal to VSI observation proof |
| FSD FSD4 | Historical query acceptance — evidence_state machine |

---

## 5. High Mobility compatibility inventory

### 5.1 Repository state

| Asset | Status |
|-------|--------|
| Official HM docs / Airtable | Referenced in HM P0 evidence; **not fully imported** as versioned artifact in this audit |
| `seed-hm-compatibility.ts` | V4.6.77 **starter** dataset — 9 Health + 8 Telemetry group keys × brand/model seeds |
| HM MQTT normalization | P4-A **4 pinned fixtures**; `high-mobility-telemetry-normalize.util.ts` |
| HM compatibility API | `HighMobilityCompatibilityService` reads DB |
| VSI HM link | Lifecycle enqueue on HM link create; declared catalog DIMO-only today |

### 5.2 HM signal identifier sets (seed contract)

**Health (9):** odometer, fuel_level, battery_level, remaining_range, dashboard_warnings, service_distance, service_time, oil_service, ignition  

**Telemetry (8):** gps_latitude, gps_longitude, gps_timestamp, ignition, odometer, speed, heading, trip_derivation_readiness  

**Gap:** Seed keys **do not align 1:1** with VSI `vsi-canonical-signal-v1` keys or MQTT V2 path taxonomy without an Owner-approved mapping matrix.

### 5.3 Production

| Metric | Value |
|--------|-------|
| Active HM links | 0 |
| Compatibility records | 17 |
| Compatibility signal rows | 289 |

**Interpretation:** Compatibility UI testable; **not** a complete OEM universe.

### 5.4 Documented update intervals

**Not extracted in P0** from Airtable/OEM tables into repo. HM P0 register notes **HM-F-022** schema pin gaps. For P1: Owner must authorize **versioned import** pipeline (subject to HM license).

---

## 6. Ruptela SVL feasibility

| Item | Assessment |
|------|------------|
| Public URL | `https://vehicles.ruptela.com/vehicles` — HTML table (brand, model, generation, years, regions, devices, connection method) |
| Structured API | **Not identified** in P0 (no public JSON export discovered without auth) |
| DIMO implication | Ruptela hardware capability **≠** DIMO API signal availability — preserve VO `connectionIdentity` / modality separation |
| Recommended P1 direction | Owner decision: manual authorized export vs scraper vs DIMO/Ruptela partnership data; store with provenance + retrieval date |

---

## 7. Normalization gap matrix (summary)

See §4.2 for mapped core. Gap classes:

| Class | Count direction | Examples |
|-------|-----------------|----------|
| CATALOG_ONLY | 22 registry − 12 materialized | hv_charging_active, tire_pressure family |
| OBSERVED_BUT_NOT_MAPPED | Poll fields >> registry | HV SOH, absolute fuel, ignition |
| UNMAPPED_PROVIDER_SIGNAL | Native discovery inventory | Keys in VLS not matching `evaluateCanonicalProviderNativeAlias` |
| UNSAFE_ALIAS_RISK | Documented | SOC display vs current; odometer trip-relative; lastSeen vs connectivity |
| HM_NAMESPACE_DRIFT | Seed vs MQTT vs VSI | gps_latitude vs position_coordinates |

**No new canonical IDs approved in P0.**

---

## 8. Consumer traceability matrix (abbreviated)

Legend: **ARU** ACTIVE_RUNTIME_USAGE · **INA** IMPLEMENTED_NOT_ACTIVATED · **PLN** PLANNED · **NKU** NO_KNOWN_USAGE · **UNK** UNKNOWN

| Canonical key | Consumer | Usage class | Evidence path |
|---------------|----------|-------------|---------------|
| lv_voltage | Battery V2 | ARU | LV measurements, canonical battery resolver |
| hv_battery_soc | Battery V2 | ARU | HV snapshots / gates |
| engine_rpm | Driving Intelligence (DS4 HF) | INA | Cadence on profile; DS4 design contract |
| vehicle_speed | DI EXP021 | ARU | Trip QC, motion FSM inputs |
| position_coordinates | DI / trips | ARU | GPS context |
| diagnostic_trouble_code | DTC module | ARU | DTC snapshot + VSI DTC-01A bridge |
| provider_source_timestamp | Trip FSM / APDS | PLN/INA | Requirements registry; APDS design-only approval |
| accelerator_pedal_position | DI behavior | INA | Extractor exists; pipeline incomplete |
| brake_pedal_position | DI | PLN | Requirement only — not materialized |
| fuel_level_relative | Energy events / EED | ARU | Enrichment paths |
| odometer | Multiple | ARU | Trips, energy, display |
| device_connectivity | Connectivity UI | ARU | VSI composer + connectivity state |
| HM telemetry keys | HM health groups | INA | `high-mobility-signal-usage.service`; routing stub |

Full matrix extension deferred to P1 tooling (static analysis + runtime flag audit).

---

## 9. Master Admin UI/UX findings

| ID | Sev | Finding |
|----|-----|---------|
| UI-F-001 | HIGH | **Seven primary tabs** (overview, signals, profiles, queries, evidence, runs, ledger) vs Owner **two-tab** VSI/VSN target |
| UI-F-002 | MED | License plate **is included** in vehicle picker label when API returns `licensePlate` — gaps are **data/API**, not missing UI field | `VsiMasterIntelligenceView.tsx` lines 163–167 |
| UI-F-003 | MED | **Technical tab naming** (FSD, cadence, queries) — high cognitive load for ops users |
| UI-F-004 | MED | **Ledger vs FSD signals tab** — overlapping signal lists, different catalog completeness |
| UI-F-005 | LOW | **9-locale** coverage for `master.intelligence.vsi*` + v2 packs present; FEUX validation not re-run in P0 |
| UI-F-006 | MED | Owner VSN targets (Airtable-style tables, vehicle compatibility views, signal-centric filters) — **not implemented** (expected P0 boundary) |

---

## 10. Security and tenant isolation

| Control | Status |
|---------|--------|
| Master VSI/FSD read | `MASTER_ADMIN` role on controllers |
| Profile scope | `(organizationId, vehicleId, providerSourceLinkId)` |
| P1-f HF cadence | Per-trip / link-scoped CH reads (fix for cross-link bleed) |
| Production audit | Aggregate counts only — no PII export |
| HM webhook | HM module fail-closed patterns (see HM P0 register) |

---

## 11. Provider cadence and freshness matrix (condensed)

| Provider | Expected cadence authority | Observed cadence in SynqDrive |
|----------|---------------------------|------------------------------|
| DIMO | Device + poll + aggregation; VSI infers from HF/LV samples | Profile `cadenceIntelligence`; **not** native 1 Hz claims without proof |
| HM | **Documented OEM intervals** (P1 import target) | MQTT/REST ingestion timestamps; health polling scheduler |
| SynqDrive fetch | `provider_last_successful_fetch` | Distinct from `provider_source_timestamp` (P1-b) |

---

## 12. Evidence index (P0)

| Artifact | Path |
|----------|------|
| VSI current state | `architecture/vehicle-signal-intelligence/CURRENT_STATE.md` |
| Cross-workstream contracts | `VSI_CROSS_WORKSTREAM_CONTRACTS.md` |
| Canonical registry | `backend/.../canonical-signal-keys.ts` |
| Consumer requirements | `vsi-consumer-requirements.registry.ts` |
| P0A integrity matrix | `evidence/SIGNAL_INTEGRITY_MATRIX_2026-10-30.*` |
| FSD read API | `docs/api/vsi-master-fsd-read-v1.md` |
| HM P0 findings | `architecture/high-mobility/plans/P0_FINDINGS.md` |
| HM P4-A pin | `hm-p4a-schema-pin.manifest.ts` |
| Production SQL aggregates | This report §2.2 (2026-12-18 SSH) |

---

## 13. Workstream dependencies

| Dependency | Impact on VSN P1 |
|------------|------------------|
| HM implementation closeout + Production deploy | Required before production-certified VSN evidence |
| Owner approval of unified vs federated registry | Blocks canonical expansion |
| P3A flags + backfill policy | Per-link declared catalog completeness |
| VDC HM connectivity projection | HM-only vehicle VSI/VSN parity |
| APDS | Read-only consumer; no VSN poll ownership |

---

## 14. Unresolved Owner Decisions (P1 gate)

1. **VSN authority shape:** Extend `vsi-canonical-signal-v1` vs new `vsn-*` contract version vs read-only projection layer only.
2. **Registry federation:** Merge Driving/Battery/HM keys into VSN or maintain linked ontologies with explicit bridges.
3. **Two-tab UX:** Exact content split — which of seven tabs land under VSI vs VSN vs retired.
4. **DIMO inventory authority:** FSD fleet sweep vs native-discovery inventory vs external DIMO schema export.
5. **HM compatibility import:** Legal/source of truth (Airtable API, static dump, manual review cadence).
6. **Ruptela SVL:** Import strategy and linkage to DIMO modality only (no automatic signal inference).
7. **Consumer requirements:** Approve `maxSignalAgeMs` and domain statuses for capability resolver runtime wiring.
8. **Production certification:** Target deploy SHA after HM merge before VSN P1 production claims.

---

## 15. Recommended P1 target architecture inputs (non-binding)

- Versioned **VSN normalization spec** referencing existing `canonical-signal-keys.ts` (no silent renames).
- **Import pipelines** for HM compatibility + optional Ruptela with provenance tables.
- **Unified Master table component** (signal-centric + vehicle-centric) under **VSN tab**; slim **VSI tab** for profile health.
- **Gap closure order:** P3A resolver ON → HM→canonical mapping table → materialize high-value poll-only DIMO fields → consumer resolver wiring.
- **Inventory job** reconciling FSD + native discovery + CH column usage into one **read-only** report (no new infra).

---

## 16. Audit completeness verdict

| Area | Completeness |
|------|--------------|
| Architecture reconstruction | **High** (code + authority docs) |
| VSI/FSD/Ledger overlap | **High** |
| DIMO inventory | **Medium** — bounded counts; fleet union incomplete |
| HM inventory | **Medium-low** — seed + P4-A pins; official matrix not imported |
| Ruptela | **Low** — feasibility only |
| Production | **Medium** — aggregates; skew vs `main`; HM inactive |
| Consumer matrix | **Medium** — core paths verified; exhaustive static pass deferred |
| UI/UX | **High** for current state; target VSN UI N/A |

**STOP:** `AWAIT_OWNER_P0_REVIEW` — no P1 implementation without explicit Owner admission.

---

## 17. Prioritized findings register (top 15)

| ID | Sev | Confidence | Summary |
|----|-----|------------|---------|
| VSN-F-005 | HIGH | CONFIRMED | Production release lags `main` (HM-P4, VSI fixes) |
| VSN-F-001 | HIGH | CONFIRMED | Multiple parallel signal registries |
| VSN-F-002 | HIGH | CONFIRMED | Declared catalog ambiguity multi-link |
| VSN-F-009 | HIGH | CONFIRMED | Consumer requirements pending approval |
| VSN-F-010 | MED | CONFIRMED | Capability resolver unwired |
| VSN-F-006 | MED | CONFIRMED | HM compatibility not official import |
| VSN-F-003 | MED | CONFIRMED | Master UI tab sprawl vs VSN target |
| VSN-F-004 | MED | CONFIRMED | FSD vs Ledger overlap |
| VSN-F-007 | MED | CONFIRMED | brake_pedal_position gap |
| VSN-F-011 | HIGH | INFERRED | No fleet-wide DIMO signal union artifact |
| VSN-F-012 | MED | CONFIRMED | FSD production mostly non-OBSERVED states |
| VSN-F-013 | MED | CONFIRMED | HM active links 0 on Production |
| VSN-F-014 | LOW | CONFIRMED | Ruptela export path unknown |
| VSN-F-008 | LOW | CONFIRMED | Timestamp presentation dual UTC/local |
| VSN-F-015 | MED | CONFIRMED | Post-HM baseline reconciliation pending |

---

*End of P0 audit artifact.*
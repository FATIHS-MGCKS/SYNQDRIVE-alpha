# VSN P1 — final Owner decision seal

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P1_FINAL_OWNER_DECISION_SEAL` |
| **PR** | [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804) |
| **Implementation** | **NOT AUTHORIZED** |
| **Catalog freeze** | **NOT REQUESTED** |
| **Merge** | **NOT REQUESTED** |
| **STOP** | `AWAIT_INDEPENDENT_P1_REVIEW` |

## All ten Owner decisions — **CONFIRMED**

| ID | Status | Owner choice | Binding interpretation (P1 architecture) |
|----|--------|--------------|------------------------------------------|
| **VSN-OD-01** | **SEALED** | **C+** | Keep **existing Master Admin VSI navigation anchor** (`Master Intelligence` route/shell); add sibling tab — **exactly two tabs: VSN + VSI** (no third top-level intelligence tab; no 7-tab legacy shell). |
| **VSN-OD-02** | **SEALED** | **B** | API adds `licensePlate` alias; deprecates `license`; compatibility window for clients. |
| **VSN-OD-03** | **SEALED** | **A+** (amended at seal) | **On-demand Owner-approved batch revisions** for ontology keys — **no mandatory quarterly schedule**. Single-key urgent path remains Owner approval before enum/DB change. |
| **VSN-OD-04** | **SEALED** | **A+** (amended at seal) | Profile root **`mapping_revision`** plus **per-signal mapping revision references** on every signal where root revision alone cannot reconstruct the effective mapping set (disputed overlays, partial supersession, multi-mapping canonical keys). |
| **VSN-OD-05** | **SEALED** | **A** | Global provider mappings only (initial slice). |
| **VSN-OD-06** | **SEALED** | **A** | Owner-facing labels default; technical ids in drawer. |
| **VSN-OD-07** | **SEALED** | **APPROVED_OPTION_D** | Corpus **`HM_REFERENCE_IMPORT_VSN_v1`**; **`PRODUCTION_SDK_DEPENDENCY: DENIED`**. |
| **VSN-OD-08** | **SEALED** | **C+** | Owner-declared fleet subset for first freeze scope; DIMO batch sweep admitted only as separate scoped operation. |
| **VSN-OD-09** | **SEALED** | **C_then_B** | **C** mapping registry + inventories first; **B** read-only VSN catalog UI + VSI two-tab shell second. |
| **VSN-OD-10** | **SEALED** | **C** | P0 docs baseline accepted; runtime OBSERVED / production certification attestation remains separate. |

## Mandatory architecture corrections (Owner seal)

| # | Requirement | Architecture binding |
|---|-------------|---------------------|
| 1 | Master Admin VSI navigation anchor | **No new top-level nav item** — extend existing `Master Intelligence` entry (`frontend/src/master/intelligence/VsiMasterIntelligenceView.tsx` lineage). |
| 2 | Exactly two tabs | **VSN** + **VSI** only under that shell. |
| 3 | VSN primary table | **One row per canonical signal** (`canonical_key` / ontology revision), not one row per provider mapping. |
| 4 | Provider mappings | **Nested in signal detail** (drawer/panel): native path, unit, transform, provenance, schema pin per provider. |
| 5 | Vehicle/model drill-through | **Signal-filtered** org vehicle / model list for **all providers** (DIMO + HM + future), scoped by active telemetry link. |
| 6 | HM intervals | **Model + package + signal** granularity; include **event-triggered** delivery conditions (e.g. ignition-off, end-of-journey) distinct from periodic `declared_interval_ms`. |
| 7 | Canonical aliases | **Forbidden:** separate canonical keys per provider for **semantically identical** quantities — one canonical key, many provider mapping rows. |
| 8 | VSN UI initial mode | **Read-only catalog** (no inline edit) until implementation admission + RBAC design. |
| 9 | Consumer migration | **Migrate existing direct consumers** (M2+ applies to legacy paths), not **new code paths only**. |
| 10 | Certification graph | **Acyclic** gate model — see [`VSN_P1_DEPENDENCY_GATES.md`](VSN_P1_DEPENDENCY_GATES.md) § Certification dependency resolution. |
| 11 | OD-03 process | On-demand approved batches only. |
| 12 | OD-04 profile refs | Per-signal revision refs when root insufficient. |

## HM_REFERENCE_POLICY (sealed)

| Rule | Value |
|------|--------|
| Corpus | **`HM_REFERENCE_IMPORT_VSN_v1`** — versioned import of **official public** artifacts only |
| Validation | Extraction accuracy + **source provenance** on every derived row (`source_ref`, pin SHA/commit) |
| Gaps | Preserve **G-HM-01 … G-HM-06** — do not close by fabrication |
| Unknown | Compatibility / coverage **UNKNOWN** remains **UNKNOWN** in registry and UI |
| HM outreach | **Denied** |
| Airtable manual export | **Denied** |
| Additional cost / paid API | **Denied** |
| Production SDK dependency | **Denied** |
| Empirical HM interval profiling | **Denied** — documented intervals only |

Manifest: [`hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml`](hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml).  
Coverage: [`VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md`](VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md).

## Final P1 architecture candidate

**Canonical document:** [`../../plans/VSN_P1_TARGET_ARCHITECTURE.md`](../../plans/VSN_P1_TARGET_ARCHITECTURE.md) (updated at seal).  
**Evidence index:** [`VSN_P1_TARGET_INDEX.md`](VSN_P1_TARGET_INDEX.md).

## Gate status at seal

| Gate | Status |
|------|--------|
| **G1** | **OWNER_DECISIONS_SEALED** — ready for independent architecture review |
| **G2** | **NOT_READY** (runtime certification) |
| **G3** | **NOT_READY** (no catalog freeze requested; import mechanism **approved**, execution not authorized) |
| **G4** | **NOT_READY** |
| **G5** | **DENIED** |
| **G6** | **NOT_STARTED** |

## Independent review pointer

**Remote HEAD for independent review:** see `REMOTE_HEAD_SHA` in [`VSN_P1_MACHINE_CLOSEOUT.yaml`](VSN_P1_MACHINE_CLOSEOUT.yaml) — verify with `git fetch origin cursor/vsn-p1-target-architecture-a21b && git rev-parse FETCH_HEAD`.
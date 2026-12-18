# VSN / VSI — P2 Master Implementation Plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Workstream** | VSN (Core) + Master VSI surfaces |
| **Mode** | Architecture-first master planning |
| **Predecessor** | PR [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804) merged @ `e852d4fa1ea0cccad870a0e7c4336ce3ae8f5c24` |
| **Accepted P1 architecture (logical)** | `ae785a33d247ee375e715b83b39420a65defbcae` |
| **IMPLEMENTATION_AUTHORIZED** | **NO** (plan only) |
| **Catalog freeze** | **NOT AUTHORIZED** (Owner milestone **G3** remains separate) |
| **P2 plan admission** | **NOT_AUTHORIZED** until Owner final review + signed unified charter |
| **STOP** | `AWAIT_OWNER_FINAL_P2_PLAN_REVIEW` |

## 0. Purpose

Define the **complete, dependency-aware** implementation path for sealed P1 architecture: normalized signal catalog (VSN) and operational intelligence (VSI) under existing Master Intelligence navigation, for later **Cursor Projects** autonomous execution **after** separate **Owner Plan Admission** and **G5** implementation authorization.

This plan **does not** reopen Owner Decisions VSN-OD-01 … 10 or admitted HM Owner rows.

### Binding authorities (read-first for every worker)

| Authority | Path |
|-----------|------|
| P0 baseline | [`../evidence/p0-reconciliation/P0_FINAL_RECONCILIATION_REPORT.md`](../evidence/p0-reconciliation/P0_FINAL_RECONCILIATION_REPORT.md) |
| P1 target | [`VSN_P1_TARGET_ARCHITECTURE.md`](VSN_P1_TARGET_ARCHITECTURE.md) |
| Owner seal + acceptance | [`../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](../evidence/p1-target/VSN_P1_FINAL_OWNER_DECISION_SEAL.md), [`../evidence/p1-target/VSN_P1_FINAL_ARCHITECTURE_ACCEPTANCE.md`](../evidence/p1-target/VSN_P1_FINAL_ARCHITECTURE_ACCEPTANCE.md) |
| G5 conditions | [`../evidence/p1-target/VSN_P1_G5_ADMISSION_CONDITIONS.md`](../evidence/p1-target/VSN_P1_G5_ADMISSION_CONDITIONS.md) |
| Independent review | [`../evidence/p1-target/VSN_P1_INDEPENDENT_FINAL_REVIEW.md`](../evidence/p1-target/VSN_P1_INDEPENDENT_FINAL_REVIEW.md) |
| HM binding | [`../evidence/p0-reconciliation/P0_HM_ARCHITECTURE_ALIGNMENT.md`](../evidence/p0-reconciliation/P0_HM_ARCHITECTURE_ALIGNMENT.md), [`../../high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md`](../../high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md) |
| Coordinator | [`../../CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) (V1.1 + **V1.2 active** §24–§29 on `main`) |
| FEUX | [`../../frontend-ui-ux/products/master-admin/`](../../frontend-ui-ux/products/master-admin/), [`../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md`](../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md) |

Evidence index: [`../evidence/p2-master/VSN_P2_INDEX.md`](../evidence/p2-master/VSN_P2_INDEX.md).

## 1. Implementation packages → phases

Eight required packages map to **nine execution phases** (PH0 admission + PH1–PH8). **OD-09:** registry/UI sequencing is **PH3 → PH6** (data before read-only VSN shell).

| Phase | Package(s) | Summary |
|-------|------------|---------|
| **PH0** | (governance) | Plan admission, G5 slice definition, HM dependency attestation |
| **PH1** | **1** | HM + production baseline reconciliation (VSN **read-only**; no HM scope edits) |
| **PH2** | **2** | Provider reference inventory (DIMO, FSD/VLS/CH evidence, HM offline import, Ruptela supplemental) |
| **PH3** | **3** | Canonical ontology + versioned mapping registry (backend + read APIs) |
| **PH4** | **4** | VSI intelligence axes, evidence/ledger semantics, materialization inputs |
| **PH5** | **5** | Consumer registry + module-by-module migration |
| **PH6** | **6** | Master Admin two-tab UI (read-only VSN first) |
| **PH7** | **7** | Security, import validation, PG/CH/UI/integration tests |
| **PH8** | **8** | Final certification, exact-HEAD CI, Owner-gated deploy, post-deploy attestation |

Detail matrices: [`../evidence/p2-master/VSN_P2_EXECUTION_MATRIX.md`](../evidence/p2-master/VSN_P2_EXECUTION_MATRIX.md).

## 2. Acyclic dependency DAG (summary)

```mermaid
flowchart TB
  PH0[PH0 Plan admission + G5 slice]
  PH1[PH1 HM / prod baseline recon]
  PH2[PH2 Reference inventory]
  PH3[PH3 Ontology + registry]
  PH4[PH4 VSI intelligence]
  PH5[PH5 Consumer migration]
  PH6[PH6 Master UI]
  PH7[PH7 Security + tests]
  PH8[PH8 Cert + handoff]

  PH0 --> PH1
  PH1 --> PH2
  PH2 --> PH3
  PH3 --> PH4
  PH3 --> PH5
  PH4 --> PH5
  PH3 --> PH6
  PH46[PH4.6 evidence contract]
  PH66[PH6.6 VSI tab]
  PH4 --> PH46
  PH46 -.-> PH66
  PH5 --> PH7
  PH6 --> PH7
  PH7 --> PH8

  HM_WS[HM workstream milestones] -.-> PH1
  HM_WS -.-> PH4
  VO_EXCL[VO link exclusivity] -.-> PH1
  VO_EXCL -.-> PH4
```

Full DAG + parallel lanes: [`../evidence/p2-master/VSN_P2_DEPENDENCY_DAG.md`](../evidence/p2-master/VSN_P2_DEPENDENCY_DAG.md).

**Gates (unchanged — no new gate IDs):** G2, G2a, G3, G3a, G3b, G5, G6 per [`../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md`](../evidence/p1-target/VSN_P1_DEPENDENCY_GATES.md).

## 3. Cross-workstream write scopes (Coordinator)

| Domain | VSN P2 may write | VSN P2 must not write |
|--------|------------------|------------------------|
| **VSN / VSI** | Ontology, mapping registry, consumer registry, VSN read APIs, Master VSN/VSI UI, VSI materialization mapping hooks | — |
| **VO** | — | Link activation policy, exclusivity enforcement (**coordinate** VO-HM slice) |
| **HM modules** | — | Parsers, MQTT, clearance, HM Master Admin (**read ports/DTOs only**) |
| **DIMO ingest** | — | Snapshot processors, VLS writers (inventory **metadata only**) |
| **Domains (Battery, Fleet, …)** | Migration PRs **per admitted module slice** | New parallel normalization stacks |

HM dependency register: [`../evidence/p2-master/VSN_P2_EXTERNAL_DEPENDENCIES.md`](../evidence/p2-master/VSN_P2_EXTERNAL_DEPENDENCIES.md).

## 4. Owner-controlled milestones (minimum routine involvement)

Reconciled autonomy: [`../evidence/p2-master/VSN_P2_AUTONOMY_RECONCILIATION.md`](../evidence/p2-master/VSN_P2_AUTONOMY_RECONCILIATION.md).

| Milestone | Gate | Owner? | Frequency |
|-----------|------|--------|-----------|
| **Independent P2 plan review** | (review policy) | Reviewer | Once before charter |
| **Unified Plan Admission** | **G4 + G5** | **Yes** | **Once** for PH1–PH8 + merge charter |
| **Implementation start (runtime)** | PH1 exit + PH2 before PH3 | Coordinator | After HM closeout + prod recon |
| **Final signal catalog scope / freeze** | G3 + **OD-08** | **Yes** | Separate from G5 |
| **Ontology key batches** | **OD-03** | **Yes** | On-demand only |
| **FEUX two-tab sign-off** | G1b | **Yes** | PH6 **phase merge** (not PH6.1 entry) |
| **Production deploy** | DSRG | **Yes** | Per release |
| **Post-deploy certification** | G6 | **Yes** | Per deploy |

Subphases run under Coordinator §10 with **single G5** — **no** repeated Owner G5 per phase/subphase. Autonomous **merge** per [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) §9 when phase merge gates pass; governance bound to **`origin/main` at execution time**.

## 5. Non-negotiable constraints (carried from P1)

- **Zero** new infrastructure (PG, CH, Redis, existing workers only).
- **HM_REFERENCE_IMPORT_VSN_v1** offline public artifacts; **no** production SDK; **no** HM outreach; **no** Airtable; **no** empirical HM interval profiling.
- **UNKNOWN** stays **UNKNOWN**; gaps G-HM-01 … 06 preserved.
- **One** canonical key per semantic quantity; **no** provider-specific canonical aliases.
- **≤1** active telemetry provider per vehicle at materialization (**VO/HM** enforcement — **VSN-P1R-01**).
- **No** MOI runtime reactivation (ledger fragments only).
- **Autonomous merge** to `main` only after unified Owner admission + admitted phase merge gates + Coordinator §9 (exact-HEAD CI, completed independent review per PR). **Production deploy** remains **Owner-only** (DSRG); merge **never** implies deploy.

## 6. Rollback and migration (program-level)

- **Mappings / ontology:** append-only revisions; rollback = pointer to prior revision (no row delete).
- **Consumers:** feature flags per module; **M0–M4** strangler ([`../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md`](../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md)); revert flag before schema rollback.
- **UI:** route redirects preserved until cutover complete; feature flag for two-tab shell.
- **HM import:** versioned manifest pin; re-import = new manifest version + diff report.

## 7. Autonomous execution (preview)

After **unified Owner Plan Admission** (G4 + G5 once):

1. PH1 attests **HM workstream closeout** + production reconciliation before **any** PH3 product code; **full PH2 exit** before PH3 (**no DIMO-only bypass**).
2. Coordinator merges phase PRs when §9 + phase merge table satisfied; **no** autonomous deploy.
3. Independent technical/security reviews at PH2 tooling, PH3, PH5 M4, PH6, and PH8.3 — **not** PH8-only.
4. **G3** catalog scope remains a **separate** Owner milestone.

Charter: [`../evidence/p2-master/VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md`](../evidence/p2-master/VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md). Proposal: [`../evidence/p2-master/VSN_P2_AUTONOMOUS_EXECUTION_PROPOSAL.md`](../evidence/p2-master/VSN_P2_AUTONOMOUS_EXECUTION_PROPOSAL.md). **48 subphases:** [`../evidence/p2-master/VSN_P2_SUBPHASE_COVERAGE_MATRIX.md`](../evidence/p2-master/VSN_P2_SUBPHASE_COVERAGE_MATRIX.md).

## 8. Coverage matrices

| Matrix | Path |
|--------|------|
| Findings → phases | [`../evidence/p2-master/VSN_P2_FINDINGS_COVERAGE.md`](../evidence/p2-master/VSN_P2_FINDINGS_COVERAGE.md) |
| Owner Decisions → phases | [`../evidence/p2-master/VSN_P2_OWNER_DECISION_COMPLIANCE.md`](../evidence/p2-master/VSN_P2_OWNER_DECISION_COMPLIANCE.md) |
| Acceptance / certification | [`../evidence/p2-master/VSN_P2_ACCEPTANCE_CERTIFICATION_CONTRACTS.md`](../evidence/p2-master/VSN_P2_ACCEPTANCE_CERTIFICATION_CONTRACTS.md) |

## 9. STOP

`AWAIT_OWNER_FINAL_P2_PLAN_REVIEW` — Findings closure: [`../evidence/p2-master/VSN_P2_FINDINGS_CLOSURE_MATRIX.md`](../evidence/p2-master/VSN_P2_FINDINGS_CLOSURE_MATRIX.md). Delta review: [`../evidence/p2-master/VSN_P2_DELTA_INDEPENDENT_REVIEW.md`](../evidence/p2-master/VSN_P2_DELTA_INDEPENDENT_REVIEW.md). No implementation, catalog freeze, autonomous merge, or deploy until Owner signs unified charter.
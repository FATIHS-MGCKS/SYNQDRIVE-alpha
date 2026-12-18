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
| **P2 plan admission** | **NOT AUTHORIZED** until Owner reviews this document |
| **STOP** | `AWAIT_OWNER_P2_MASTER_PLAN_REVIEW` |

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
  PH4 --> PH6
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

| Milestone | Gate | Owner? | Frequency |
|-----------|------|--------|-----------|
| **P2 master plan admission** | G4 | **Yes** | Once |
| **Implementation start** | G5 | **Yes** | Once per program (or per admitted slice if scoped) |
| **Final signal catalog scope / freeze** | G3 + **OD-08** subset | **Yes** | Once before production catalog claims |
| **Ontology key batches** | **OD-03** | **Yes** | **On-demand** batches only (not per subphase) |
| **FEUX two-tab sign-off** | G1b | **Yes** | Once before non-read-only VSN or public copy freeze |
| **Production deploy** | DSRG | **Yes** | Per release |
| **Post-deploy certification** | G6 | **Yes** | Per deploy attestation |

Subphases run **autonomously** within admitted write scopes when G5 is armed and HM external dependencies are satisfied — **no per-subphase Owner approval** unless scope expands.

## 5. Non-negotiable constraints (carried from P1)

- **Zero** new infrastructure (PG, CH, Redis, existing workers only).
- **HM_REFERENCE_IMPORT_VSN_v1** offline public artifacts; **no** production SDK; **no** HM outreach; **no** Airtable; **no** empirical HM interval profiling.
- **UNKNOWN** stays **UNKNOWN**; gaps G-HM-01 … 06 preserved.
- **One** canonical key per semantic quantity; **no** provider-specific canonical aliases.
- **≤1** active telemetry provider per vehicle at materialization (**VO/HM** enforcement — **VSN-P1R-01**).
- **No** MOI runtime reactivation (ledger fragments only).
- **No** autonomous merge/deploy (Coordinator §9 + DSRG).

## 6. Rollback and migration (program-level)

- **Mappings / ontology:** append-only revisions; rollback = pointer to prior revision (no row delete).
- **Consumers:** feature flags per module; **M0–M4** strangler ([`../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md`](../evidence/p1-target/VSN_P1_MIGRATION_AND_COMPATIBILITY.md)); revert flag before schema rollback.
- **UI:** route redirects preserved until cutover complete; feature flag for two-tab shell.
- **HM import:** versioned manifest pin; re-import = new manifest version + diff report.

## 7. Autonomous execution (preview)

After **Owner P2 Plan Admission** + **G5**:

1. Coordinator admits **phase-scoped** Workers with explicit `write_scope` paths (optional V1.2 `concurrency_group` for non-overlapping PH3 vs PH2 artifacts).
2. **PH3** and **PH4** partial parallel only after PH2 exit; **PH6** blocked until PH3 read APIs + **G1b** FEUX readiness.
3. Independent review at **PH8** and at any **G3** freeze boundary.

Proposal: [`../evidence/p2-master/VSN_P2_AUTONOMOUS_EXECUTION_PROPOSAL.md`](../evidence/p2-master/VSN_P2_AUTONOMOUS_EXECUTION_PROPOSAL.md).

## 8. Coverage matrices

| Matrix | Path |
|--------|------|
| Findings → phases | [`../evidence/p2-master/VSN_P2_FINDINGS_COVERAGE.md`](../evidence/p2-master/VSN_P2_FINDINGS_COVERAGE.md) |
| Owner Decisions → phases | [`../evidence/p2-master/VSN_P2_OWNER_DECISION_COMPLIANCE.md`](../evidence/p2-master/VSN_P2_OWNER_DECISION_COMPLIANCE.md) |
| Acceptance / certification | [`../evidence/p2-master/VSN_P2_ACCEPTANCE_CERTIFICATION_CONTRACTS.md`](../evidence/p2-master/VSN_P2_ACCEPTANCE_CERTIFICATION_CONTRACTS.md) |

## 9. STOP

`AWAIT_OWNER_P2_MASTER_PLAN_REVIEW` — Owner reviews this plan and evidence pack; **does not** authorize implementation, catalog freeze, or deploy.
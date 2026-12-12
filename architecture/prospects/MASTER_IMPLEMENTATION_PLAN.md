# PRS — Master Implementation Plan (P2)

**Status:** Planning authority — product implementation **NOT** authorized until **Owner Plan Admission**.  
**Workstream:** Prospects & Acquisition Center (`PRS`).  
**Canonical path:** `architecture/prospects/`  
**Owner decisions:** **20/20 APPROVED** — [`decisions/DECISION_REGISTER.md`](decisions/DECISION_REGISTER.md)  
**Owner parameters (strategic):** **4/4 APPROVED** — [`OPEN_PARAMETERS_REGISTER.md`](OPEN_PARAMETERS_REGISTER.md)  
**Coordinator:** [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) **V1 + V1.1 ACTIVE** (§17–§23; mergeability + liveness)  
**MOI:** Docs + Lite Hybrid **approved** on `main`; **automated merge orchestration runtime NOT IMPLEMENTED** — apply Coordinator §18–§21 only.

## 0. Executive contract

Deliver Master Admin **Acquisition Center**: canonical research + CRM domain, 46-column CSV exchange, real API-backed UI, existing-prospect Mistral research only, EUR **30.00/mo** platform PRS AI budget with fail-closed admission, manual compliance (no automated compliance engine), guided Organizations conversion, bounded lead scoring (**0–100**), geographic view, activities/tasks, and P8 evidence closure for all P0/P1 obligations.

**Predecessors (verified merged):**

| Phase | PR | Merge on `main` |
|-------|-----|-----------------|
| P0 | [#2606](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2606) | `f7eaa7d636dd9b3316d5eff29206a9b704d50f28` |
| P1 | [#2618](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2618) | `b8cf17d8ac0ce6a77f48f93006b3359bfc970e89` |

**P1 exact-head CI reconciliation:** [`evidence/P2_PREDECESSOR_CI_RECONCILIATION.md`](evidence/P2_PREDECESSOR_CI_RECONCILIATION.md) — incomplete matrix on pre-merge HEAD `3d2f204e9`; **does not** waive future exact-head CI.

## 1. Purpose and boundaries

| In scope (post-admission) | Out of scope |
|---------------------------|--------------|
| P3–P8 implementation per unit register | Autonomous lead discovery (CAPABILITY-C) |
| P9 **readiness documentation** only in this plan | Production deploy / cutover execution |
| Coordinator autonomous merge **when admitted** | Additional AI providers / modular gateway |
| Disposable PG + Playwright + i18n certification | External search-service contract |
| Synthetic/fixture data until legal gates | Automated outreach / compliance engine |

**Lifecycle:** `PLANNED` (this P2) → `ADMITTED` (Owner) → `IMPLEMENTED` / `TESTED` / `CERTIFIED` per phase — never equate merge with production.

## 2. Plan artifact index

| Document | Role |
|----------|------|
| **This file** | Hub + phase narrative |
| [`IMPLEMENTATION_PHASE_MATRIX.md`](IMPLEMENTATION_PHASE_MATRIX.md) | Phase entry/exit |
| [`IMPLEMENTATION_DEPENDENCY_GRAPH.md`](IMPLEMENTATION_DEPENDENCY_GRAPH.md) | DAG + critical path |
| [`IMPLEMENTATION_UNIT_REGISTER.md`](IMPLEMENTATION_UNIT_REGISTER.md) | Unit IDs, PR boundaries |
| [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md) | OD/OP/findings/DV → units |
| [`WRITE_SCOPE_AND_COORDINATION_MATRIX.md`](WRITE_SCOPE_AND_COORDINATION_MATRIX.md) | Path ownership + concurrency |
| [`CERTIFICATION_MATRIX.md`](CERTIFICATION_MATRIX.md) | P8 scenarios + suites |
| [`MIGRATION_AND_RECOVERY_PLAN.md`](MIGRATION_AND_RECOVERY_PLAN.md) | Schema/backfill semantics |
| [`PROPOSED_AUTONOMOUS_MERGE_MATRIX.md`](PROPOSED_AUTONOMOUS_MERGE_MATRIX.md) | Phase merge proposals |
| [`AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md`](AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md) | Post-admission Coordinator duties |
| [`P2_NORMATIVE_PLAN_MANIFEST.md`](P2_NORMATIVE_PLAN_MANIFEST.md) | Bundle files for immutable SHA |
| [`plans/PRS_PLAN_ADMISSION_RECORD.md`](plans/PRS_PLAN_ADMISSION_RECORD.md) | Owner admission (PROPOSED) |
| [`evidence/P2_PLAN_CERTIFICATION.md`](evidence/P2_PLAN_CERTIFICATION.md) | P2 PR seal |

Normative **P1 contracts** remain binding during implementation: `TARGET_ARCHITECTURE.md`, `API_CONTRACT.md`, `CSV_RESEARCH_CONTRACT_V1.md`, `MISTRAL_INTEGRATION_CONTRACT.md`, `SECURITY_COMPLIANCE_CONTRACT.md`, etc.

## 3. Repository baseline (discovery summary)

| Layer | Today | Plan posture |
|-------|-------|----------------|
| `ProspectsModule` + `prospects` table | Real CRUD/import/convert | **EXTEND** schema; **REPLACE** convert with Organizations saga |
| `ProspectsView.tsx` | Mock/demo | **EXTEND** wire `api.prospects`; **REMOVE** fake CSV/AI |
| Mistral | No prospect jobs | **EXTEND** via `LlmGatewayService` only |
| Queues | No `prospects.*` | **EXTEND** BullMQ ingestion/research/geocode |
| IAM | `MASTER_ADMIN` + MFA | **COORDINATION_REQUIRED** fine-grained slugs |
| Dashboard KPI | `prospect.count()` | **REUSE** |

Full path table: P2 code discovery artifact `bc-716a6be7` (coordinator evidence).

## 4. Phase narratives (PRS-P3 … PRS-P9)

### PRS-P3 — Canonical backend foundation

Implement canonical persistence (research vs CRM columns, company identity, contacts, locations, snapshots, provenance), migrations from legacy flat `prospects` row, guarded DTOs, permission hooks, audit, MFA/step-up alignment, disposable PostgreSQL integration tests, and API foundations per [`CANONICAL_DATA_MODEL.md`](CANONICAL_DATA_MODEL.md) + [`API_CONTRACT.md`](API_CONTRACT.md).

**Non-goals:** CSV import UI, Mistral jobs, conversion saga completion.

### PRS-P4 — CSV research exchange & entity resolution

Implement 46-column **v1.1** template download, upload parse/validate/preview (no canonical mutation until confirm), deterministic identity resolution, duplicate review, import/export history, formula-injection-safe round-trip, idempotency keys — per [`CSV_RESEARCH_CONTRACT_V1.md`](CSV_RESEARCH_CONTRACT_V1.md), [`ENTITY_RESOLUTION_CONTRACT.md`](ENTITY_RESOLUTION_CONTRACT.md), [`IMPORT_SYNCHRONIZATION_CONTRACT.md`](IMPORT_SYNCHRONIZATION_CONTRACT.md).

### PRS-P5 — Master Admin UI/UX & geographic view

Replace simulated UI; list/search/filter/pagination; overview KPIs from real data; Quick View + routable detail; import preview/history; nine-locale i18n; geographic layer using existing map/geocode patterns — [`MASTER_ADMIN_UI_UX_CONTRACT.md`](MASTER_ADMIN_UI_UX_CONTRACT.md), [`GEOGRAPHIC_VIEW_CONTRACT.md`](GEOGRAPHIC_VIEW_CONTRACT.md).

### PRS-P6 — Mistral research, scoring, acquisition operations

**A.** Existing-prospect research only (batch max **25**, budget EUR **30/mo**, 80% warn / 100% hard stop). **B.** Deterministic lead score v1.1. **C.** Acquisition lifecycle FSM. **D.** Activities/tasks persistence. **E.** Assisted intelligence (drafts, no auto-send).

Bounded **PRS-OP-002** runtime verification sub-gate before certifying intensive web research. **CAPABILITY-C OUT_OF_SCOPE.**

### PRS-P7 — Guided conversion & manual compliance

Organizations-guided conversion (no direct Prisma org bypass); product catalog + billing confirmation handoffs; manual compliance UX per amended OD-010/OP-012; retention **mechanisms** (legal periods still PRS-OP-009 pending).

**Dependency:** PRS-AF-004 Organizations duplicate API — coordinated producer PR or admitted extension workstream.

### PRS-P8 — Full evidence-based certification

Close P0 negatives, deferred verifications (engineering portions), P1 AF items, security/AI budget tests, cross-module regression — [`CERTIFICATION_MATRIX.md`](CERTIFICATION_MATRIX.md). DV-004/005/006 remain **environment/legal** gated.

### PRS-P9 — Controlled production release (readiness only)

Document production baseline, migration cutover options, monitoring, rollback limits — **no** production access in P2–P8 execution without separate Owner admission (`PRS-OP-016`).

## 5. Owner decision → phase map (summary)

| OD | Primary phases |
|----|----------------|
| 001–003 | P3–P5 data + CSV architecture |
| 004 (amended) | P6 research (existing only) |
| 005–007 | P5–P7 pipeline + conversion |
| 008–009 | Platform-wide + certification |
| 010 (amended) | P7 manual compliance |
| 011 | P7 retention mechanisms |
| 012–020 | Coordinator + lifecycle + evidence (P3–P8) |

Detail: [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md).

## 6. Technical parameters (P2 proposals)

See [`OPEN_PARAMETERS_REGISTER.md`](OPEN_PARAMETERS_REGISTER.md) — OP-001,005–008,013–015 finalized as **proposed defaults** (not Owner approvals).

## 7. Coordinator execution (post-admission)

See [`AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md`](AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md). Apply V1.1: verify remote HEAD, mergeability, exact-head CI, independent review renewal, semantic `main` integration — **no** assumption MOI runtime automation exists.

## 8. Next steps

1. Owner merge P2 documentation PR (after green exact-head CI + independent plan review).
2. Owner **plan admission** — pin immutable SHA via [`plans/PRS_PLAN_ADMISSION_RECORD.md`](plans/PRS_PLAN_ADMISSION_RECORD.md).
3. Coordinator begins **PRS-P3** first admitted unit with bounded write scope.

**Registry:** Prospects remains **`AUDIT_IN_PROGRESS`** until promotion gates satisfied at P8 — not AUTHORITY_ACTIVE in P2.
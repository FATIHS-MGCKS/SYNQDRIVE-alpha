# WBI — Master Implementation Plan (P2)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_FINAL_OWNER_DECISION_CONSOLIDATION_AND_MASTER_PLAN_CERTIFICATION` (successor to master-plan-only certification) |
| **Workstream** | WhatsApp Business Infrastructure (`WBI`) |
| **Status** | **Planning authority** — implementation **NOT** authorized; Master Plan **NOT** admitted |
| **Canonical path** | `architecture/whatsapp/` (no parallel WhatsApp authority) |
| **Owner decisions** | **14/14 APPROVED** — [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md) + [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) |
| **Target baseline** | [`p1/TARGET_ARCHITECTURE.md`](p1/TARGET_ARCHITECTURE.md) + `p1/*_CONTRACT.md` |
| **Predecessor P1** | [#2642](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2642) @ `341b053c8ec77ab6d17670ae48417f37f9b80ea1` |
| **Coordinator** | [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) **V1 + V1.1 ACTIVE** |
| **Additional cost** | **EUR 0** (existing Postgres/Redis/BullMQ only) |

## 1. Purpose and scope

This plan defines **WBI-P3 … WBI-P13** implementation phases, dependency DAG, per-phase acceptance, cross-workstream admission, verification matrix, migration sequencing, Meta external readiness, proposed autonomous execution preconditions, and a **separate RELEASE** operation for controlled production admission.

**P2 delivers documentation only.** No runtime code, schema migration execution, Meta account mutation, deploy, or autonomous merge.

**In scope (after future Owner Plan Admission):** complete approved WhatsApp target — multi-WABA/multi-number tenancy, direct Meta Cloud API, central webhook gateway, durable async messaging, Embedded Signup, CC canonical inbox projection, entitlement enforcement, templates/media/flows, deterministic automation (default OFF), WhatsApp Calling provider ingress with VAI handoff, billing meters consumption, AI decoupling without Mistral in WBI.

**Explicit non-goals:** Mistral/LLM orchestration in WBI; duplicate billing/IAM/voice/inbox authorities; mandatory BSP; production claims without evidence; paid infrastructure without Owner approval.

## 2. Plan artifact index (`architecture/whatsapp/p2/`)

| Document | Role |
|----------|------|
| [`p2/IMPLEMENTATION_PHASE_REGISTER.md`](p2/IMPLEMENTATION_PHASE_REGISTER.md) | Phase objectives, scope, write paths, exit gates |
| [`p2/PHASE_DEPENDENCY_DAG.md`](p2/PHASE_DEPENDENCY_DAG.md) | DAG, critical path, parallelism |
| [`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md) | Acceptance per phase |
| [`p2/AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md`](p2/AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md) | Allowed/forbidden paths |
| [`p2/REQUIREMENTS_TRACEABILITY_MATRIX.md`](p2/REQUIREMENTS_TRACEABILITY_MATRIX.md) | Full requirements register |
| [`p2/FINDINGS_CLOSURE_PLAN.md`](p2/FINDINGS_CLOSURE_PLAN.md) | P0 findings → phases |
| [`p2/CAPABILITY_COVERAGE_PLAN.md`](p2/CAPABILITY_COVERAGE_PLAN.md) | CAP-01–50 → phases |
| [`p2/AI_COUPLING_MIGRATION_PLAN.md`](p2/AI_COUPLING_MIGRATION_PLAN.md) | 16 couplings → phases |
| [`p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md`](p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md) | Refreshed CC/EMI/VAI/Billing/IAM/MOI |
| [`p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md`](p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md) | Versioned handoffs |
| [`p2/BILLING_DEPENDENCY_RECONCILIATION.md`](p2/BILLING_DEPENDENCY_RECONCILIATION.md) | BILL-02–04 resolution path |
| [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) | **Binding** 5 commercial + 2 technical Owner approvals |
| [`p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md`](p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md) | Historical candidates (**superseded**) |
| [`p2/OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md`](p2/OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md) | Unresolved numeric / legal parameters |
| [`p2/AUTHORITY_GATE_TAXONOMY.md`](p2/AUTHORITY_GATE_TAXONOMY.md) | Planning vs admission vs CC-01 projection gates |
| [`evidence/NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256`](evidence/NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256) | Certified normative bundle digest (excluded from self-hash) |
| [`p2/TECHNICAL_PARAMETER_REGISTER_P2.md`](p2/TECHNICAL_PARAMETER_REGISTER_P2.md) | WBI-PARAM-001–010 classification |
| [`p2/DATA_MIGRATION_AND_CUTOVER_PLAN.md`](p2/DATA_MIGRATION_AND_CUTOVER_PLAN.md) | Schema/migration sequencing |
| [`p2/VERIFICATION_AND_REGRESSION_MATRIX.md`](p2/VERIFICATION_AND_REGRESSION_MATRIX.md) | Test obligations |
| [`p2/SECURITY_AND_COMPLIANCE_GATE_REGISTER.md`](p2/SECURITY_AND_COMPLIANCE_GATE_REGISTER.md) | Security gates |
| [`p2/META_EXTERNAL_READINESS_REGISTER.md`](p2/META_EXTERNAL_READINESS_REGISTER.md) | Meta account gates |
| [`p2/CONTROLLED_RELEASE_PLAN.md`](p2/CONTROLLED_RELEASE_PLAN.md) | RELEASE operation |
| [`p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md) | **Proposed** future admission (inactive) |
| [`evidence/WBI_P2_COMPLETION_EVIDENCE.md`](evidence/WBI_P2_COMPLETION_EVIDENCE.md) | P2 PR certification |

## 3. Phase summary (WBI-P3 … WBI-P13)

**Canonical detail:** [`p2/IMPLEMENTATION_PHASE_REGISTER.md`](p2/IMPLEMENTATION_PHASE_REGISTER.md) · DAG [`p2/PHASE_DEPENDENCY_DAG.md`](p2/PHASE_DEPENDENCY_DAG.md)

| Phase | ID | Objective |
|-------|-----|-----------|
| **Multi-tenant persistence** | WBI-P3 | OD-WBI-001 identity schema, migration, duplicate detection |
| **Security + gateway + entitlement** | WBI-P4 | OD-WBI-006 gateway; OD-WBI-002 `addon.whatsapp` + RBAC |
| **Durable async messaging** | WBI-P5 | OD-WBI-007 outbox, BullMQ, DLQ, reconcile |
| **Meta lifecycle + Embedded Signup** | WBI-P6 | OD-WBI-003 direct Meta, coexistence, subscriptions |
| **CC + legacy + AI decouple** | WBI-P7 | OD-WBI-005 projection; start OD-WBI-004 decoupling |
| **Master / Org admin UX** | WBI-P8 | FEUX surfaces; 9 locales; ops consoles |
| **Templates / media / flows** | WBI-P9 | Template sync, media security, Flows |
| **Deterministic automation** | WBI-P10 | OD-WBI-004 default OFF; WF-01 gated |
| **WhatsApp Calling + VAI** | WBI-P11 | Provider ingress; **VAI-02** gated handoff |
| **Billing usage + metering** | WBI-P12 | BILL-02/03 consumption; commercial Owner params |
| **Terminal certification** | WBI-P13 | Full verification + authority evidence |
| **RELEASE** (operation) | WBI-RELEASE | Owner DSRG deploy + Meta cutover |

### 3.1 Sequencing invariants (fail-closed)

1. **WBI-P3 → WBI-P4** before production Meta webhook exposure (identity + security before exposed runtime).
2. **WBI-P4** before entitled production sends; **WBI-P5** before sync-only Graph in handlers (P0-005/015).
3. **WBI-P7** after **WBI-P5**; CC projection default **OFF** until **CC-01**.
4. **WBI-P11** may lag messaging; **RELEASE** calling requires **VAI-02** + Meta eligibility.
5. **BILL-02** enforcement in **WBI-P4**; canonical meter emission in **WBI-P12** (BILL-03).

## 4. Owner decision implementation map

| OD | Primary phases | P1 contract |
|----|----------------|-------------|
| OD-WBI-001 B+ | P3, P7, P8 | Data model, multi-tenant, CC filters |
| OD-WBI-002 A+ | P4, P12 | IAM/RBAC, billing usage |
| OD-WBI-003 A+B | P6, P9, P11 | Embedded Signup, Meta provider, calling ingress |
| OD-WBI-004 A+ | P7, P10 | AI decoupling, automation |
| OD-WBI-005 B→A | P7 | CC integration |
| OD-WBI-006 A+ | P4 | Webhook gateway |
| OD-WBI-007 A+B+ | P5 | Outbound reliability |

## 5. P1 readiness gates (planning vs implementation)

| Gate | Planning (P2) | Implementation admission |
|------|---------------|---------------------------|
| P1 merged + ledger | **SATISFIED** | Required |
| CC-01 VERIFIED | Document **PROPOSED** path | **BLOCKS** default projection |
| BILL-02 enforcement design | **SATISFIED** in plan | **BLOCKS** production send without |
| VAI-02 handoff | **PROPOSED** contract in plan | **BLOCKS** calling RELEASE only |
| P2 plan PR merge (#2649) | **OPEN** (docs bundle) | Does **not** admit plan or implementation |
| P2 Owner Plan Admission | **NOT AUTHORIZED** | **BLOCKS** all runtime phases |
| Owner commercial + PARAM (14/14) | **RECORDED** — [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) | Does **not** approve numeric prices |

**CC-01:** See [`p2/AUTHORITY_GATE_TAXONOMY.md`](p2/AUTHORITY_GATE_TAXONOMY.md) — blocks **default-on** projection only; flag-off WBI-P7 work may proceed after admission.

**P2 planning gate status:** **PASS** — documentation-only consolidation permitted.

## 6. Lifecycle vocabulary

| State | Meaning |
|-------|---------|
| **Planned** | This P2 plan artifact |
| **Admitted** | Owner Plan Admission record (future) |
| **Implemented** | Code merged per admitted phase |
| **Tested** | Exact-HEAD CI + phase suites |
| **Certified** | Independent review + evidence |
| **Production-verified** | Owner-authorized Meta/deploy record only |

Findings and capabilities do **not** close on **planned** alone.

## 7. Registry

WhatsApp Business remains **`AUDIT_IN_PROGRESS`**. P13/RELEASE produce promotion evidence only; `AUTHORITY_ACTIVE` requires `MODULE_AUTHORITY_STANDARD.md` gates including Production read-only audit.

## 8. Next steps

1. Owner **manual merge** of P2 plan PR (not autonomous).
2. Separate **`WBI-P2_OWNER_PLAN_ADMISSION`** operation (not authorized by P2 merge).
3. First implementation phase **`WBI-P3`** only after admission + MOI scope declaration.
# SYNQDRIVE — Physical Device Inventory V2 Master Implementation Plan

**Version:** 1.1 — candidate execution contract (P2 final seal reconciliations)  
**Date:** 2026-12-10  
**Repository:** `FATIHS-MGCKS/SYNQDRIVE-alpha`  
**Canonical path:** `architecture/physical-device-inventory/plans/PDI_MASTER_IMPLEMENTATION_PLAN.md`  
**Status:** `CANDIDATE_NOT_ADMITTED`  
**Owner decisions:** Nine approved (OD-001–005, VDC boundary, PDI-SEC-GAP-001–003) — see [`../decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md)  
**Implementation / autonomous merge / production:** `DENIED` until separate Owner Admission per [`PDI_PLAN_ADMISSION_RECORD.md`](PDI_PLAN_ADMISSION_RECORD.md)

## 0. Executive contract

Deliver Master Admin **Physical Device Inventory V2**: unified hub, permission-aware projections, DetailDrawer experience, server-side vehicle install search, risk-based MFA on sensitive intelligence reads, license plate default-deny serialization, preserved PDI/VDC/provider boundaries, full feature parity, nine-locale i18n, and certification — with **production writes remaining default-off** until explicit operational authorization (OD-PDI-004).

**Normative predecessors (merged on `main`):**

| Artifact | PR | Merge SHA on `main` |
|----------|-----|---------------------|
| PDI-P0 audit | #2604 | `ae68a7f51713c54e210d448df42cfca48fcb8c0a` |
| PDI-P1 target + security seal | #2605 | `b449559859ff4e40ace06e40e77354d90975e2b7` |

**Certified P1 PR HEAD:** `29069e4a88d3f0b50493b203477b1fb5baf40e7a` — CI **16 success, 2 skipped, 0 failure** (inapplicable path filters). Independent security review **PASS** @ [`../evidence/PDI_P1_INDEPENDENT_SECURITY_REVIEW.md`](../evidence/PDI_P1_INDEPENDENT_SECURITY_REVIEW.md).

**In scope:** PDI module backend read models, FE hub + drawer, tests, i18n keys, authority updates — **MVP without Prisma schema change**.

**Out of scope:** Production deploy/flag activation, AUTHORITY_ACTIVE promotion without production audit, duplicate vehicle/registry, PDI-specific IAM framework, provider credential mutation, VDC runtime state ownership, billing changes, unrelated workstreams.

### 0.1 Supporting plan artifacts (this workstream)

| # | Document |
|---|----------|
| 1 | This file |
| 2 | Immutable baselines — §1 below + P0/P1 evidence links |
| 3 | [`PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md`](PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md) |
| 4 | [`PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md`](PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md) — traceability rows only |
| 4a | [`PDI_IMPLEMENTATION_TASK_INVENTORY.md`](PDI_IMPLEMENTATION_TASK_INVENTORY.md) — **13 unique tasks** |
| 4b | [`PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md`](PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md) |
| 4c | [`PDI_NORMATIVE_PLAN_MANIFEST.md`](PDI_NORMATIVE_PLAN_MANIFEST.md) — bundle integrity (excludes admission record) |
| 5 | [`PDI_PHASE_DEPENDENCY_GRAPH.md`](PDI_PHASE_DEPENDENCY_GRAPH.md) |
| 6 | Phase contracts — §4 (P3–P8) |
| 7 | [`PDI_PR_WRITE_OWNERSHIP_MATRIX.md`](PDI_PR_WRITE_OWNERSHIP_MATRIX.md) |
| 8 | [`PDI_CROSS_WORKSTREAM_COORDINATION_PROTOCOL.md`](PDI_CROSS_WORKSTREAM_COORDINATION_PROTOCOL.md) |
| 9 | [`PDI_TECHNICAL_DEPENDENCY_RESOLUTION_PLAN.md`](PDI_TECHNICAL_DEPENDENCY_RESOLUTION_PLAN.md) |
| 10 | [`PDI_AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md`](PDI_AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md) |
| 11 | [`PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md`](PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md) |
| 12 | [`PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md`](PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md) |
| 13 | [`PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md`](PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md) |
| 14 | [`PDI_RESUMABLE_EXECUTION_STATE_SPEC.md`](PDI_RESUMABLE_EXECUTION_STATE_SPEC.md) |
| 15 | [`PDI_PLAN_ADMISSION_RECORD.md`](PDI_PLAN_ADMISSION_RECORD.md) |
| 16 | [`../evidence/PDI_P2_COMPLETION_EVIDENCE.md`](../evidence/PDI_P2_COMPLETION_EVIDENCE.md) |

Coordinator governance: [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) (`ACTIVE`).

## 1. Immutable baselines

| Baseline | Path |
|----------|------|
| Findings (16) | [`../evidence/PDI_P0_FINDINGS_REGISTER.md`](../evidence/PDI_P0_FINDINGS_REGISTER.md) |
| Target architecture | [`../PDI_V2_TARGET_ARCHITECTURE.md`](../PDI_V2_TARGET_ARCHITECTURE.md) |
| Security contract | [`../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md`](../evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) |
| Feature parity | [`../evidence/PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md`](../evidence/PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md) |
| Additional reqs | [`../evidence/PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md`](../evidence/PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md) |

**F-012:** Authority bootstrap — **CLOSED** (governance); no implementation task beyond maintenance.

## 2. Implementation phase summary (P3–P8)

| Phase | Objective | Entry gate | Exit gate |
|-------|-----------|------------|-----------|
| **PDI-P3** | Backend read models, pagination, projections, F-008 tests, **baseline plate omission (PDI-T-303)** | Plan admission + branch from `main`; no **PDI-incompatible** shared schema conflict | APIs + unit tests green; **PDI-T-303** negative tests pass on PR HEAD before merge |
| **PDI-P4** | Security: full serializer (PDI-T-401), MFA intelligence, install search + mutation revalidation | P3 merged with T-303 verified | Security specs; intel fail-closed until IAM maps action; picker/search per TD-VO |
| **PDI-P5** | Unified hub UI | P3 list/summary enriched | Parity checklist hub rows; i18n hub keys |
| **PDI-P6** | DetailDrawer + vehicle typeahead | P3 detail + P4 + VO search contract | Drawer a11y; no `listAll(300)` |
| **PDI-P7** | Integration & certification | P5–P6 merged | Playwright + cert matrix; **IMPLEMENTATION_PARTIAL** / **DEPENDENCY_HOLD** documented per lifecycle defs |
| **PDI-P8** | Closeout, review, ledger | P7 pass | **`CERTIFIED_REPOSITORY_SCOPE`** only — see [`PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md`](PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md) |

See [`PDI_PHASE_DEPENDENCY_GRAPH.md`](PDI_PHASE_DEPENDENCY_GRAPH.md).

## 3. Task index (canonical)

**Authoritative inventory:** [`PDI_IMPLEMENTATION_TASK_INVENTORY.md`](PDI_IMPLEMENTATION_TASK_INVENTORY.md) — **13 unique `PDI-T-*` tasks**. Findings matrix rows are traceability only, not additional tasks.

| Task ID | Phase | Summary |
|---------|-------|---------|
| PDI-T-008 | P3 | F-008 deterministic monitoring tests |
| PDI-T-301 | P3 | Vehicle/org projections + assignment history |
| PDI-T-302 | P3 | Summary, stable sort, pagination contract |
| PDI-T-303 | P3 | **Baseline default-deny** plate + derived-label omission on all new/changed read JSON |
| PDI-T-401 | P4 | Full serializer + IAM hook when proven (PDI-TD-IAM-PLATE-001) |
| PDI-T-402 | P4 | Intelligence step-up / fail-closed (PDI-TD-IAM-MFA-001) |
| PDI-T-403 | P4 | Mutation revalidation (owner: PDI-PR-004C) |
| PDI-T-404 | P4 | Vehicle install search API (PDI-TD-VO-SEARCH-001) |
| PDI-T-501 | P5 | Unified hub UI |
| PDI-T-601 | P6 | DetailDrawer |
| PDI-T-602 | P6 | Typeahead + localized audit enums |
| PDI-T-701 | P7 | Certification test execution |
| PDI-T-801 | P8 | Closeout + production handoff doc |

## 4. Phase executable contracts

### PDI-P3 — Backend read models and data contracts

**Objective:** Server-backed list/detail/summary with vehicle/org projections; F-008 remediation.

**Entry gates:** Admitted plan SHA; `main` refreshed; classify concurrent `schema.prisma` PRs per collision protocol (**unrelated migration = NON_BLOCKING**).

**Scope:** `backend/src/modules/physical-device-inventory/*`, `frontend/src/lib/physical-device-inventory.types.ts`.

**Non-goals:** Prisma migrations; **any** `licensePlate` or plate-derived label in JSON without proven IAM permission; intelligence MFA.

**Allowed:** Batch vehicle/org lookups; additive JSON fields; centralized omission/mapping helpers for PDI-T-303; tests under module tree.

**Prohibited:** VDC/DIMO/HM write paths; IAM policy files; feature flags that expose plates while claiming omission tests pass.

**Key tasks:** PDI-T-008, PDI-T-301, PDI-T-302, **PDI-T-303**.

**Tests:** `npm test -- pdi-identity-monitoring`, module integration specs; **PDI-T-303** negative JSON tests on every affected endpoint; postgres CI when SQL paths touched.

**Acceptance:** List returns projections; pagination `total`/`hasMore`; F-008 passes on any calendar day; **no unauthorized plate leakage in merged P3 state** (T-303 must ship with read-model PR).

**Proposed PR:** `PDI-PR-003A-F008`; `PDI-PR-003B-READ-MODELS` (**includes PDI-T-303** — not mergeable without omission tests).

**Exit:** Coordinator sign-off + independent review + exact-HEAD CI per merge matrix.

### PDI-P4 — Security, authorization, MFA

**Objective:** Default-deny plate, intelligence step-up, install search API, mutation revalidation.

**Entry gates:** P3 DTO shapes stable; IAM/VO coordination tickets opened if needed.

**Scope:** PDI serializers/controllers; optional paired IAM PR **only** with IAM workstream owner.

**Non-goals:** New permission system; weakening guards.

**PDI-TD-IAM-PLATE-001:** PDI-T-303 enforces minimum omit in P3; PDI-T-401 completes all surfaces + IAM wiring when proven — **non-blocking** for core inventory merge after P3.

**PDI-TD-IAM-MFA-001:** **DEPENDENCY_HOLD** for intelligence certification until PDI-T-402 mapped.

**PDI-TD-VO-SEARCH-001:** **DEPENDENCY_HOLD** for picker certification until PDI-T-404 live.

**Tests:** Extend security specs; derived-label/metadata leakage cases; no disabled-enforcement pass hacks.

**Exit:** PDI-T-401 completes serializer audit; intel fail-closed or step-up verified; **MUTATION_REVALIDATION** verified under PDI-PR-004C (PDI-T-403).

### PDI-P5 — Unified inventory hub

**Objective:** Single page per OD-001; KPIs; filters; pagination UI.

**Entry gates:** P3 list API with projections.

**Scope:** `frontend/src/master/physical-device-inventory/PhysicalDeviceInventoryHub.tsx` and related.

**Tests:** Vitest component tests; hub integration.

**i18n:** All new copy in 9 locales.

**Exit:** Feature parity rows for hub; no `MasterPageTabs` stock/monitoring split.

### PDI-P6 — Device detail drawer and vehicle typeahead

**Objective:** `DetailDrawer` pattern; typeahead; localized audit events.

**Entry gates:** P3 detail; P4 search endpoint; P5 optional (can merge after P5).

**Scope:** Replace `PhysicalDeviceDetailDialog`; remove `api.vehicles.listAll({ limit: 300 })`.

**Exit:** F04/F-014/REQ-VPICKER satisfied; a11y focus trap.

### PDI-P7 — Integration, regression, security certification

**Objective:** Execute [`PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md`](PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md).

**Entry gates:** P5–P6 on branch integrated to plan integration branch.

**Tests:** Playwright Master Admin paths; full backend cert matrix on PR HEAD.

**Exit:** No open **blocking** findings in implementation scope; unresolved `PDI-TD-*` labeled **DEPENDENCY_HOLD** per lifecycle defs — not waived.

### PDI-P8 — Final certification and implementation closeout

**Objective:** Independent final review, exact-HEAD CI, authority/ledger, production handoff doc.

**Entry gates:** P7 complete; **IMPLEMENTATION_COMPLETE** for all 13 tasks or documented fail-closed shippers that do not claim waived scope.

**Non-goals:** Production deploy; AUTHORITY_ACTIVE without production audit; **PRODUCTION_VERIFIED**.

**Exit:** `CERTIFIED_REPOSITORY_SCOPE` evidence; F-016 handoff doc only — production audit remains separate operation.

## 5. Lifecycle vocabulary (binding)

Use distinct states: **IMPLEMENTED**, **TESTED**, **MERGED**, **DEPLOYED**, **PRODUCTION_VERIFIED**, **COMPLIANCE_REVIEWED**, **CERTIFIED**. Repository merge ≠ deploy ≠ operational write activation.

## 6. Recovery and escalation

| Condition | Action |
|-----------|--------|
| Ordinary test failure in scope | Worker fixes; Test Agent verifies |
| Cross-workstream conflict | Coordinator serializes; dependency request to owner authority |
| New Owner decision needed | HOLD; document OPEN decision |
| Mandatory CI failure on HEAD | HOLD merge; no stale CI |
| Schema required | STOP; Owner approval + separate workstream |
| Production requested | DSRG explicit authorization only |

## 7. Registry and production

Remain `AUDIT_IN_PROGRESS`. Production evidence `NOT_STARTED`. Writes `DEFAULT_OFF`.
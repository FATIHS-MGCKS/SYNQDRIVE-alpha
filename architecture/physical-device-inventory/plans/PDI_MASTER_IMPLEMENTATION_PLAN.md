# SYNQDRIVE — Physical Device Inventory V2 Master Implementation Plan

**Version:** 1.0 — candidate execution contract  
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
| 4 | [`PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md`](PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md) |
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
| **PDI-P3** | Backend read models, pagination, projections, F-008 tests | Plan admission + branch from `main` | APIs + unit tests green; no unauthorized plate in JSON |
| **PDI-P4** | Security: serializer, MFA intelligence, mutation revalidation | P3 list/detail contracts stable | Security specs + fail-closed intel until IAM maps action |
| **PDI-P5** | Unified hub UI | P3 list/summary enriched | Parity checklist hub rows; i18n hub keys |
| **PDI-P6** | DetailDrawer + vehicle typeahead | P3 detail + P4 + VO search contract | Drawer a11y; no `listAll(300)` |
| **PDI-P7** | Integration & certification | P5–P6 merged | Playwright + cert matrix scenarios |
| **PDI-P8** | Closeout, review, ledger | P7 pass | Independent final review + exact-HEAD CI |

See [`PDI_PHASE_DEPENDENCY_GRAPH.md`](PDI_PHASE_DEPENDENCY_GRAPH.md).

## 3. Task index (representative — full mapping in findings matrix)

| Task ID | Phase | Summary |
|---------|-------|---------|
| PDI-T-008 | P3 | F-008 deterministic monitoring tests (fake timers / injectable clock) |
| PDI-T-301 | P3 | Vehicle/org projection on list/detail DTOs |
| PDI-T-302 | P3 | Summary fields surfaced; stable sort + pagination contract |
| PDI-T-401 | P4 | `licensePlate` omission serializer (PDI-TD-IAM-PLATE-001) |
| PDI-T-402 | P4 | Intelligence `@RequireStepUp` (PDI-TD-IAM-MFA-001) |
| PDI-T-403 | P4 | Install mutation revalidation |
| PDI-T-404 | P4 | `GET .../vehicle-install-search` (PDI-TD-VO-SEARCH-001) |
| PDI-T-501 | P5 | Replace tab hub with unified page |
| PDI-T-601 | P6 | DetailDrawer refactor |
| PDI-T-602 | P6 | Typeahead UI + localized audit enums |
| PDI-T-701 | P7 | Playwright hub/drawer desktop/mobile |
| PDI-T-801 | P8 | Authority + progress ledger + final evidence |

**TOTAL_IMPLEMENTATION_TASKS:** 38 — 12 indexed `PDI-T-*` tasks plus 19 finding/requirement rows in [`PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md`](PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md) (some shared tasks).

## 4. Phase executable contracts

### PDI-P3 — Backend read models and data contracts

**Objective:** Server-backed list/detail/summary with vehicle/org projections; F-008 remediation.

**Entry gates:** Admitted plan SHA; `main` refreshed; no concurrent `schema.prisma` PR.

**Scope:** `backend/src/modules/physical-device-inventory/*`, `frontend/src/lib/physical-device-inventory.types.ts`.

**Non-goals:** Prisma migrations; plate exposure; intelligence MFA.

**Allowed:** Batch vehicle/org lookups; additive JSON fields; tests under module tree.

**Prohibited:** VDC/DIMO/HM write paths; IAM policy files.

**Key tasks:** PDI-T-008, PDI-T-301, PDI-T-302.

**Tests:** `npm test -- pdi-identity-monitoring`, module integration specs; `physical-device-inventory-postgres-ci.sh` when touched.

**Acceptance:** List returns projections; pagination `total`/`hasMore`; F-008 passes on any calendar day; plate absent until P4 serializer.

**Proposed PR:** `PDI-PR-003-BE-READ-MODELS` (may split F-008 as `PDI-PR-003A-F008`).

**Exit:** Coordinator sign-off + independent review + exact-HEAD CI per merge matrix.

### PDI-P4 — Security, authorization, MFA

**Objective:** Default-deny plate, intelligence step-up, install search API, mutation revalidation.

**Entry gates:** P3 DTO shapes stable; IAM/VO coordination tickets opened if needed.

**Scope:** PDI serializers/controllers; optional paired IAM PR **only** with IAM workstream owner.

**Non-goals:** New permission system; weakening guards.

**PDI-TD-IAM-PLATE-001:** Omit plate unless proven permission — **non-blocking** for core inventory.

**PDI-TD-IAM-MFA-001:** **Blocks intelligence GA** until mapped.

**PDI-TD-VO-SEARCH-001:** **Blocks install picker GA** until endpoint live.

**Tests:** Extend `physical-device-inventory.controller.security.spec.ts`, `pdi-master-intelligence-read.controller.security.spec.ts`; field omission tests.

**Exit:** Negative tests documented in cert matrix pass; intelligence fail-closed or step-up verified.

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

**Exit:** No open **blocking** findings in implementation scope; phase-specific blockers documented as fail-closed.

### PDI-P8 — Final certification and implementation closeout

**Objective:** Independent final review, exact-HEAD CI, authority/ledger, production handoff doc.

**Entry gates:** P7 complete.

**Non-goals:** Production deploy; AUTHORITY_ACTIVE without production audit.

**Exit:** `PDI_IMPLEMENTATION_CLOSEOUT` evidence; **CERTIFIED** vocabulary only for admitted scope — not production verified.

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
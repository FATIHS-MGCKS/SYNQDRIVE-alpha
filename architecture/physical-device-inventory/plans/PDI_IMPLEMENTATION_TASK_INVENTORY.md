# PDI — Canonical unique implementation task inventory

**Purpose:** Single authoritative list of **unique** implementation tasks. Finding and Owner-decision rows in [`PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md`](PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md) are **traceability mappings only** — they do not add separate task IDs.

**TOTAL_UNIQUE_IMPLEMENTATION_TASKS:** **13** (indexed `PDI-T-*` below).  
**Governance-only (no task):** PDI-P0-F-012 closed. **Separate authorized operation:** PDI-P0-F-016 production read-only verification (tracked via PDI-T-801 handoff, not implementation closure).

## Task registry

| Task ID | Phase | Proposed PR | Summary | Owner decisions | Acceptance evidence (primary) |
|---------|-------|-------------|---------|-----------------|-------------------------------|
| **PDI-T-008** | P3 | PDI-PR-003A-F008 | Deterministic F-008 identity-monitoring tests (injectable clock / fake timers) | — | `pdi-identity-monitoring.service.spec.ts` green on any calendar day |
| **PDI-T-301** | P3 | PDI-PR-003B-READ-MODELS | Vehicle/org projections on list/detail; assignment history fields | OD-002 | BE unit/integration; projection fixtures |
| **PDI-T-302** | P3 | PDI-PR-003B-READ-MODELS | Summary metrics; stable sort; server pagination contract | F-009, F-010 | API contract tests; `total`/`hasMore` |
| **PDI-T-303** | P3 | PDI-PR-003B-READ-MODELS | **Baseline default-deny:** omit `licensePlate` and plate-derived labels from all **new or changed** PDI read JSON (list, detail, monitoring transition, history projections) — no IAM grant; no disabled flags | OD-002, SEC-GAP-001 | Negative JSON assertions on P3 PR HEAD before merge |
| **PDI-T-401** | P4 | PDI-PR-004A-SERIALIZER | Complete serializer contract: all PDI surfaces including search results; wire IAM field permission **only when proven** per PDI-TD-IAM-PLATE-001 | SEC-GAP-001 | Field omission + leakage tests (derived metadata) |
| **PDI-T-402** | P4 | PDI-PR-004B-INTEL-MFA | Intelligence read step-up / fail-closed per PDI-TD-IAM-MFA-001 | OD-003, SEC-GAP-002 | `pdi-master-intelligence-read.controller.security.spec.ts` |
| **PDI-T-403** | P4 | PDI-PR-004C-INSTALL-MUTATIONS | Mutation-time authorization + install eligibility revalidation (independent of search UI) | SEC-GAP-003 | Mutation negative suite |
| **PDI-T-404** | P4 | PDI-PR-004C-INSTALL-MUTATIONS | `vehicle-install-search` API delegating to VO contract | SEC-GAP-003 | Bounded search integration tests |
| **PDI-T-501** | P5 | PDI-PR-005-HUB-UI | Unified inventory hub (OD-001); KPI; filters; pagination UI; states | OD-001, F-001–003, F-011 | Playwright + parity checklist |
| **PDI-T-601** | P6 | PDI-PR-006-DRAWER-TYPEAHEAD | DetailDrawer pattern (replace dialog) | F-004 | Vitest/a11y |
| **PDI-T-602** | P6 | PDI-PR-006-DRAWER-TYPEAHEAD | Typeahead UI; localized audit enums; remove `listAll({ limit: 300 })` | F-014, REQ-VPICKER | i18n:check; grep negative |
| **PDI-T-701** | P7 | PDI-PR-007-CERT | Playwright + cert matrix execution for hub/drawer/security regressions | F-015 | CI Playwright job |
| **PDI-T-801** | P8 | PDI-PR-008-CLOSEOUT | Authority/ledger/progress evidence; production handoff doc (no prod audit) | OD-005, F-016 handoff | Independent final review + exact-HEAD CI |

## Traceability rule

- Each finding / additional requirement row points at **one or more** task IDs above.
- **Shared tasks** (e.g. PDI-T-501 closes multiple findings) are counted **once** in `TOTAL_UNIQUE_IMPLEMENTATION_TASKS`.
- Coordinator work tracking must use **task IDs**, not finding IDs, as the schedulable unit.

## Finding → task map (quick reference)

| Finding / req | Task IDs |
|---------------|----------|
| PDI-F01–F03, F-011 | PDI-T-501 |
| PDI-F04 | PDI-T-601 |
| PDI-F05 | PDI-T-301, PDI-T-303 |
| PDI-F06 | PDI-T-301 |
| PDI-F07, REQ-PLATE | PDI-T-303, PDI-T-401 |
| PDI-P0-F-008 | PDI-T-008 |
| PDI-P0-F-009 | PDI-T-302, PDI-T-501 |
| PDI-P0-F-010 | PDI-T-302, PDI-T-501 |
| PDI-P0-F-013, REQ-INTEL | PDI-T-402 |
| PDI-P0-F-014 | PDI-T-602 |
| PDI-P0-F-015 | PDI-T-701 |
| PDI-P0-F-016 | PDI-T-801 (handoff only) |
| REQ-VPICKER | PDI-T-404, PDI-T-602, PDI-T-403 |

**OWNER_DECISION_COVERAGE:** all nine decisions map through [`PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md`](PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md) to tasks in this inventory.
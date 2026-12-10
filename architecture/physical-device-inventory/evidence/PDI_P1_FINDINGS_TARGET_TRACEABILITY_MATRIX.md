# PDI-P1 — Findings-to-target traceability matrix

**Baseline register:** [PDI_P0_FINDINGS_REGISTER.md](PDI_P0_FINDINGS_REGISTER.md)  
**Counts verified:** Total **16** · P0 **0** · P1 **3** · P2 **11** · P3 **2**  
**Rule:** Findings remain **open** until implementation evidence closes them; this matrix maps **target requirements** only.

| Finding ID | Verify | Sev | Root cause / confidence | Owner decision | Target requirement | Affected authority | Impl boundary | Dependencies | Acceptance criteria (summary) | Test evidence | Production evidence | Uncertainty | Phase |
|------------|--------|-----|-------------------------|----------------|--------------------|--------------------|---------------|--------------|-------------------------------|---------------|---------------------|-------------|-------|
| PDI-F01 | VERIFIED | P2 | Tab split IA · HIGH | OD-001 | Single hub page; remove `MasterPageTabs` stock/monitoring split | PDI FE + MAUX | `PhysicalDeviceInventoryHub` refactor | FEUX patterns | Hub renders without tab control; flows reachable | Playwright hub smoke | Read-only UI parity on prod | LOW | P2-UI-1 |
| PDI-F02 | PARTIAL | P2 | Overlap metrics not duplicate tables · MED | OD-001 | Unified KPI row; dedupe metric cards; monitoring facts as columns/filters not second table | PDI FE | Hub + summary API usage | List read model | No duplicate primary tables | Vitest + Playwright | Optional prod screenshot | MED | P2-UI-1 |
| PDI-F03 | VERIFIED | P2 | No cross-links · HIGH | OD-001 | Row actions + deep links from identity columns to drawer; `pdiDeviceId` query preserved | PDI FE | Hub table + routing | Drawer contract | Click identity drift row opens same drawer as stock row | Playwright | — | LOW | P2-UI-1 |
| PDI-F04 | VERIFIED | P1 | Dialog vs DetailDrawer · HIGH | OD-001 | Replace `PhysicalDeviceDetailDialog` with `DetailDrawer` pattern ([RoleDetailDrawer](../../../frontend/src/master/security-access/components/RoleDetailDrawer.tsx)) | PDI FE + MAUX | New drawer component | FEUX contract | Drawer a11y/focus/mobile per contract | Vitest + Playwright | — | LOW | P2-UI-2 |
| PDI-F05 | VERIFIED | P1 | No vehicle projection on API · HIGH | OD-002, SEC-GAP-001/003 | List/detail DTOs include vehicle display projection + link; plate default-deny; typeahead for picker | PDI BE + FE | Read serializers + search endpoint | VO operational search | Labels without unauthorized plate | BE unit + auth tests | Field auth on prod | LOW plate; MED search | P2-BE-1 |
| PDI-F06 | PARTIAL | P2 | Partial org mapping · MED | OD-002 | Owner org + assigned org labels on list/detail/history via projection | PDI BE + FE | Read joins | Org read contract | Consistent org chips | Integration tests | — | MED | P2-BE-1 |
| PDI-F07 | PARTIAL | P2 | Privacy matrix incomplete at P0 · MED | OD-002/003, SEC-GAP-001–003 | Reconciled security contract; plate deny; MFA matrix; mutation revalidation | PDI + IAM + VO | Serializers, guards, search | PDI-TD-* technical deps | Negative test suite designed | Security suite | Prod policy verify pending | MED (impl pending) | P2-SEC-1 |
| PDI-P0-F-008 | VERIFIED | P2 | Wall-clock stale mirror fixture · HIGH | — | Deterministic tests; injectable clock or fake timers | PDI BE | Spec + optional `Clock` port on monitoring service | None | MATCH/stale/boundary cases | Jest stable on CI | N/A | LOW | P2-TEST-1 |
| PDI-P0-F-009 | VERIFIED | P2 | UI uses 2/4 summary fields · HIGH | OD-001 | Surface full `byStatus`/`byModel`/`byWarehouseLocation` in KPI row | PDI FE | Hub metrics | Existing summary API | KPI matches API | Vitest | — | LOW | P2-UI-1 |
| PDI-P0-F-010 | VERIFIED | P2 | No offset in UI · HIGH | OD-001 | Server-backed pagination controls | PDI FE | Hub list state | List API | Page size + total stable sort | Playwright | Prod volume TBD | LOW | P2-UI-1 |
| PDI-P0-F-011 | VERIFIED | P3 | Wrong i18n key on list error · HIGH | OD-001 | Dedicated list error copy + `MasterErrorState` on hub | PDI FE + i18n | Hub error branch | 9 locales | Correct toast/state strings | i18n:check | — | LOW | P2-UI-1 |
| PDI-P0-F-012 | VERIFIED | P2 | No authority pre-P0 · HIGH | OD-005 | Authority tree exists; promotion deferred | Governance | Docs only in P0/P1 | MAS gates | Validators pass | validate-module-registry | Production audit pending | LOW | **CLOSED (governance)** doc |
| PDI-P0-F-013 | PARTIAL | P2 | Intelligence read no step-up · MED | OD-003, SEC-GAP-002 | Classify sensitive intelligence/episodes; IAM-mapped step-up; fail-closed until mapped | PDI + IAM | `pdi-master-intelligence-read.controller` | PDI-TD-IAM-MFA-001 | MFA positive/negative tests | iam-mfa pattern | — | **PHASE_SPECIFIC_BLOCKER** for intel GA | P2-SEC-1 |
| PDI-P0-F-014 | VERIFIED | P2 | Raw audit enum in UI · HIGH | OD-001 | Localize `eventKind` via i18n keys | PDI FE + i18n | Detail history section | 9 locales | No raw enum in UI | Vitest + i18n:check | — | LOW | P2-UI-2 |
| PDI-P0-F-015 | UNVERIFIED | P3 | E2E coverage unknown · LOW | OD-001 | Playwright hub + drawer desktop/mobile | PDI QA | New specs | CI Playwright job | Scenarios in cert contract | Playwright | — | MED | P2-TEST-2 |
| PDI-P0-F-016 | VERIFIED | P2 | Production baseline NOT_STARTED · HIGH | OD-004, OD-005 | Future read-only prod audit per requirements doc | PDI governance | Evidence only | DSRG authorization | Baseline fields populated | — | **Required** before ACTIVE | LOW | P2-PROD-1 |

## Summary

| Metric | Value |
|--------|------:|
| Findings in matrix | 16 |
| Without target requirement | **0** |
| Findings marked governance-closed (doc-only) | 1 (F-012 bootstrap) |
| Additional approved requirements (not in 16 count) | [PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md](PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md) |
| Findings with phase-specific blockers | 1 (F-013 intelligence step-up until IAM maps action) |
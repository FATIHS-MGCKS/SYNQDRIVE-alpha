# PDI — Findings and additional requirements implementation coverage

**Baseline:** 16 findings (P0=0, P1=3, P2=11, P3=2) — unchanged count.

**Traceability only:** rows below map findings → **unique tasks** in [`PDI_IMPLEMENTATION_TASK_INVENTORY.md`](PDI_IMPLEMENTATION_TASK_INVENTORY.md). Do not count rows as additional tasks.

| ID | Verify | Sev | Root cause | Target / task | Phase | Tests | Prod evidence | Closure |
|----|--------|-----|------------|-------------|-------|-------|---------------|---------|
| PDI-F01 | VERIFIED | P2 | Tab IA | PDI-T-501 unified hub | P5 | Playwright | Optional | Merged + tests |
| PDI-F02 | PARTIAL | P2 | Metric overlap | PDI-T-501 + PDI-T-302 KPI | P5 | Vitest | — | Same |
| PDI-F03 | VERIFIED | P2 | No cross-links | PDI-T-501 row→drawer | P5 | Playwright | — | Same |
| PDI-F04 | VERIFIED | P1 | Dialog vs drawer | PDI-T-601 DetailDrawer | P6 | Vitest/a11y | — | Same |
| PDI-F05 | VERIFIED | P1 | No vehicle projection | PDI-T-301, PDI-T-303 | P3 | BE unit | Field auth audit | Same |
| PDI-F06 | PARTIAL | P2 | Partial org map | PDI-T-301 | P3 | Integration | — | Same |
| PDI-F07 | PARTIAL | P2 | Privacy matrix | PDI-T-303, PDI-T-401, PDI-T-402 | P3,P4 | Security matrix | Policy attestation | Serializer+MFA |
| PDI-P0-F-008 | VERIFIED | P2 | Wall-clock fixture | PDI-T-008 | P3 | Jest stable | N/A | CI green — **PDI-PR-003A-F008 OPEN** |
| PDI-P0-F-009 | VERIFIED | P2 | KPI underuse | PDI-T-302 + PDI-T-501 | P3,P5 | Vitest | — | Same |
| PDI-P0-F-010 | VERIFIED | P2 | No pagination UI | PDI-T-302,501 | P3,P5 | Playwright | — | Same |
| PDI-P0-F-011 | VERIFIED | P3 | Wrong error i18n | PDI-T-501 error state | P5 | Vitest/i18n | — | Same |
| PDI-P0-F-012 | VERIFIED | P2 | No authority | **CLOSED** bootstrap | — | Registry validator | — | Done |
| PDI-P0-F-013 | PARTIAL | P2 | Intel no step-up | PDI-T-402 REQ-INTEL | P4 | intel security spec | — | MFA mapped |
| PDI-P0-F-014 | VERIFIED | P2 | Raw audit enum | PDI-T-602 i18n keys | P6 | i18n:check | — | Same |
| PDI-P0-F-015 | UNVERIFIED | P3 | E2E gap | PDI-T-701 Playwright | P7 | Playwright job | — | Specs exist |
| PDI-P0-F-016 | VERIFIED | P2 | Prod baseline | P8 handoff doc only | P8 | — | **Required** separate op | Not impl closed |
| PDI-P1-REQ-VPICKER-001 | — | — | listAll(300) | PDI-T-404,602 | P4,P6 | Search tests | — | Same |
| PDI-P1-REQ-PLATE-SERIALIZER-001 | — | — | Plate policy | PDI-T-303, PDI-T-401 | P3,P4 | Omission tests | — | Same |
| PDI-P1-REQ-INTEL-STEPUP-001 | — | — | Intel MFA | PDI-T-402 | P4 | Step-up tests | — | Same |

**FINDINGS_WITHOUT_IMPLEMENTATION_TASK:** 0 (F-012 documented closed; F-016 production verification is separate authorized operation).
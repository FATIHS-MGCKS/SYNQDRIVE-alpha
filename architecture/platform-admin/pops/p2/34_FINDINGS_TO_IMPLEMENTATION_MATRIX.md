# POPS-P2 — Findings-to-implementation matrix (57 identifiers)

**Planning closure:** Maps every inherited ID to an **explicit** subphase. Product closure requires POPS-P13 verification.

| Metric | Value |
|--------|------:|
| Unique IDs | **57** |
| Independent remediation subjects | **48** |
| Duplicate cross-references | **9** |

| ID | P1 classification | P1 disposition | Planned subphase | Implementation obligation | Regression / acceptance |
|----|-------------------|----------------|------------------|---------------------------|-------------------------|
| **F01** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.7 | frontend i18n:check + ops snapshot test | Subphase acceptance + POPS-P13.1 |
| **F02** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.7 | a11y unit test / axe on ops tabs | Subphase acceptance + POPS-P13.1 |
| **F03** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.2 | 19_ regression scenarios | Subphase acceptance + POPS-P13.1 |
| **F04** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P8.1 | E2E open runbook from incident | Subphase acceptance + POPS-P13.1 |
| **F05** | PARTIAL | ADDRESS_IN_P2 | POPS-P7.1 | Route coverage test opsTab=* | Subphase acceptance + POPS-P13.1 |
| **F06** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.2 | List parity BE/FE test | Subphase acceptance + POPS-P13.1 |
| **F07** | DESIGN_LIMITATION | MITIGATED_BY_ARCHITECTURE | POPS-P4.1 | M1 dual-read inventory | Subphase acceptance + POPS-P13.1 |
| **F08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P7.2 | Drawer timestamp golden | Subphase acceptance + POPS-P13.1 |
| **F09** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | POPS-P3.2 | 14_ parity test | Subphase acceptance + POPS-P13.1 |
| **F10** | PARTIAL | ADDRESS_IN_P3PLUS | POPS-P7.8 | **Mandatory** visual + functional regression (desktop/tablet/mobile per `36_`) | Subphase acceptance + POPS-P13.1 |
| **F11** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P4.2 | 10_ billing onset test | Subphase acceptance + POPS-P13.1 |
| **F12** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P6.3 | Provider contract test | Subphase acceptance + POPS-P13.1 |
| **F13** | DESIGN_LIMITATION | MITIGATED_BY_ARCHITECTURE | POPS-P4.4 | Event stream test | Subphase acceptance + POPS-P13.1 |
| **F14** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P5.4 | 16_ aggregation golden | Subphase acceptance + POPS-P13.1 |
| **F15** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P6.5 | Alert-with-vehicle fixture | Subphase acceptance + POPS-P13.1 |
| **F16** | PARTIAL | ADDRESS_IN_P2 | POPS-P6.5 | Queue incident drawer test | Subphase acceptance + POPS-P13.1 |
| **F17** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P6.4 | Billing diagnostic fixture | Subphase acceptance + POPS-P13.1 |
| **F18** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P5.4 | Dimension tooltip test | Subphase acceptance + POPS-P13.1 |
| **F19** | PARTIAL | ADDRESS_IN_P2 | POPS-P7.2 | Viewport test | Subphase acceptance + POPS-P13.1 |
| **F20** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P10.4 | Timer duplication test | Subphase acceptance + POPS-P13.1 |
| **F21** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F06 | Same as F06 | Subphase acceptance + POPS-P13.1 |
| **F22** | PARTIAL | ADDRESS_IN_P2 | POPS-P7.5 | Integration tab contract test | Subphase acceptance + POPS-P13.1 |
| **F23** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | POPS-P4.1 | Persistence integration test | Subphase acceptance + POPS-P13.1 |
| **F24** | UNVERIFIED | VERIFY_IN_P2 | POPS-P7.2 | Manual/Playwright mobile | Subphase acceptance + POPS-P13.1 |
| **F25** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | POPS-P5.6 | Health snapshot test | Subphase acceptance + POPS-P13.1 |
| **F26** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.3 | UI snapshot | Subphase acceptance + POPS-P13.1 |
| **AF01** | CONFIRMED_DEFECT | DUPLICATE_REFERENCE | DUPLICATE:F02 | Same as F02 | Subphase acceptance + POPS-P13.1 |
| **AF02** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P5.2 | 14_ XWS-02 test | Subphase acceptance + POPS-P13.1 |
| **AF03** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P5.4 | 16_ copy test | Subphase acceptance + POPS-P13.1 |
| **AF04** | PARTIAL | DOC_ONLY_P2 | POPS-P5.1 | MAD plan alignment during billing adapter; checklist gate in POPS-P11.4 | Subphase acceptance + POPS-P13.1 |
| **AF05** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | POPS-P11.1 | 14_ XWS-03 test | Subphase acceptance + POPS-P13.1 |
| **AF06** | PARTIAL | OUT_OF_SCOPE_P1 | POPS-RELEASE.1 | Track in deploy ledger | Subphase acceptance + POPS-P13.1 |
| **AF07** | PARTIAL | ADDRESS_IN_P2 | POPS-P7.3 | Overview card test | Subphase acceptance + POPS-P13.1 |
| **AF08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P7.2 | Signal navigation test | Subphase acceptance + POPS-P13.1 |
| **AF09** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | POPS-P4.3 | 06_ state test | Subphase acceptance + POPS-P13.1 |
| **AF10** | INTENTIONAL_BEHAVIOR | MIGRATE_M2 | POPS-P11.5 | Adapter deprecation test | Subphase acceptance + POPS-P13.1 |
| **AF11** | PARTIAL | DOC_ONLY_P2 | POPS-P3.1 | N/A | Subphase acceptance + POPS-P13.1 |
| **AF12** | PARTIAL | ADDRESS_IN_P2 | POPS-P9.2 | Grafana link test | Subphase acceptance + POPS-P13.1 |
| **AF13** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P6.1 | Contract snapshot | Subphase acceptance + POPS-P13.1 |
| **AF14** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F04 | Same as F04 | Subphase acceptance + POPS-P13.1 |
| **AF15** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P9.2 | 25_ link target test | Subphase acceptance + POPS-P13.1 |
| **AF16** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F20 | Same as F20 | Subphase acceptance + POPS-P13.1 |
| **AF17** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F23 | Same as F23 | Subphase acceptance + POPS-P13.1 |
| **P0B-AF01** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P6.1 | GET stability test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF02** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P6.2 | Staleness unit test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF03** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:AF02 | Same as AF02 | Subphase acceptance + POPS-P13.1 |
| **P0B-AF04** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | POPS-P5.1 | 14_ XWS-01 test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF05** | DESIGN_LIMITATION | ACCEPT_WITH_POLICY | POPS-P5.1 | Billing policy test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF06** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F06 | Same as F06 | Subphase acceptance + POPS-P13.1 |
| **P0B-AF07** | ARCHITECTURAL_INCONSISTENCY | ADDRESS_IN_P2 | POPS-P5.4 | Resilience dimension test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | POPS-P6.5 | Vehicle fixture test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF09** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:F04 | Same as F04 | Subphase acceptance + POPS-P13.1 |
| **P0B-AF10** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | POPS-P6.5 | Diagnostic bundle test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF11** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P11.5 | i18n backend catalog test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF12** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | DUPLICATE:AF03 | Same as AF03 | Subphase acceptance + POPS-P13.1 |
| **P0B-AF13** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.1 | Visibility poll test | Subphase acceptance + POPS-P13.1 |
| **P0B-AF14** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | POPS-P7.7 | Locale snapshot all 9 | Subphase acceptance + POPS-P13.1 |

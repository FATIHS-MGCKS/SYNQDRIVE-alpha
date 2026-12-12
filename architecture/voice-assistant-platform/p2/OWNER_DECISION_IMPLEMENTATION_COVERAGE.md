# VAI P2 — Owner Decision implementation coverage

**OWNER_DECISION_PLAN_COVERAGE=21/21** · **MODIFIED_OWNER_OPTION_FIDELITY=PASS** (semantic requirements from register; no option changes)

| ODC | Class | Primary phases | Semantic implementation obligation |
|-----|-------|----------------|----------------------------------|
| ODC-VAI-001 | CONDITIONAL F+ | B-03,B-05,I-03,J-03 | One routing authority/number; EL-native direction; migration+rollback; no dual processing |
| ODC-VAI-002 | E | E-02,E-05,J-01,J-05 | Automated self-service; EUR 0 regular; no routine per-org Master activation; kill switches |
| ODC-VAI-003 | C | A-01,D-01 | `addon.voice_agent` + RBAC fail-closed everywhere |
| ODC-VAI-004 | B+ | C-01..C-05 | Full Master Control Center domains; API-first; 9-locale; Test Center |
| ODC-VAI-005 | B | D-01,D-04,H-01 | Pricebook/Billing/Stripe canonical; Voice ledger reconcile only |
| ODC-VAI-006 | C+ | C-04,G-03 | Privacy/retention configurable; recording off default; legal gate |
| ODC-VAI-007 | B+ | F-01..F-05,G-05 | Tool Gateway; ports; verification; certified writes |
| ODC-VAI-008 | B+ | C-01,E-03 | 9 UI locales; multilingual voice capability discovery |
| ODC-VAI-COM-01 | D+ | D-02,E-02 | Regular free add-on **distinct** from trial |
| ODC-VAI-COM-02 | D | D-02,G-04 | Auto trial eligibility + abuse prevention |
| ODC-VAI-COM-03 | C+ | D-02,C-03 | Pricebook-only parameters; no approved numbers in plan |
| ODC-VAI-COM-04 | C+ | D-03,G-01 | Budgets; atomic reservation; hard block |
| ODC-VAI-COM-05 | D | D-02,D-05 | Flexible packages; EUR 0 initial; no silent paid on free |
| ODC-VAI-COM-06 | D | B-04,D-01 | Number pricing via Pricebook lifecycle |
| ODC-VAI-COM-07 | B++ | E-01..E-04 | CC-first; canonical billing dialog; onboarding wizard |
| ODC-VAI-COM-08 | D | E-05 | Suspend/reactivate preserving config |
| ODC-VAI-COM-09 | D | D-04,H-03 | Second-level metering; Billing increments |
| ODC-VAI-COM-10 | C | D-01,D-05 | Canonical currency/tax/Stripe; no Voice SKU SSOT |
| ODC-VAI-COM-11 | C+ | C-03 | Dual entry single Pricebook SSOT |
| ODC-VAI-COM-12 | C+ | H-01,H-02 | Financial analytics; Billing revenue only |
| ODC-VAI-COM-13 | C+ | G-01,G-04,C-04 | Security & Protection Center; non-overridable hard limits |

**OR-VAI-CR-01..03:** [`COMMERCIAL_AND_FINANCIAL_INTEGRATION_PLAN.md`](COMMERCIAL_AND_FINANCIAL_INTEGRATION_PLAN.md) — **COMMERCIAL_REQUIREMENTS_PLAN_COVERAGE=3/3**
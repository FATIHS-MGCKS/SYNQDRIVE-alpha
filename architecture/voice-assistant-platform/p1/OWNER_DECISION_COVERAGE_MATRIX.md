# VAI P1 — Owner Decision Coverage Matrix (21/21)

**Operation:** `SYNQDRIVE_VAI_P1_OWNER_DECISION_CONSOLIDATION_AND_FINAL_CERTIFICATION`  
**Consolidation date:** 2026-12-12 (Europe/Berlin)  
**Approval in this operation:** Owner-provided register — **21/21** recorded; **0** selection pending.

| ID | Approved option | Class | Owner requirements (summary) | Affected P1 docs | P0 findings | COL | Deferred | Coverage |
|----|-----------------|-------|------------------------------|------------------|-------------|-----|----------|----------|
| ODC-VAI-001 | F+ | CONDITIONAL | Hybrid + EL-native long-term; one routing authority/number; no dual processing; migration/rollback; deferrals preserved | PROVIDER_TOPOLOGY, LIFECYCLE, TARGET_REPORT, COLLISIONS | F-P0-002/003, P1-005 | COL-03,04 | DEFERRAL-03,04 | PASS |
| ODC-VAI-002 | E | UNCONDITIONAL | Automated self-service; EUR 0 initial add-on; no routine per-org Master activation; kill switches; cert gates unchanged | TARGET_REPORT, LIFECYCLE, ORG_VOICE, COMMERCIAL | F-P0-001/002 | — | DEFERRAL-01,04 | PASS |
| ODC-VAI-003 | C | UNCONDITIONAL | `addon.voice_agent` + RBAC; server-side all boundaries; trial vs paid distinction | ENTITLEMENT, TARGET_AUTHORITY | F-P1-001 | COL-02 | — | PASS |
| ODC-VAI-004 | B+ | UNCONDITIONAL | Full Control Center domains; API-first; 9-locale; Playwright AC | MASTER_ADMIN, COLLISIONS COL-05 | F-P1-006 | COL-05 | DEFERRAL-06 | PASS |
| ODC-VAI-005 | B | UNCONDITIONAL | Pricebook/Billing/Stripe canonical; Voice Usage Ledger reconcile only | COMMERCIAL, METERING, TARGET_AUTHORITY | F-P2-009 | COL-02 | DEFERRAL-05 | PASS |
| ODC-VAI-006 | C+ | UNCONDITIONAL | Master privacy/retention; org bounds; recording off default; legal review for params | COMPLIANCE, LIFECYCLE | — | COL-01 | Legal review | PASS |
| ODC-VAI-007 | B+ | UNCONDITIONAL | Tool Gateway; booking/customer/price ports; writes after certification | TOOL_GATEWAY, COLLISIONS | F-P1-002 | COL-06 | — | PASS |
| ODC-VAI-008 | B+ | UNCONDITIONAL | 9 UI locales + multilingual voice; dynamic provider capability discovery | MASTER_ADMIN, ORG_VOICE, MASTER_ADMIN §i18n | F-P1-007, P3-001 | — | Provider verify | PASS |
| ODC-VAI-COM-01 | D+ | UNCONDITIONAL | Regular EUR 0 package + configurable trial; simulation + optional PSTN | COMMERCIAL, ORG_VOICE | OR-CR-02 | — | — | PASS |
| ODC-VAI-COM-02 | D | UNCONDITIONAL | Auto eligibility; abuse prevention; no routine manual approval | COMMERCIAL, ENTITLEMENT | — | — | — | PASS |
| ODC-VAI-COM-03 | C+ | UNCONDITIONAL | Pricebook parameters; per-package trial; versioned; **no approved numbers** | COMMERCIAL | OR-CR-03 | — | — | PASS |
| ODC-VAI-COM-04 | C+ | UNCONDITIONAL | Global/org/trial budgets; atomic reservation; block at hard limits | COMMERCIAL, ENTITLEMENT §protection | — | — | — | PASS |
| ODC-VAI-COM-05 | D | UNCONDITIONAL | Multi-package; EUR 0 initial; no silent paid overage on free package | COMMERCIAL | OR-CR-01 | COL-02 | DEFERRAL-05 | PASS |
| ODC-VAI-COM-06 | D | UNCONDITIONAL | Number pricing via Pricebook; lifecycle; no hardcoded prices | COMMERCIAL, LIFECYCLE | — | — | — | PASS |
| ODC-VAI-COM-07 | B++ | UNCONDITIONAL | CC-first; canonical billing dialog; onboarding wizard; routes from code discovery | ORG_VOICE, COMMERCIAL, LIFECYCLE | X-02 | COL-01 | Route verify P2 | PASS |
| ODC-VAI-COM-08 | D | UNCONDITIONAL | Configurable suspension; preserve config/data; auto reactivation | COMMERCIAL, LIFECYCLE | — | — | — | PASS |
| ODC-VAI-COM-09 | D | UNCONDITIONAL | Second-level metering; configurable increments; no Voice billing calculator SSOT | METERING, COMMERCIAL | — | — | Provider precision | PASS |
| ODC-VAI-COM-10 | C | UNCONDITIONAL | Canonical currency/tax/Stripe; no Voice SKU authority | COMMERCIAL | — | COL-02 | DEFERRAL-05 | PASS |
| ODC-VAI-COM-11 | C+ | UNCONDITIONAL | Dual entry Pricebook + Voice Commercial tab; single SSOT | MASTER_ADMIN, COMMERCIAL | OR-CR-03 | — | — | PASS |
| ODC-VAI-COM-12 | C+ | UNCONDITIONAL | Financial analytics; estimated vs reconciled; Billing revenue only | MASTER_ADMIN, COMMERCIAL | — | — | — | PASS |
| ODC-VAI-COM-13 | C+ | UNCONDITIONAL | Voice Security & Protection Center; fail-closed; no override of hard limits | ENTITLEMENT, MASTER_ADMIN | F-P1-001 | — | — | PASS |

**Metrics:** `OWNER_DECISION_COVERAGE=21/21` · `OWNER_DECISION_SELECTION_PENDING=0` · `MODIFIED_OPTION_FIDELITY=PASS`

## P0 component baseline (unchanged counts)

`RETAIN=61` · `HARDEN=20` · `REFACTOR=6` · `CONSOLIDATE=4` · `REPLACE=2` · `RETIRE=3` · `CREATE=4` — **100/100**

**TARGET_COMPONENT_DELTA:** Owner B+ / B++ requirements refine disposition of existing Master Commercial, Protection, and CC integration components (**HARDEN/REFACTOR**) without changing inventory totals; no silent recount.
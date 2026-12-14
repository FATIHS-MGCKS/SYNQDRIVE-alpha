# Billing Dashboard KPI producer amendment — independent **FINANCIAL / KPI** review

| Field | Value |
|-------|-------|
| **Verdict** | **PASS** (post-remediation attestation @ `c235ca462`; initial review below was **HOLD**) |
| **Reviewer class** | Independent FINANCIAL / KPI (distinct from plan author, 2026-12-10 technical review, 2026-12-13 architecture/governance/security reviews) |
| **Branch reviewed** | `cursor/billing-dashboard-kpi-amendment-docs-6830` + normative consumer/producer binding on `origin/main` @ audit `eec9f7045cfd190b8270f0f19a865ce93bc96c41` |
| **Normative port** | [`billing-dashboard-kpi-port.v1.md`](../../../platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md) |
| **Operational contract SHA-256** | `e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81` |
| **KPI dictionary** | [`MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md`](../../../platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md) (P5 rows **P5-KPI-01…08**) |
| **Amendment plan** | [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](../BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) |
| **Admission record** | [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) |

## Executive summary

On **`main`**, normative `billing-dashboard-kpi-port.v1.md` includes **`getReconciliationDriftCount(asOf)`** and all eight P5 dictionary port methods; the consumer gate pins the operational SHA; the Master Dashboard financial reader maps blocked port errors to **`null` amounts/counts** and section-level **`BLOCKED_EXTERNAL`** (no KPI zero fabrication). Amendment **financial principles** (minor units, commercial filtering, LIVE/TEST separation on mixed-mode money rows, fail-closed blocking) in plan §2 are **sound**.

**HOLD** applies to **Owner admission** until billing amendment **documentation** matches the operational contract: several branch artifacts still cite the historical port pin only, mark **P5-KPI-08** as missing, or describe a drift DTO **`{ count, commercialScope }`** that **conflicts** with the normative **`{ driftCount }`** shape. Producer BILLING-KPI-PR4 must bind to the operational SHA and contract field names or financial traceability / CI integrity will diverge.

---

## P5-KPI-01…08 traceability vs normative port (`main`)

**Source of truth for this review:** `git show origin/main:architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md` and KPI dictionary P5 table.

| KPI ID | Dictionary port column | Normative method on `main` | Consumer Nest port (`main`) | Financial traceability |
|--------|------------------------|----------------------------|-----------------------------|------------------------|
| **P5-KPI-01** | `getContractedMrr` | ✅ `getContractedMrr(window)` → `{ minorUnits, currency, stripeEnvironment, commercialScope }` | ✅ | **PASS** — MRR in minor units; LIVE/TEST via `stripeEnvironment`; commercial metadata on row |
| **P5-KPI-02** | `getInvoicedRecurring` | ✅ same + `invoiceCount` | ✅ | **PASS** — dictionary `stripeMode` satisfied by `stripeEnvironment` on money KPI shape |
| **P5-KPI-03** | `getUsageEstimate` | ✅ `minorUnits` + `confidence` | ✅ | **PASS** — commercial-only filtering is producer obligation per dictionary; no mixed LIVE/TEST sum in one response row |
| **P5-KPI-04** | `getCollectedCash` | ✅ collected `minorUnits` | ✅ | **PASS** |
| **P5-KPI-05** | `getReceivables` | ✅ open balance `minorUnits` | ✅ | **PASS** |
| **P5-KPI-06** | `getCommercialClassification` | ✅ enum + platform sentinel | ✅ | **PASS** — consumer does not gate whole section on classification (per-KPI `displayState` only) |
| **P5-KPI-07** | product attribution / port | ✅ `getProductAttribution(window)` → `{ productCode, minorUnits, currency }[]` | ✅ | **PASS** — not yet in `billing_snapshot` financial section reader (MD-P5-PR5 track); port binding exists |
| **P5-KPI-08** | `getReconciliationDriftCount` | ✅ `getReconciliationDriftCount(asOf)` → **`{ driftCount }`** | ✅ | **PASS** on `main` — resolves 2026-12-10 **IF-02** at operational contract tier |

**Verified:**

```bash
sha256sum architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md
# → e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81

BILLING_DASHBOARD_KPI_GATE_MODE=consumer_prep bash backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh
# → PASS mode=consumer_prep contract=e8387693…
```

---

## FINANCIAL / KPI controls

| ID | Control | Result | Evidence |
|----|---------|--------|----------|
| **FIN-01** | **Stripe LIVE \| TEST separation** — never mix modes in one monetary aggregate | **PASS** (binding) | Dictionary § P5: separate `stripeEnvironment`; plan §2 requires per-aggregate field on monetary rows that carry mode; contract requires `stripeEnvironment` on `getContractedMrr` / `getInvoicedRecurring`; consumer `normalizeMasterDashboardStripeEnvironment` on `main` |
| **FIN-02** | **Minor units** — ISO 4217 integer minor amounts in port | **PASS** | Contract method table; plan §2 currency rule; consumer `isMasterDashboardSupportedDisplayCurrency` before surfacing values |
| **FIN-03** | **Commercial scope** — exclude sandbox/non-commercial per dictionary | **PASS** (plan) | Dictionary commercial column (e.g. MRR exclude `SANDBOX`, 02–05 commercial only, 08 commercial); plan BILLING-KPI-PR2/PR4; producer must filter in Billing SQL — **not** fabricated in Platform Admin |
| **FIN-04** | **No zero fabrication when `BLOCKED_EXTERNAL`** | **PASS** (`main` consumer) | Port returns `Result` error `BLOCKED_EXTERNAL`; blocked adapter does not return numeric zeros; `master-dashboard-financial-section.reader.ts` sets `minorUnits: null`, `driftCount: null`, `invoiceCount: null`; all KPIs blocked → section `payload: null`; dictionary rule “never zero fabrication” |
| **FIN-05** | **Reconciliation drift shape** — count only in contract | **HOLD** (plan prose) | Normative port: `{ driftCount }`; amendment plan §3.4 still documents **`{ count, commercialScope }`** — producer must not emit non-contract fields; commercial filter belongs in query semantics per dictionary “commercial” column |
| **FIN-06** | **Contract SHA pin for producer CI** | **PASS** (admission record working tree) | Admission record documents **historical** `6814dcc…` vs **operational** `e838769…`; gate `DEFAULT_PIN` matches operational; **forbidden** to implement producer against historical hash after `main` carries operational port |

---

## Documentation findings (admission-blocking for FINANCIAL reviewer)

| Finding | Severity | Detail | Required remediation |
|---------|----------|--------|------------------------|
| **FK-01** | **HIGH** | [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](../BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) §3.1 pins only **`6814dcc…`**; §3.4 marks **P5-KPI-08** ❌ missing | Align §3.1 with dual-tier pin (as admission record); set P5-KPI-08 ✅ on operational contract; BILLING-KPI-PR4 scope = **implementation only** (no bilateral “v1.1” contract gate) |
| **FK-02** | **HIGH** | [`BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md`](../../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md) still lists P5-KPI-08 ❌ and historical SHA only | Refresh handoff operational pin + resolved interface gap (note says refreshed 2026-12-13 on branch but §interface gaps still stale) |
| **FK-03** | **MEDIUM** | Plan §3.4 drift return shape vs contract | Change producer spec to **`{ driftCount }`**; document commercial org filter in implementation notes, not DTO |
| **FK-04** | **LOW** | [`BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md`](BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md) **IF-02** obsolete | Retain historically; admission package should cite this review + operational resolution |
| **FK-05** | **INFO** | Plan §2 “every monetary aggregate includes `stripeEnvironment`” vs contract rows for usage/cash/receivables | **Acceptable** if producer never merges LIVE+TEST in one computation; optional contract doc clarification — not blocking |

---

## Producer implementation status

| Item | Status |
|------|--------|
| Billing module `BillingDashboardKpiPort` producer | **Not present** on `main` / branch (expected until **`ADMITTED`**) |
| Consumer stub | **Present** on `main` — fail-closed `billingKpiBlockedExternal()` for all methods including `getReconciliationDriftCount` |
| Fabricated KPI values in production | **DENIED** — unchanged |

---

## Verdict rationale

| Tier | Verdict |
|------|---------|
| **Operational KPI traceability (`main` contract + dictionary P5-KPI-01…08)** | **PASS** |
| **Consumer fail-closed financial display (`BLOCKED_EXTERNAL`)** | **PASS** (verified against `main` reader + port types) |
| **Amendment admission package KPI/contract prose consistency** | **HOLD** until **FK-01…FK-03** remediated on branch |

**Overall: HOLD** — do not treat Owner admission as financially traceable until amendment plan and cross-workstream handoff match operational port **`e838769…`** and **P5-KPI-08** `getReconciliationDriftCount` / `{ driftCount }` binding. After doc remediation (no code required), re-run this review for **PASS**.

---

## Limitations

- Does **not** certify Billing producer calculations (BILLING-KPI-PR2…PR6 not merged).
- Does **not** authorize Stripe LIVE, production KPI values, or deploy.
- Jest financial specs on `main` not re-executed in this review environment (branch lacks `master-dashboard-read-model` tree at old `HEAD`); consumer behavior cited from `origin/main` sources.

---

## Post-remediation attestation (final certification executor, 2026-12-13)

| Check | Result |
|-------|--------|
| Branch HEAD | `c235ca462a7cf9d8fa7aa44549d14a47e45461dd` (PR #2602) |
| Plan §3.1 operational pin | `e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81` |
| Admission record operational pin | **Aligned** |
| Handoff interface gaps | **None** on operational port; P5-KPI-08 → `{ driftCount }` |
| FK-01…FK-03 | **Closed** per [`BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md`](BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md) |

**Superseding verdict: PASS** for amendment admission **documentation** financial traceability. Producer calculations remain uncertified until BILLING-KPI-PR2…PR6 after Owner **ADMITTED**.
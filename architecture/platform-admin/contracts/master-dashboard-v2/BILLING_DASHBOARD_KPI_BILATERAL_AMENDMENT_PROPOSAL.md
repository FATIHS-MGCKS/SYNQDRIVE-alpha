# Bilateral amendment proposal — BillingDashboardKpiPort v1 (Dashboard consumer)

**Status:** `OWNER_AUTHORIZED_PREP` — **OD-MD-BILLING-BILATERAL=OWNER_APPROVED** (2026-12-10). **Does not amend** admitted [`BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md`](../../../billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md). Billing workstream must produce separate reviewed contract, immutable SHA, and **its own** admission authorization before producer implementation.

## Verdict (read-only investigation @ `e7c86ae2e`)

| Question | Answer |
|----------|--------|
| Does admitted Billing P3–P7 plan obligate `BillingDashboardKpiPort` v1? | **No** — plan scopes Pricebook/Stripe/Master Admin billing UI; no dashboard KPI producer PR |
| Does current `BillingAdminService.getOverview()` satisfy dictionary? | **No** — ad hoc aggregate; not versioned port; duplicates risk (PAD-CON-007) |
| Existing canonical financial read contract? | Billing SaaS contracts under `architecture/billing-saas/contracts/` — **no** dashboard KPI port |

**Dashboard financial tracks:** `BLOCKED_EXTERNAL` until this amendment is **Owner-authorized** and producer PR merges in **Billing** workstream.

## Proposed bilateral terms

| Field | Value |
|-------|-------|
| Producer authority | Billing (SynqDrive SaaS) |
| Consumer authority | Platform Admin — `master-dashboard-read-model` |
| Producer phase / PR | **Billing plan extension** — propose `BILLING-Px-PR-DASH-KPI-01` (not in admitted Billing plan) |
| Interface | [`billing-dashboard-kpi-port.v1.md`](billing-dashboard-kpi-port.v1.md) SHA-pinned |
| KPI definitions | [`MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md`](../../plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md) P5-* rows |
| Security | Reuse Billing OWN-04 / Master IAM grants; **read-only** dashboard KPI routes require `master-billing` **read** delegate — **no MFA exemption**; MFA remains mandatory on billing **mutations** (`MASTER_BILLING` write). **Do not** widen producer port to mutation APIs |
| Consumer gate | `verify-billing-dashboard-kpi-gate.sh` (P5-PR1) checks producer admission row + contract hash |
| Acceptance | Producer integration tests + consumer port mock contract tests |
| Sequencing | Producer merged before Dashboard P5-PR2; P5-PR1 may land port **stub** + gate failing closed |

## Required Owner authorization

**OD-MD-BILLING-BILATERAL** — Owner authorized preparation of separate Billing workstream amendment (not silent plan edit). MFA exemption **rejected**; read-port access expansion **rejected**. Dashboard P5 remains **dependency-gated** until producer is certified.

## Consumer-only preparation (authorized)

Dashboard P5-PR1 may add **consumer** port interface + failing gate; **no** fabricated KPI values.

## P6-PR2 consumer amendment (Action Center commercial separation)

| Field | Value |
|-------|-------|
| Method | `getBillingIncidentProjection()` on existing port |
| Consumer | `MasterDashboardActionCenterSectionReader` via port only — **no** `BillingAdminService` in read-model |
| Behavior when `BLOCKED_EXTERNAL` | billing incident projection omitted (`null`); technical action center unaffected (**P6-SEP-01**) |
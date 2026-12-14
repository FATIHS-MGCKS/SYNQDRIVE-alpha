# BillingDashboardKpiPort v1 (normative interface)

**Version:** 1.0.0-candidate  
**Consumer:** `master-dashboard-read-model` (P5-PR1)  
**Producer:** Billing SaaS read adapter (implemented in billing module; **not** Platform Admin)

## Methods

All methods return `Promise<Result<T, BillingKpiError>>` with `BLOCKED_EXTERNAL` when billing phase gate fails.

| Method | Output |
|--------|--------|
| `getContractedMrr(window)` | `{ minorUnits, currency, stripeEnvironment, commercialScope }` |
| `getInvoicedRecurring(window)` | same shape + `invoiceCount` |
| `getUsageEstimate(window)` | estimate minor units + `confidence` |
| `getCollectedCash(window)` | collected minor units |
| `getReceivables(asOf)` | open balance minor units |
| `getReconciliationDriftCount(asOf)` | `{ driftCount }` open Stripe reconciliation drifts (maps billing overview) |
| `getCommercialClassification(orgId)` | `COMMERCIAL` \| `INTERNAL` \| `TEST` \| `UNKNOWN` — platform aggregate uses sentinel `__SYNQDRIVE_PLATFORM_AGGREGATE__` |
| `getProductAttribution(window)` | array `{ productCode, minorUnits, currency }` |
| `getBillingIncidentProjection()` | commercial attention inputs for `buildDashboardIncidents` — failed payments, reconciliation drifts, past-due subs, Stripe webhook errors, missing payment methods (**P6-PR2** / P6-SEP; commercial channel only) |

See [`../../plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md`](../../plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md) for definitions.

## Gate

`verify-billing-dashboard-kpi-gate.sh` pins SHA-256 of this file at P5 phase exit.
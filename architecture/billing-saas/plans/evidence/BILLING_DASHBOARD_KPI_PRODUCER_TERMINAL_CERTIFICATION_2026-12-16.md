# BILLING-KPI-PR6 — producer terminal certification

| Field | Value |
|-------|-------|
| **Phase** | BILLING-KPI-PR6 |
| **Admission** | [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) **`ADMITTED`** |
| **Operational port SHA** | `74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7` |
| **Producer phases merged** | BILLING-KPI-PR1…PR5 on `main` (PR5 merge completes HTTP/IAM) |
| **Certification status** | **TERMINAL_PASS** (repository CI attestation — not production deploy) |

## Certified surface

| # | Port method | Producer phase |
|---|-------------|----------------|
| 1 | `getContractedMrr` | PR2 |
| 2 | `getInvoicedRecurring` | PR2 |
| 3 | `getUsageEstimate` | PR2 |
| 4 | `getCollectedCash` | PR2 |
| 5 | `getReceivables` | PR2 |
| 6 | `getCommercialClassification` | PR2 |
| 7 | `getProductAttribution` | PR3 |
| 8 | `getReconciliationDriftCount` | PR4 |
| 9 | `getBillingIncidentProjection` | PR2 |

## Gate

```bash
BILLING_DASHBOARD_KPI_GATE_MODE=producer_required \
BILLING_KPI_PRODUCER_ADMITTED=1 \
BILLING_KPI_PRODUCER_BINDING_REQUIRED=1 \
BILLING_KPI_CONTRACT_SHA256=74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7 \
bash backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh
```

**Integrity:** `BILLING_KPI_PRODUCER_ADMITTED=1` is valid only with this artifact + merged PR1…PR6 per scope disposition §E.

## Validation bundle

```bash
cd backend && npm run test:billing:dashboard-kpi-producer
cd backend && npm run test:billing:dashboard-kpi-http-security
```

Disposable PostgreSQL: `pricebook-publish-postgres-ci.sh` (financial + gate).
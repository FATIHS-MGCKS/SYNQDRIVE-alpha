# Independent review — BILLING-KPI-PR2 financial KPI producer (P5-KPI-01…06)

| Field | Value |
|-------|-------|
| **Phase** | BILLING-KPI-PR2 |
| **Admission** | `ADMITTED` @ `018defb7859c3e607bbbda27c95a10c3c2f437d8` |
| **Operational port SHA** | `74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7` |
| **Verdict** | **PASS** (worker attestation) |

## Scope delivered

| KPI | Method | Status |
|-----|--------|--------|
| P5-KPI-01 | `getContractedMrr` | Implemented in `BillingDashboardKpiFinancialReader` |
| P5-KPI-02 | `getInvoicedRecurring` | Implemented |
| P5-KPI-03 | `getUsageEstimate` | Implemented (uninvoiced usage snapshots) |
| P5-KPI-04 | `getCollectedCash` | Implemented |
| P5-KPI-05 | `getReceivables` | Implemented |
| P5-KPI-06 | `getCommercialClassification` | Implemented + platform sentinel |
| Incident (P6-PR2) | `getBillingIncidentProjection` | Implemented (commercial-scoped counts) |
| P5-KPI-07 | `getProductAttribution` | **BLOCKED_EXTERNAL** (BILLING-KPI-PR3) |
| P5-KPI-08 | `getReconciliationDriftCount` | **BLOCKED_EXTERNAL** (BILLING-KPI-PR4) |

## Financial invariants (P5-FIN-01…06)

| Rule | Evidence |
|------|----------|
| FIN-01 Stripe LIVE \| TEST separation | Aggregates filter `stripeMode` from runtime `STRIPE_SECRET_KEY`; `stripeEnvironment` on monetary rows |
| FIN-03 Commercial scope | Sandbox org ids excluded via `billing-dashboard-kpi-commercial.ts`; `commercialScope: COMMERCIAL` on money KPIs |
| FIN-05 Drift shape | Drift count not exposed on port until PR4 (producer method remains blocked) |

## Validation

```bash
cd backend && npm run test:billing:dashboard-kpi-producer
# PostgreSQL CI (disposable DB):
cd backend && npm run test:billing:dashboard-kpi-financial:postgres
```

**OUT OF SCOPE:** Stripe LIVE, production deploy.
# Independent review — BILLING-KPI-PR3 product attribution (P5-KPI-07)

| Field | Value |
|-------|-------|
| **Phase** | BILLING-KPI-PR3 |
| **Admission** | `ADMITTED` @ `018defb7859c3e607bbbda27c95a10c3c2f437d8` |
| **Predecessor** | BILLING-KPI-PR2 merged @ `e36d6b205ddd1e5dc84fa286ce0261ba97597265` (#2717) |
| **Verdict** | **PASS** (worker attestation) |

## Scope delivered

| KPI | Method | Status |
|-----|--------|--------|
| P5-KPI-07 | `getProductAttribution(window)` | Implemented in `BillingDashboardKpiFinancialReader`; wired via `BillingDashboardKpiProducerService` |

## Rules

| Rule | Evidence |
|------|----------|
| Commercial scope | Invoice lines scoped to commercial org subscriptions (same as PR2 invoiced recurring) |
| Stripe mode | Filters `invoice.stripeMode` from runtime TEST/LIVE separation |
| Product code | Primary: `BillingCatalogProduct.key` via `subscriptionItem`; fallback `productSnapshotJson.productKey` |
| Currency | Per-row ISO currency from parent invoice |

## Validation

```bash
cd backend && npm run test:billing:dashboard-kpi-producer
cd backend && BILLING_DASHBOARD_KPI_POSTGRES_INTEGRATION=1 npm run test:billing:dashboard-kpi-financial:postgres
```

**OUT OF SCOPE:** Stripe LIVE, production deploy, `getReconciliationDriftCount` (PR4).
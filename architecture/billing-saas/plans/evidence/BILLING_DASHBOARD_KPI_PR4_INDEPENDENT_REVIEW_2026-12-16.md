# Independent review — BILLING-KPI-PR4 reconciliation drift (P5-KPI-08)

| Field | Value |
|-------|-------|
| **Phase** | BILLING-KPI-PR4 |
| **Admission** | `ADMITTED` @ `018defb7859c3e607bbbda27c95a10c3c2f437d8` |
| **Predecessor** | BILLING-KPI-PR3 merged @ `baaaf05858805c1441326418e0b7d9552de5a22f` (#2752) |
| **Verdict** | **PASS** (worker attestation) |

## Scope delivered

| KPI | Method | Status |
|-----|--------|--------|
| P5-KPI-08 | `getReconciliationDriftCount(asOf)` | Implemented in `BillingDashboardKpiFinancialReader`; wired via `BillingDashboardKpiProducerService` |

## Rules

| Rule | Evidence |
|------|----------|
| Commercial scope | Count limited to commercial org ids (sandbox replay org excluded) |
| Stripe mode | `billingReconciliationDrift.stripeMode` matches runtime TEST/LIVE separation |
| asOf | Open at `asOf`: `detectedAt <= asOf` and (`resolvedAt` null or `resolvedAt > asOf`) |
| Shape | `{ driftCount }` per `BillingDashboardReconciliationDriftKpi` |

## Validation

```bash
cd backend && npm run test:billing:dashboard-kpi-producer
cd backend && BILLING_DASHBOARD_KPI_POSTGRES_INTEGRATION=1 npm run test:billing:dashboard-kpi-financial:postgres
```

**OUT OF SCOPE:** Stripe LIVE, production deploy, HTTP read endpoints (PR5), producer certification gate (PR6).
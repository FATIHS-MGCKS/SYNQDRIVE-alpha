# SUB P1 — Organization billing & subscription portal (SUB-A09)

**Entry:** Rental Settings → `BillingTab` with `billingSubTab` navigation (`overview`, `tariff-vehicles`, `addons`, `invoices`, `payment-method`).

**Hooks:** Parallel `useBillingSubscriptionOverview`, tariff vehicles, dual invoices, payment methods on every visit (SUB-F-010).

**Active tenant components:** `TenantBilling*` stack. **Dead:** pre-Tenant `BillingStatusHero`, `BillingInvoiceSection`, etc.

`ORGANIZATION_BILLING_VERDICT`: **SLOW_RISK_UNVERIFIED**  
`ORGANIZATION_SUBSCRIPTION_VERDICT`: **INCONSISTENT_WITH_MASTER** (no shared cache; billing resolver vs ops plane)
# SUB P1 — Organization invoices & payment method UX (SUB-A10)

## Invoices

- List: `TenantInvoicesSection` ← `useBillingInvoices`.
- Detail: `TenantInvoiceDetailDrawer` → `orgInvoiceDetail`, payments, hosted/PDF actions.
- **OBS-009:** Failure chain identified in code; **runtime not reproduced** in P1 (STI mirror dependency).

`ORGANIZATION_INVOICES_VERDICT`: **UNVERIFIED_FAIL_RISK**

## Payment methods

- List/mutations: `orgPaymentMethods`, set default, detach.
- Add: **Stripe Customer Portal** only (`useBillingStripeActions`).
- `orgStripeSetupIntent`: **no UI caller** (SUB-F-022/024).

`ORGANIZATION_PAYMENT_METHOD_VERDICT`: **PARTIAL** (portal path exists; SetupIntent path unused)

## Master Admin (SUB-A08)

- Dead `BillingPaymentMethodsTab`; PM visible as status fields / audit filters only.
- Admin invoice sections use separate MA components (`BillingInvoicesSection`).

`MASTER_ADMIN_PAYMENT_METHOD_VERDICT`: **INCOMPLETE** (OBS-007)
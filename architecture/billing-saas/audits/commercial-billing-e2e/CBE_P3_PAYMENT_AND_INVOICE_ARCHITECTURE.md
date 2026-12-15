# CBE-P3 — Payment methods, invoices, and recovery

**Decision:** OD-004 (+ OD-005 for webhooks)

## Hybrid payment management

| Surface | Primary UX | Fallback |
|---------|------------|----------|
| Organization billing | Embedded SetupIntent / Payment Element | Customer Portal deep link |
| Master Admin | Initiate setup → customer handoff URL | Portal session for org customer |

STI provides: SetupIntent/create, Portal session, PM list/sync webhooks.  
SUB provides: consent copy, org context, error translation, entitlement to add PM.

## Customer identity

- One Stripe Customer per org (existing mapping); `ensureCustomer` idempotent (STI-F008).
- TEST/LIVE isolation enforced on mapping row (STI-F019).

## Invoices

- Mirror: STI ingests `invoice.*` webhooks → local read models.
- UI: SUB tenant drawers consume org-scoped APIs; PDF/hosted URL from mirror with graceful errors (OBS-009).
- No raw card data in API responses.

## Dunning & Smart Retry

- Preserve Stripe Smart Retry where subscription billing uses Stripe invoices.
- Commercial `MarkPastDue` / grace from SUB policy engine (parameters in open policy doc).
- Bridge input: payment-failed may limit productive access per approved grace policy.

## Recovery

- Webhook DLQ + authorized replay (OD-005).
- Reconciliation jobs for invoice/PM drift.
- Outbox retry for failed outbound sync.
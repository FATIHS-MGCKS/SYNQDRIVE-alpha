# STI P1 — System and data flow map

## Commercial intent → Stripe (push)

```
SUB lifecycle / price assign (TX)
  → BillingDomainEventOutbox (SUBSCRIPTION_CHANGED, …)
  → BillingStripeSyncListenerService
  → StripeSubscriptionOrchestratorService
  → Stripe API (subscription / items / coupon attach if stripeCouponId present)
```

**Verified guard:** `OrganizationProduct` assign does **not** invoke Stripe (dual plane — STI-F026 handoff to SUB).

## Stripe → local (pull)

```
Stripe Webhook POST
  → signature + livemode checks
  → StripeWebhookDispatcherService
  → domain handlers (subscription, invoice, PM, PI, …)
  → Prisma mirrors (BillingSubscription*, BillingInvoice, BillingPaymentMethod, …)
  → optional BillingDomainEventOutbox from webhook path (correlation risk STI-F003)
```

## Reconciliation loop

```
BillingReconciliationScheduler (cron)
  → BillingReconciliationService.scan
  → drift taxonomy (limited auto-fix: 2 types)
  → manual admin sync-stripe (pull-oriented)
```

## OBS-critical paths

| Flow | Entry | STI concern |
|------|-------|-------------|
| Add PM (org) | Tenant portal CTA | SetupIntent API exists but UI portal-only (OBS-010) |
| Invoices (org) | Tenant invoice APIs + mirror | Skip without local sub; missing invoice.updated (OBS-009) |
| MA PM | Master billing UI | Tab unmounted (OBS-007) |
| Status display | Webhook + mapper | cancel_at_period_end vs DB enum (OBS-001) |

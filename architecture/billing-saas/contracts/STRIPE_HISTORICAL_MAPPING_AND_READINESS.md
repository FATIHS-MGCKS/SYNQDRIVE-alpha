# F06 + F08 — Historical Stripe mappings and external readiness

## F06 — Historical mapping safety (OWN-07)

### Problem (current code non-compliance)

`scanStaleMappings` disabling mappings when `priceVersion.status=ARCHIVED` is **incompatible** with this contract. P5 MUST replace with reference-aware policy.

### Eligibility dimensions

| Concern | Rule |
|---------|------|
| **New** subscription assignment | Requires `mappingStatus` in `{SYNCED, PARITY_VERIFIED}` + version assignable + runtime mode match |
| **Existing** subscription billing continuity | Mappings **remain enabled** while any subscription item (ACTIVE, scheduled future, pending sync) references the `stripePriceId` or `price_version_id` |
| ARCHIVED local version | **does not** alone justify `DISABLED` |

### Deactivate mapping command

Preconditions (all):

1. Operator explicit command (no batch auto-disable on archive)
2. Local query: zero `billing_subscription_items` with this `price_version_id` or stripe item using mapping price
3. Zero pending scheduled items with `validFrom > now` pointing at version
4. Outbox: no undelivered `SUBSCRIPTION_CHANGED` for items still on this price
5. **Provider verification (mandatory when deactivating):** `stripe.subscriptions.list({ price })` or item enumeration via known `stripeSubscriptionId` items — if **unknown** (API down, not configured) ⇒ **fail closed** (409 `STRIPE_REFERENCE_STATE_UNKNOWN`)
6. No automatic migration/cancel of subscriptions

### New assignments vs ARCHIVED version

Forbidden. Historical mappings stay for continuity only.

## F08 — Mode, readiness, orchestrator fail-closed

### Outbox payload (catalog)

`billing.price_version.published` MUST include immutable:

- `targetStripeMode`: `TEST` | `LIVE` (from runtime at publish time)
- `stripeAccountId`: Stripe account id string from config fingerprint (not secret)
- `priceVersionId`, `priceBookId`, `transitionAt`, `idempotencyKey`

Worker MUST reject processing if `payload.targetStripeMode !== runtimeMode` (mark delivery **POISON_MODE_MISMATCH**, no silent cross-mode).

### Publication when Stripe not configured

- Internal publish **succeeds**
- Outbox row persisted with `targetStripeMode` null → delivery status `DEFERRED_NOT_CONFIGURED` (retry when configured)
- `externalChargingReadiness = NOT_READY` on read model

### TEST vs LIVE replay

Replay/backfill LIVE events requires **explicit owner-authorized procedure** `STRIPE_LIVE_RECONCILIATION` (documented runbook); never auto-promote TEST payload to LIVE worker.

### Readiness flags (read model)

| Flag | Meaning |
|------|---------|
| `INTERNAL_PUBLISHED` | version ACTIVE in DB |
| `CATALOG_SYNC_READY` | mapping SYNCED + parity verified for runtime mode |
| `SUBSCRIPTION_STRIPE_ALIGNED` | orchestrator last success for org |

### Fail-closed paths (orchestrator + auto billing)

When `CATALOG_SYNC_READY` false for assigned version:

- `syncOrganizationSubscription` MUST NOT create new Stripe charges with stale price ids
- Lifecycle auto-sync listener skips with auditable reason — not silent success

### Autonomous Stripe invoicing

Local readiness flags do **not** stop Stripe billing an already-active provider subscription. P1R protocol MUST distinguish **locally prevented** vs **provider-autonomous** invoicing (see PRODUCTION_RISK_ASSESSMENT_PROTOCOL).
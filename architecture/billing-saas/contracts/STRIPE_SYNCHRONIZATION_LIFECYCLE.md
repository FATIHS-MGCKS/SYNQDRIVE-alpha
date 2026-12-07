# Stripe synchronization lifecycle (OWN-06, OWN-07, OWN-09; closes S-2–S-9)

## Separation of concerns

| Stage | Meaning |
|-------|---------|
| Internal publish success | Version `ACTIVE`; SynqDrive billing resolver eligible |
| Catalog sync success | `BillingStripeCatalogMapping.mappingStatus = SYNCED` for runtime `stripeMode` |
| Subscription sync success | Stripe subscription items point at synced price ids |

Publishing succeeds without Stripe (internal-first). **Charging** external requires catalog + subscription readiness flags exposed to operators.

## Outbox on publish (closes S-7, OWN-09)

In **same transaction** as `PublishPriceVersion`:

- Insert `billing_domain_event_outbox` with `eventType = billing.price_version.published`
- Payload: `{ priceVersionId, priceBookId, transitionAt, tierMode, currency, idempotencyKey, targetStripeMode, stripeAccountId }` — see [STRIPE_HISTORICAL_MAPPING_AND_READINESS.md](STRIPE_HISTORICAL_MAPPING_AND_READINESS.md) (F08)
- Idempotency key: `price-version-publish:{versionId}:{publishedAt}`

Consumer: `BillingStripeCatalogSyncWorker` (new dedicated consumer or extend listener with catalog-only handler).

### Catalog worker behavior

| Step | Action |
|------|--------|
| 1 | Load version; assert ACTIVE + published |
| 2 | `assertRuntimeStripeMode` — **fail** if Stripe not configured (retry/dead-letter, not silent) |
| 3 | Build tiered Stripe Price per [STRIPE_PRICE_PARITY.md](STRIPE_PRICE_PARITY.md) |
| 4 | Upsert mapping; mark SYNCED after `prices.retrieve` verification |
| 5 | Emit audit `STRIPE_CATALOG_SYNCED` |

Retries: exponential backoff; dead-letter queue visible in Master Stripe ops tab.

**TEST/LIVE:** worker processes events only when `payload.targetStripeMode === runtimeMode` (OWN-06). Cross-mode mismatch ⇒ `POISON_MODE_MISMATCH` (no silent TEST→LIVE processing).

## UI (closes S-2, S-3, OWN-06)

- Show **Runtime mode** banner on pricing Stripe sub-tab.
- Disable/hide LIVE panel actions when runtime TEST (not merely fail on click).
- Manual mapping advanced section: disabled for DRAFT with explanation.
- Per-version sync status: `NOT_PUBLISHED | PENDING | SYNCED | FAILED | DRIFTED | PARITY_FAILED`

## Drift and stale events

| Case | Handling |
|------|----------|
| Outbox duplicate | idempotency key no-op |
| Crash after Stripe create before DB | idempotency keys on Stripe create; worker reconciles by metadata `priceVersionId` |
| Amount drift | `DRIFTED`; require new version publish (immutable Stripe price) |
| Version ARCHIVED before worker runs | worker may create/sync mapping if publish event valid; ARCHIVED status **does not** justify disable while subscriptions reference mapping (F06) |

## Stripe price deactivation (OWN-07, F06)

See [STRIPE_HISTORICAL_MAPPING_AND_READINESS.md](STRIPE_HISTORICAL_MAPPING_AND_READINESS.md).

**Forbidden:** automatic `prices.update(active:false)` on supersede publish; disabling mapping solely because local version is ARCHIVED.

**Allowed only when:** operator `DeactivateStripeCatalogMapping` + zero local refs + **mandatory** provider verification when safety depends on it; unknown provider state ⇒ fail closed.

Legacy `scan-stale` auto-disable on ARCHIVED is **disallowed** (P5 replacement).

## Subscription synchronization (S-6)

- Trigger: `SUBSCRIPTION_CHANGED` / lifecycle events with payload including `priceVersionId`
- **Not** triggered by publish alone
- Scheduled internal change: job at `effectiveAt` applies DB then enqueues subscription sync

## Configuration missing

| Case | HTTP / worker |
|------|----------------|
| No `STRIPE_SECRET_KEY` | UI show not configured; sync worker `NOT_CONFIGURED` retry |
| Mode null | treat as not configured; **do not** skip mode assert then 501 (closes S-9) |

## Observability (OWN-09)

Metrics: `billing_stripe_catalog_sync_success_total`, `_failure_total`, lag histogram from `publishedAt` → `mapping.lastVerifiedAt`.
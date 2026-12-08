# F06 + F08 — Historical Stripe mappings and external readiness

## F06 — Historical mapping safety (OWN-07)

### Problem (current code non-compliance)

`scanStaleMappings` disabling mappings when `priceVersion.status=ARCHIVED` is **incompatible** with this contract. P5 MUST replace with reference-aware policy.

### Eligibility dimensions

| Concern | Rule |
|---------|------|
| **New** subscription assignment | Requires persisted `mappingStatus=SYNCED` plus separate parity verification evidence + version assignable + runtime mode/account match |
| **Existing** subscription billing continuity | Mappings **remain enabled** while any subscription item (ACTIVE, scheduled future, pending sync) references the `stripePriceId` or `price_version_id` |
| ARCHIVED local version | **does not** alone justify `DISABLED` |

### Deactivate mapping command

Preconditions (all):

1. Operator explicit command (no batch auto-disable on archive)
2. Local query: zero direct `billing_subscriptions.price_version_id` references
3. Zero `billing_subscription_items` with this `price_version_id`, an owned
   `price_tier_id`, or a Stripe subscription item using the mapping price
4. Zero pending scheduled items/commands with `validFrom > now` pointing at version
5. Outbox: no unresolved/replayable `SUBSCRIPTION_CHANGED` parent or delivery intent for
   subscriptions/items still on this version or provider price
6. **Provider verification (mandatory when deactivating):** `stripe.subscriptions.list({ price })` or item enumeration via known `stripeSubscriptionId` items — if **unknown** (API down, not configured) ⇒ **fail closed** (409 `STRIPE_REFERENCE_STATE_UNKNOWN`)
7. No automatic migration/cancel of subscriptions

### New assignments vs ARCHIVED version

Forbidden. Historical mappings stay for continuity only.

## F08 — Mode, readiness, orchestrator fail-closed

### Immutable external target union (G05)

Every `billing.price_version.published` fact contains exactly one immutable target:

```text
externalTarget =
  { kind: "STRIPE", mode: TEST|LIVE, accountId: "acct_..." }
  | { kind: "NONE", reason:
      "STRIPE_NOT_CONFIGURED"|"STRIPE_TARGET_UNVERIFIED"|"STRIPE_CONSUMER_DISABLED" }
```

`priceVersionId`, `priceBookId`, `transitionAt` and `idempotencyKey` are also immutable. Nullable `targetStripeMode` is withdrawn.

P2 publish facts use payload v2 and always persist one branch of this union. A STRIPE branch
is allowed only when startup has verified a persisted/configured account id against the
authenticated read-only Account identity for that mode. Missing or unverified identity
produces `NONE/STRIPE_TARGET_UNVERIFIED`, never a guessed LIVE target. P5 adds
`stripe_account_id` to catalog mapping identity/uniqueness
(`priceVersionId`,`mode`,`accountId`); account rotation creates a new mapping intent and
cannot overwrite or retarget an old mapping.

A worker accepts only `kind=STRIPE` and requires both `mode === runtimeMode` and
`accountId === runtimeAccountId` verified from the authenticated Stripe account. Mismatch
⇒ poison delivery (`POISON_MODE_MISMATCH` or `POISON_ACCOUNT_MISMATCH`), never retarget.

### Publication when Stripe not configured

- Internal publish **succeeds**
- Publish fact persists `externalTarget.kind=NONE`; no Stripe consumer delivery is created
- `externalChargingReadiness = NOT_READY` on read model

### TEST vs LIVE replay

Replay/backfill requires explicit owner-authorized `STRIPE_LIVE_RECONCILIATION`. It creates a **new separately targeted delivery intent** with `{kind:STRIPE, mode, accountId}` and a new intent idempotency key. It never mutates/retargets the original NONE or TEST event.

Duplicate prevention key:

`catalog-sync:{priceVersionId}:{mode}:{accountId}:{intentRevision}`.

The delivery-intent key and account-aware mapping uniqueness are written before provider
dispatch; Stripe create uses the same stable idempotency key. Crash-after-provider-create
recovery retrieves and verifies the object by account, metadata and idempotency before
updating the same mapping—no second Price. A delayed replay for a different account/mode
cannot collide with or retarget the original intent.

### Readiness flags (read model)

| Flag | Meaning |
|------|---------|
| `INTERNAL_PUBLISHED` | version ACTIVE in DB |
| `CATALOG_SYNC_READY` | mapping SYNCED + parity verified for authenticated runtime mode **and account id** |
| `SUBSCRIPTION_STRIPE_ALIGNED` | orchestrator last success for org |

### Fail-closed paths (orchestrator + auto billing)

When `CATALOG_SYNC_READY` false for assigned version:

- `syncOrganizationSubscription` MUST NOT create new Stripe charges with stale price ids
- Lifecycle auto-sync listener skips with auditable reason — not silent success

### Autonomous Stripe invoicing

Local readiness flags do **not** stop Stripe billing an already-active provider subscription. P1R protocol MUST distinguish **locally prevented** vs **provider-autonomous** invoicing (see PRODUCTION_RISK_ASSESSMENT_PROTOCOL).
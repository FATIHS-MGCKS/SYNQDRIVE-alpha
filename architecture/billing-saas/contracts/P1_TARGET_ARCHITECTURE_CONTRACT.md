# P1 — Target architecture contract (Master Billing Pricebook & Stripe)

**Binding status:** Owner decisions OWN-01 … OWN-12 are incorporated. Conflicts with superseded docs are listed in [`../evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md`](../evidence/P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md).

**Binding scheduling decision:** `OD-SCHED-01 = SINGLE_FUTURE_PUBLISHED_VERSION_PER_PRICEBOOK`.
“Future published” means one `ACTIVE`, non-cancelled row that can still become effective;
cancelled immutable history does not count. Unlimited unpublished drafts remain allowed;
stacked future published versions are out of scope.

## 1. Owner decisions (validated)

| ID | Decision | Contract binding |
|----|----------|------------------|
| OWN-01 | Delete unused never-published drafts | Dedicated `DeleteDraftPriceVersion` command; see [DRAFT_DELETION_AND_VERSION_ALLOCATION.md](DRAFT_DELETION_AND_VERSION_ALLOCATION.md) |
| OWN-02 | Monotonic non-reusable version numbers | `billing_price_book_version_counters`; gaps allowed; never reuse — [DRAFT_DELETION_AND_VERSION_ALLOCATION.md](DRAFT_DELETION_AND_VERSION_ALLOCATION.md) |
| OWN-03 | Full VOLUME and GRADUATED Stripe price parity | Tiered Stripe Prices only; **no** flat entry-tier fallback; see [STRIPE_PRICE_PARITY.md](STRIPE_PRICE_PARITY.md) |
| OWN-04 | Preserve IAM; no implicit privilege expansion | Pricebook mutations remain `@Roles('MASTER_ADMIN')`; Stripe catalog remains `@RequireMasterBilling()`; no delegate pricebook write |
| OWN-05 | Permanent immutability of ever-published commercial content | `published_at IS NOT NULL` ⇒ commercial fields immutable; see [DATABASE_HISTORICAL_INTEGRITY.md](DATABASE_HISTORICAL_INTEGRITY.md) |
| OWN-06 | Stripe runtime-mode-aligned actions only | UI + API reject cross-mode ops with typed 409; see [STRIPE_SYNCHRONIZATION_LIFECYCLE.md](STRIPE_SYNCHRONIZATION_LIFECYCLE.md) |
| OWN-07 | No automatic Stripe price deactivation without subscription safety | Deactivate/archive Stripe Price only when mapping has zero active subscription item references **and** explicit operator command |
| OWN-08 | SynqDrive single commercial price authority | Local `BillingPriceVersion` / tiers are SSOT; Stripe is derived integration only |
| OWN-09 | Automated idempotent observable Stripe synchronization | Outbox on publish + durable workers; see [STRIPE_SYNCHRONIZATION_LIFECYCLE.md](STRIPE_SYNCHRONIZATION_LIFECYCLE.md) |
| OWN-10 | No implicit existing subscription migration on publish | Publish never updates `BillingSubscription.priceVersionId` / items |
| OWN-11 | Unified atomic draft editor | [SAVE_DRAFT_AND_DUPLICATION.md](SAVE_DRAFT_AND_DUPLICATION.md) + [FRONTEND_AND_I18N_TARGET.md](FRONTEND_AND_I18N_TARGET.md) |
| OWN-12 | Mandatory nine-locale coverage | All new/changed Master billing pricing copy in `de`,`en`,`pl`,`fr`,`cs`,`nl`,`es`,`tr`,`it` |

## 2. Canonical billing authority (OWN-08)

| Layer | Authority | Consumers |
|-------|-----------|-----------|
| Commercial price definition | `BillingPriceBook`, `BillingPriceVersion`, `BillingPriceTier`, `BillingTierMode` | Pricing resolver, simulation, invoices (`priceSnapshotJson`) |
| Version lifecycle | Commands in [PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md](PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md) | Master Admin, subscription assignment |
| Subscription commercial binding | `BillingSubscription` / `BillingSubscriptionItem.priceVersionId` | Lifecycle, orchestrator (when armed) |
| Stripe catalog projection | `BillingStripeCatalogMapping` per `(priceVersionId, stripeMode, stripeAccountId)` after P5 account-identity migration | Sync workers, orchestrator |
| Stripe charge execution | Stripe Subscription Items (`price` + `quantity`) | External billing only |

**Non-authority (operational):** `OrganizationProduct` access, Rental tariff module (`Pricing & Deposits` registry row), platform catalog admission — must not define SaaS pricebook tiers.

## 3. Persisted vs derived states

**Persisted (`BillingPriceVersion.status`):** `DRAFT` | `ACTIVE` | `ARCHIVED`.

**Derived (UI only, not stored):**

| Display | Rule |
|---------|------|
| `DRAFT` | `status = DRAFT` |
| `SCHEDULED` | sole row per book with `status = ACTIVE` AND `effectiveFrom > now()` AND `publishedAt IS NOT NULL` |
| `PUBLISHED` (current) | `status = ACTIVE` AND `effectiveFrom <= now()` AND (`effectiveTo IS NULL` OR `effectiveTo > now()`) |
| `ARCHIVED` | `status = ARCHIVED` |

## 4. State machine (summary)

See full command matrix in [PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md](PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md).

```mermaid
stateDiagram-v2
  [*] --> DRAFT: CreateDraft
  DRAFT --> DRAFT: PatchDraft / ReplaceTiers
  DRAFT --> ACTIVE: Publish
  DRAFT --> ARCHIVED: ArchiveDraft(admitted)
  DRAFT --> [*]: DeleteDraft(admitted) row removed
  ACTIVE --> ARCHIVED: SupersedeOnPublish(peer) / ArchiveDraft NEVER when sole ACTIVE
  ACTIVE --> ACTIVE: Supersede effectiveTo only (scheduled peer)
  ARCHIVED --> [*]: hard delete FORBIDDEN if published_at set
```

## 5. Time semantics (publish effective date)

| Field | Meaning |
|-------|---------|
| `effectiveFrom` (draft) | **Planned** commercial validity start; editable only in `DRAFT` |
| `publishedAt` | **Audit** instant of publish command success (set once, never cleared) |
| `effectiveFrom` (after publish) | **Authoritative** validity start; MUST equal publish request `transitionAt` when provided; else stored draft `effectiveFrom` if set; else `publishedAt` (no silent `now` override when explicit draft date exists) |
| `effectiveTo` | Validity end; set on superseded versions per PR #2543 rules |

**PUBLISH_EFFECTIVE_DATE_CONTRACT:** API `PublishPriceVersion` MUST accept optional `effectiveFrom`; server MUST persist that value as post-publish `effectiveFrom`. Frontend MUST send stored draft date by default.

## 6. Cross-cutting contracts (pointers)

| Topic | Document |
|-------|----------|
| F01 lock namespace | [LOCK_NAMESPACE_AND_SERIALIZATION.md](LOCK_NAMESPACE_AND_SERIALIZATION.md) |
| Locking, RC-8 | [TRANSACTION_LOCKING_AND_CONCURRENCY.md](TRANSACTION_LOCKING_AND_CONCURRENCY.md) |
| F02 SaveDraft | [SAVE_DRAFT_AND_DUPLICATION.md](SAVE_DRAFT_AND_DUPLICATION.md) |
| F04 references | [COMMERCIAL_REFERENCE_INTEGRITY.md](COMMERCIAL_REFERENCE_INTEGRITY.md) |
| F07 windows | [EFFECTIVE_WINDOW_AND_SCHEDULING.md](EFFECTIVE_WINDOW_AND_SCHEDULING.md) |
| F06/F08 Stripe safety | [STRIPE_HISTORICAL_MAPPING_AND_READINESS.md](STRIPE_HISTORICAL_MAPPING_AND_READINESS.md) |
| F09 phases | [CONTRACT_PHASE_DEPENDENCIES.md](CONTRACT_PHASE_DEPENDENCIES.md) |
| Draft delete, OWN-01/02 | [DRAFT_DELETION_AND_VERSION_ALLOCATION.md](DRAFT_DELETION_AND_VERSION_ALLOCATION.md) |
| Triggers OWN-05 | [DATABASE_HISTORICAL_INTEGRITY.md](DATABASE_HISTORICAL_INTEGRITY.md) |
| RC-14, S-6, OWN-10 | [SUBSCRIPTION_PRICE_ASSIGNMENT.md](SUBSCRIPTION_PRICE_ASSIGNMENT.md) |
| OWN-03 | [STRIPE_PRICE_PARITY.md](STRIPE_PRICE_PARITY.md) |
| OWN-06/07/09 | [STRIPE_SYNCHRONIZATION_LIFECYCLE.md](STRIPE_SYNCHRONIZATION_LIFECYCLE.md) |
| RC-1…7, OWN-11/12 | [FRONTEND_AND_I18N_TARGET.md](FRONTEND_AND_I18N_TARGET.md) |
| P0 closure | [P0_FINDING_RESOLUTION_MATRIX.md](P0_FINDING_RESOLUTION_MATRIX.md) |
| Phases | [IMPLEMENTATION_PHASES_P2_P7.md](IMPLEMENTATION_PHASES_P2_P7.md) |

## 7. IAM / MFA (OWN-04)

| Surface | Roles | MFA step-up |
|---------|-------|-------------|
| Pricebook CRUD, publish, archive, delete draft | `MASTER_ADMIN` | `MASTER_BILLING` |
| Stripe catalog mapping/sync | `MASTER_ADMIN` **or** active `master-billing` grant | `MASTER_BILLING` |
| Subscription price assign / schedule | `MASTER_ADMIN` or `master-billing` | `MASTER_SUBSCRIPTION` |

Delegates MUST NOT receive pricebook write via implicit JWT claims; DB grant revocation remains authoritative.

## 8. PR #2543 preservation

Implementation MUST keep:

- Migration `20261127203000` supersede `effective_to` behavior
- Serializable publish transaction + **price-book scope lock** (raw-id advisory namespace is
  canonical; P2 uses the deadline-bounded session-lock-before-BEGIN protocol; evidence text
  “FOR UPDATE” is non-binding)
- Disposable PG suite `pricebook-publish.postgres.integration.spec.ts` 7/7
- Workflow `pricebook-publish-postgres-ci.yml` unchanged until intentional gate expansion in later phase

P2 extends locking to **all** mutating commands using the same lock namespace.
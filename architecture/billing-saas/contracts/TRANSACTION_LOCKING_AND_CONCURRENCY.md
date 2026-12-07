# Transaction and locking contract (closes RC-8, RC-9, RC-10, RC-11, RC-12)

## Canonical protocol

All **mutating** pricebook commands for a given `priceBookId` MUST:

1. Open a database transaction.
2. Acquire **price-book scope lock**: `pg_advisory_xact_lock(hashtext(priceBookId))` — see [LOCK_NAMESPACE_AND_SERIALIZATION.md](LOCK_NAMESPACE_AND_SERIALIZATION.md) (F01; **no prefix**).
3. `SELECT ... FROM billing_price_versions WHERE id = ? FOR UPDATE` (version row) when a specific version is targeted.
4. Re-read `status`, `published_at`, tiers from DB.
5. Run validation on **re-read** data.
6. Apply mutation + audit (+ outbox when applicable).
7. Commit.

**Isolation level:** `Serializable` for `PublishPriceVersion`, `DeleteDraftPriceVersion`, and any command that changes ACTIVE supersede graph. `Read Committed` acceptable for pure DRAFT metadata/tier replace **only if** steps 2–5 are satisfied (prefer Serializable for all for simplicity in P2).

## Lock ordering (deadlock prevention)

1. `billing_price_books` advisory lock (by id)
2. `billing_price_versions` row `FOR UPDATE` (deterministic order: sort by `id` when multiple)
3. Child `billing_price_tiers` via version cascade only inside same tx

Subscription assignment locks **subscription** row (`FOR UPDATE` on `billing_subscriptions`) before validating price version; MUST NOT lock price book and subscription in reverse order across concurrent flows — subscription commands always lock subscription first, then validate version read-only under price-book advisory lock without mutating book.

## Optimistic concurrency (draft editor)

- Column `lock_version INT NOT NULL DEFAULT 0` on `BillingPriceVersion` (P2 migration).
- `SaveDraftPriceVersion` MUST include client `lockVersion`; success increments; mismatch ⇒ **409 `STALE_DRAFT_REVISION`** with server snapshot.
- `updatedAt`-only checks are **not** binding (F09).

## Forbidden pattern (current defect RC-8)

Validate tiers → later `$transaction` without re-validation is **prohibited**. Publish MUST load tiers inside the transaction after lock.

## HTTP 409 mapping (deterministic)

| Condition | Code | HTTP |
|-----------|------|------|
| Not DRAFT / immutable | `PRICE_VERSION_IMMUTABLE` | 409 |
| Stale lockVersion | `STALE_DRAFT_REVISION` | 409 |
| Unique version_number race | `VERSION_NUMBER_CONFLICT` | 409 |
| Concurrent publish | `CONCURRENT_PUBLISH` | 409 |
| Trigger 23506 commercial immutability | `PUBLISHED_PRICE_INTEGRITY_VIOLATION` | 409 |
| Archive/delete with references | `PRICE_VERSION_REFERENCED` | 409 |
| Tier overlap / validation | `PRICE_TIER_VALIDATION_FAILED` | 400 |
| Stripe mode mismatch | `STRIPE_CATALOG_MODE_MISMATCH` | 409 |

Prisma `P2002`, `P2034`, Postgres `23506` from triggers MUST map through a billing exception translator — **never** raw 500 for these classes (RC-9, RC-10, RC-11).

## Retry policy

| Operation | Client retry | Server |
|-----------|--------------|--------|
| 409 `CONCURRENT_PUBLISH` | yes, backoff, max 3 | idempotent publish key optional future |
| 409 `VERSION_NUMBER_CONFLICT` | yes, refresh list | server may retry allocation once inside tx |
| 409 `STALE_DRAFT_REVISION` | reload + merge | no auto retry |

## PostgreSQL concurrency evidence (mandatory before P2 exit)

Extend disposable suite `pricebook-publish.postgres.integration.spec.ts` or sibling `pricebook-concurrency.postgres.integration.spec.ts`:

| Case | Expected |
|------|----------|
| Interleaved publish + replaceTiers (RC-8) | publish rejects OR sees final tiers; never ACTIVE with invalid null price when `allowUnpriced=false` |
| Interleaved double publish | exactly one ACTIVE; other 409 |
| Concurrent createDraft | all succeed with distinct version numbers OR 409 after bounded retry |
| deleteDraft with concurrent reference attach | 409 referenced |

CI gate: add to `pricebook-publish-postgres-ci.yml` in **P2** (contract requires; not in P1 PR).
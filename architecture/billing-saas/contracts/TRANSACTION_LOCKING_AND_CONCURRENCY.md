# Transaction and locking contract (closes RC-8, RC-9, RC-10, RC-11, RC-12)

## Canonical protocol

All **mutating** pricebook commands for a given `priceBookId` MUST follow
[LOCK_NAMESPACE_AND_SERIALIZATION.md](LOCK_NAMESPACE_AND_SERIALIZATION.md):

1. On a dedicated connection acquire the session advisory lock
   `hashtext(priceBookId)` **before** `BEGIN` using deadline-bounded
   `pg_try_advisory_lock` polling.
2. Begin a fresh Serializable transaction.
3. `SELECT ... FROM billing_price_versions WHERE id = ? FOR UPDATE`.
4. Read `status`, `published_at`, tiers and references from the fresh snapshot.
5. Validate, mutate, audit and enqueue outbox atomically.
6. Commit; restart the full transaction on a serialization conflict.
7. Release the session lock in `finally`.

**Isolation level:** Serializable for every pricebook mutation in P2. Acquiring an xact advisory lock inside an already-snapshotted Serializable transaction is not the binding protocol.

## Lock ordering (deadlock prevention)

1. session-level pricebook advisory lock (by id, before transaction)
2. `billing_price_versions` row `FOR UPDATE` (deterministic order: sort by `id` when multiple)
3. Child `billing_price_tiers` via version cascade only inside same tx

Subscription/reference commands are a separate lock class: begin Serializable, lock the
subscription `FOR UPDATE`, lock the target version `FOR KEY SHARE`, then write the FK or
normalized reference. They do **not** acquire the advisory book lock. No command may hold
both a subscription row lock and the session book lock.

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
| Fresh validation finds another publish already won | `CONCURRENT_PUBLISH` | 409 |
| Exhausted 40001/40P01/P2034/lock deadline | `CONCURRENT_PRICE_BOOK_MUTATION` | 409 |
| Operator cutover barrier | `PRICEBOOK_MUTATIONS_DRAINING` + `Retry-After` | 503 |
| Trigger 23506 commercial immutability | `PUBLISHED_PRICE_INTEGRITY_VIOLATION` | 409 |
| Archive/delete with references | `PRICE_VERSION_REFERENCED` | 409 |
| Tier overlap / validation | `PRICE_TIER_VALIDATION_FAILED` | 400 |
| Stripe mode mismatch | `STRIPE_CATALOG_MODE_MISMATCH` | 409 |

Prisma `P2002`, Postgres `23506` and exhausted `P2034`/`40001`/`40P01`
MUST map through a billing exception translator — **never** raw 500 for these classes
(RC-9, RC-10, RC-11). `CONCURRENT_PUBLISH` is a semantic post-lock result, not a substitute
for the canonical exhausted-concurrency code.

## Retry policy

| Operation | Client retry | Server |
|-----------|--------------|--------|
| 409 `CONCURRENT_PRICE_BOOK_MUTATION` | no automatic retry; refresh and explicit resubmit | ≤3 total attempts / ≤750 ms |
| 409 `VERSION_NUMBER_CONFLICT` | refresh list and explicit resubmit | within same total budget |
| 409 `STALE_DRAFT_REVISION` | reload + merge; explicit resubmit | no automatic retry |

## PostgreSQL concurrency evidence (mandatory before P2 exit)

Extend disposable suite `pricebook-publish.postgres.integration.spec.ts` or sibling `pricebook-concurrency.postgres.integration.spec.ts`:

| Case | Expected |
|------|----------|
| Contended stale snapshot (G01) | old protocol reproduces stale/40001; new protocol reads winner commit |
| Interleaved publish + replaceTiers (RC-8), both orderings | publish rejects OR sees final tiers; never ACTIVE with invalid null price |
| Interleaved double publish | exactly one ACTIVE; other 409 |
| Concurrent createDraft | all succeed with distinct version numbers OR 409 after bounded retry |
| deleteDraft with concurrent reference attach, both orderings | FK/trigger or command rejects; no reference is nulled |

CI gate: add to `pricebook-publish-postgres-ci.yml` in **P2** (contract requires; not in P1 PR).
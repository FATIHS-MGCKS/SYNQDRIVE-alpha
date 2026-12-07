# F01 — Canonical advisory lock namespace and serialization (binding)

## Canonical lock (repository truth)

`PricebookService.publishVersion` (and all P2+ mutators on the same book) MUST use:

```sql
SELECT pg_advisory_xact_lock(hashtext(<priceBookId uuid string>));
```

**No key prefix.** The argument to `hashtext()` is the raw `BillingPriceBook.id` UUID string exactly as Prisma passes it today. Prior contract text mentioning `'billing_price_book:' || priceBookId` is **withdrawn** (integrity seal F01).

Changing the hash input requires an approved **lock namespace migration protocol** (dual-write lock window, mixed-replica cutover) — **not** in scope until owner-armed.

## Global lock ordering

Across all billing commands that touch both subscription and pricebook:

| Order | Resource |
|-------|----------|
| 1 | `billing_subscriptions.id` — `FOR UPDATE` (subscription commands only) |
| 2 | `pg_advisory_xact_lock(hashtext(priceBookId))` |
| 3 | `billing_price_versions.id` — `FOR UPDATE` (ascending id when multiple) |
| 4 | Child rows (tiers) mutated only via version scope |

Never acquire (2) before (1) on subscription assignment paths.

## Mixed-version rolling deployment

During deploy windows where old replicas lack new handlers but share one database:

- **Old replicas** must not bypass advisory lock if they call the same publish path (already true on `main`).
- **New replicas** MUST treat unknown DB trigger errors as 409, not 500.
- **Feature flags** for new commands (`SaveDraftPriceVersion`, `DeleteDraftPriceVersion`) MUST fail closed on old replicas (route not registered) rather than partial legacy PATCH+PUT saves once P6 ships composite API only on new routes — until full cutover, legacy routes remain wired with same lock+revision rules (F09).

## Serializable isolation and snapshots

`PublishPriceVersion`, supersede graph changes, and `DeleteDraftPriceVersion` use **`Serializable`**.

**Fact:** A transaction may observe a snapshot taken before advisory lock if isolation were misconfigured. Contract requires:

1. `BEGIN` at Serializable (or stricter).
2. Acquire advisory lock **inside** the same transaction before any version read used for validation.
3. `SELECT ... FOR UPDATE` on target version(s).
4. Re-read tiers and validate **after** lock.

Advisory lock does **not** replace Serializable anomaly handling for cross-table invariants; it serializes writers per price book.

## Restart and bounded retry

| SQLSTATE / Prisma | Action |
|-------------------|--------|
| `40001` serialization_failure | server retry whole transaction ≤ 3 with jitter 5–50ms |
| `40P01` deadlock_detected | same |
| `P2034` write conflict | map to 409 or retry per command table in TRANSACTION_LOCKING |
| Exhausted retries | 409 `CONCURRENT_PRICE_BOOK_MUTATION` |

Clients MUST NOT assume success without 2xx response body.

## Evidence (P2)

Disposable PG tests with concurrent sessions proving mutual exclusion under mixed command types (publish + save draft + delete).
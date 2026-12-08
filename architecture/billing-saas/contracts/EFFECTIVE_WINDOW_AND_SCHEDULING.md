# F07 / G02 / OD-SCHED-01 — Effective-window continuity

## Binding owner decision

`OD-SCHED-01 = SINGLE_FUTURE_PUBLISHED_VERSION_PER_PRICEBOOK`.

- Unlimited unpublished `DRAFT` rows are allowed.
- At most one ever-published, non-cancelled `ACTIVE` row with
  `effective_from > transaction_timestamp()` is allowed per pricebook.
- Stacked future published versions are **out of scope** and rejected with 409 `FUTURE_PRICE_VERSION_ALREADY_EXISTS`.

For this decision, “future published version” means an `ACTIVE`, non-cancelled row that can
still become effective. A cancelled row is retained as immutable history, is marked with
`cancelled_at`, and can never become effective again; it does not consume the one future slot.

## Terminology

| Field | Role |
|-------|------|
| `effectiveFrom` (draft) | operator intent; editable in DRAFT only |
| `publishedAt` | first successful publish instant; immutable |
| `effectiveFrom` (published) | start of commercial validity window; **immutable after publish** (F04) |
| `effectiveTo` | end of validity; set by supersede; nullable = open-ended |

**Derived SCHEDULED:** `ACTIVE` ∧ `publishedAt` set ∧ `effectiveFrom > now()`.

## Per price book invariants (at most one “current billable” pointer)

For resolver + assignable picker at `assignAt = now()`:

- At most **one** version satisfies `ACTIVE` ∧ `effectiveFrom <= now` ∧ (`effectiveTo` null ∨ `effectiveTo > now`).
- Zero or one `ACTIVE` row with `effectiveFrom > now()` is the scheduled successor.

Publishing MUST NOT create overlapping open-ended windows for the same book.

## Publish successor scenarios

Let `V_cur` = current billable ACTIVE, `V_new` = draft publishing with `transitionAt = T`.

| Case | Rule |
|------|------|
| `T <= now()` and no future row | `V_new` becomes current; close/archive prior at `T` per PR #2543 |
| `T <= now()` and one future `V_future` at `F` | atomically publish `V_new` for `[T,F)`; preserve `V_future` and its `effectiveFrom=F`; do not rewrite/cancel it |
| `T > now()` and no future row | `V_new` becomes sole scheduled successor; set current predecessor `effectiveTo=T` atomically |
| `T > now()` and a future row already exists | reject 409 `FUTURE_PRICE_VERSION_ALREADY_EXISTS`, regardless of before/after/equal timestamp |
| Equal timestamp with an existing future | reject; no version-number tie-break |
| Backdated `T` in past | allowed if `T >= publishedAt` of versions being superseded; reject if `T` before any still-referenced version’s `effectiveFrom` |

Every publish locks and validates all published windows for the book in the fresh-snapshot protocol. No unrelated future schedule is silently rewritten.

## Valid `effectiveTo` transitions

For an ever-published version, only these mutations are allowed:

1. `NULL → successor.effectiveFrom` when publishing its direct successor;
2. `scheduledBoundary → NULL` when atomically cancelling that sole scheduled successor and the row is still the authoritative predecessor;
3. `futureBoundaryA → earlier immediateBoundaryB` only when an immediate successor is inserted for `[B,A)` and the existing scheduled successor at A remains unchanged;
4. no value earlier than `effectiveFrom`; no zero/negative window; no overlap.

All other direct `effectiveTo` edits fail with 409 / SQLSTATE `23506`.

## Expired ACTIVE

If `effectiveTo <= now()` while `status=ACTIVE`: derived display **EXPIRED**; not assignable; not billable; P2 job may archive to `ARCHIVED` (metadata-only transition).

## Cancellation of scheduled version

`CancelScheduledPriceVersion` is one Serializable transaction under the pricebook lock:

1. Lock scheduled version and every published version for the book.
2. Require it is the sole future published row and has not reached `effectiveFrom`.
3. Identify the unique predecessor whose `effectiveTo` equals the scheduled boundary.
4. Re-run all direct/indirect reference checks, including future subscription items, Stripe mappings needed for continuity, pending commands and undelivered outbox delivery intents.
5. If predecessor identity or reference safety is unknown, reject 409 `SCHEDULED_PRICE_CANCELLATION_UNSAFE`.
6. Set scheduled row `status=ARCHIVED` and immutable `cancelledAt=now()`; restore predecessor
   `effectiveTo` to `NULL` in the same transaction; append audit. No external mapping is
   deactivated. P3 adds this explicit marker; `ARCHIVED` alone is never interpreted as
   “cancelled before effective.”
7. Revalidate exactly one current window and zero future windows before commit.

Cancellation never creates a gap and never rewrites an unrelated version.

## PR #2543

All existing 7 disposable PG supersede cases MUST remain PASS. New real PostgreSQL tests cover future publish rejection, immediate publish before an existing future boundary, cancellation restoration, unsafe cancellation rejection, equal timestamps, and gap/overlap trigger rejection.
# F01 / G01 / G03 — Lock namespace, fresh snapshots, cutover barrier, and conflicts

## Canonical lock (repository truth)

The lock **key namespace** remains the repository truth:

```sql
hashtext(<priceBookId uuid string>)
```

**No key prefix.** The argument is the raw `BillingPriceBook.id` UUID string exactly as Prisma passes it today. Existing replicas use `pg_advisory_xact_lock` with this key. New replicas MUST use the same key with the fresh-snapshot protocol below.

Changing the hash input requires an approved **lock namespace migration protocol** (dual-write lock window, mixed-replica cutover) — **not** in scope until owner-armed.

## Global lock ordering

There are two non-overlapping command classes; a command MUST NOT cross from one class to
the other while holding a lock:

| Class | Binding order |
|-------|---------------|
| Pricebook mutation | outside tx: bounded session book lock; then `BEGIN SERIALIZABLE`; then price versions `FOR UPDATE` in ascending id; then owned tiers |
| Subscription assignment/reference writer | `BEGIN SERIALIZABLE`; subscription `FOR UPDATE`; target price version `FOR KEY SHARE`; insert/update FK or normalized durable reference; no advisory book lock |

A row lock cannot be acquired before `BEGIN`; therefore subscription commands do **not**
combine subscription row locking with the session-level book lock. FK key locks and the
version `FOR KEY SHARE` lock serialize reference creation against draft deletion. Any future
command that genuinely needs to mutate both aggregates must be split into two idempotent
commands/outbox steps or introduce a separately reviewed ordering protocol.

## PostgreSQL Serializable snapshot fact

At `SERIALIZABLE`, the first snapshot-bearing statement fixes the transaction snapshot. If that statement is `pg_advisory_xact_lock(...)`, waiting for another writer **does not refresh the snapshot** after the lock is acquired. “Acquire xact lock, then read” is therefore insufficient under contention.

## Proven fresh-snapshot transaction protocol (P2 binding)

For every command that validates or mutates a pricebook:

1. Checkout one dedicated DB session/connection.
2. Outside any transaction, acquire the **session-level** lock through
   `pg_try_advisory_lock(hashtext($1))` polling against the command's monotonic deadline.
   A blocking `pg_advisory_lock` without a bounded `lock_timeout` is forbidden.
3. Only after acquisition returns, start `BEGIN ISOLATION LEVEL SERIALIZABLE`.
4. Read and lock authoritative rows in global order; load tiers and reference rows inside this transaction.
5. Validate from those reads; mutate version/tiers/audit/outbox atomically.
6. Commit. On `40001`, `40P01`, or Prisma `P2034`, roll back the **entire** transaction and restart at step 3 while retaining the session lock.
7. Release in `finally`: `SELECT pg_advisory_unlock(hashtext($1));`; discard the connection if release cannot be proven.

The session lock and existing xact lock conflict on the same advisory key, preserving
namespace mutual exclusion. The session lock is not a substitute for Serializable
validation. Lock polling stops when the total deadline expires and enters the same
canonical 409 exhaustion path; it never begins a transaction without owning the lock.

## Controlled mutation admission barrier (no unsafe rolling assumption)

Old replicas contain legacy edit/publish paths and cannot observe a newly introduced
application barrier. Ordinary A/B rolling overlap is therefore forbidden. The binding
first production cutover is a **full billing-pricebook mutation outage** enforced outside
the old binaries:

1. The gateway/operator barrier rejects all pricebook mutation routes with HTTP 503
   `PRICEBOOK_MUTATIONS_DRAINING` plus `Retry-After`; frontend controls become read-only.
2. Stop every old API mutator, scheduler, lifecycle listener and background worker that can
   write pricebooks, versions, tiers, counters, references or publish/sync intents.
3. Verify zero old mutation processes, zero in-flight mutation requests and zero matching
   database sessions/locks. The barrier remains closed.
4. Apply the attested schema-compatible phase migrations and start only replicas advertising
   the required mutation and event protocol versions; workers remain disabled.
5. Run exact-version smoke/concurrency checks, then open API admission. Enable each scheduler
   or worker only at its later phase gate.

Rollback after schema/trigger deployment is **forward-fix only** unless the rollback binary is proven schema-compatible. Reopening old mutation replicas is forbidden.

## Canonical bounded retry and HTTP contract (G03)

Server owns concurrency retries:

- maximum **3 total transaction attempts** (initial + at most 2 restarts);
- maximum **750 ms monotonic total server budget**, including try-lock polling, transaction
  work, restarts and jitter; each operation derives its remaining statement/lock timeout
  from that single deadline;
- exhausted `40001`, `40P01`, or `P2034` ⇒ HTTP **409** with
  `code=CONCURRENT_PRICE_BOOK_MUTATION`;
- inability to acquire the advisory lock before the same deadline ⇒ that same typed 409;
- HTTP 503 is reserved for the operator-controlled mutation outage, never deterministic
  concurrency exhaustion;
- clients MUST NOT automatically multiply retries. UI requires refresh/review/user resubmit. Durable machine commands retry only through their idempotent inbox with one configured end-to-end budget.

## Mandatory PostgreSQL evidence (P2)

Real disposable PostgreSQL tests MUST reproduce:

1. session A holds lock and commits a version/tier change while session B began Serializable before waiting — the old xact-lock protocol sees/produces stale-snapshot failure;
2. the binding session-lock-before-BEGIN protocol validates from a fresh snapshot;
3. full transaction restart after `40001`;
4. bounded try-lock contention expires inside 750 ms and returns the canonical 409;
5. both orderings for publish/save, publish/delete, and delete/reference attach;
6. gateway outage plus process drain denies API, frontend, scheduler, listener and worker
   mutation entry from every old protocol version.
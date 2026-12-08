# Change record — P2 integrity and atomicity

## BEFORE

- Pricebook mutations used independent Prisma pooled calls or an advisory xact lock after a
  Serializable transaction had already begun.
- Metadata and tiers were separate non-atomic editor calls.
- No explicit draft revision existed.
- Publish validated tiers before its transaction, omitted a publication outbox fact, and
  could rewrite all ACTIVE rows without OD-SCHED-01 continuity semantics.
- Database guards protected only a subset of ACTIVE history.

## WHY

P1 contracts OWN-01–OWN-12, F01–F10, G01–G08 and OD-SCHED-01 require one
connection-pinned fresh-snapshot authority and database-enforced ever-published commercial
immutability. P1R authorized isolated P2 development but blocked production rollout.

## CHANGE

- Added a dedicated physical PostgreSQL session authority with bounded pre-transaction
  session advisory locking, Serializable full retries and proven unlock/discard behavior.
- Added atomic SaveDraft, duplicate, locked draft allocation, archive and publish commands.
- Added revision admission (`lock_version`) and legacy 428/409 contracts.
- Added payload-v2 publication fact with P2 legacy-consumer isolation.
- Added forward-only v3 history triggers and parent commercial-field protection.
- Extended the existing PR2543 PostgreSQL gate; original seven cases remain in place.
- Added sanitized P1R baseline and versioned P2 P1R queries.

## Alternatives set aside

- Prisma interactive transaction plus an independently acquired pool lock: rejected because
  physical-session identity cannot be guaranteed.
- Blocking `pg_advisory_lock`: rejected because the 750 ms total budget would be
  unenforceable.
- Automatic current-revision lookup in legacy adapters: rejected as last-write-wins.
- Activating a payload-v2 Stripe consumer in P2: rejected; provider parity is P5.

## Expected effect

Every P2 pricebook mutation validates and writes from one fresh authoritative transaction;
draft saves and publish audit/outbox facts are atomic; direct SQL cannot mutate published
commercial history.

## Non-effects

- No frontend implementation.
- No production access, migration, repair, replay, deployment or Stripe mutation.
- No P3 counter/delete/cancellation, P4 reassignment, or P5 provider parity.

## Evidence

[`evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md)

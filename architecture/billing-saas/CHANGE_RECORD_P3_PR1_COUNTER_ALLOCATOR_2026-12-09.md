# Change record — P3-PR1 counter allocator

## BEFORE

P2 allocated draft version numbers via `MAX(version_number)+1` inside `PricebookMutationAuthorityService`.

## CHANGE

- Migration `20261209103000_billing_pricebook_p3_version_counters` with per-book counter backfill.
- Prisma model `BillingPriceBookVersionCounter`.
- Authority allocator `allocateNextVersionNumber`; `createPriceBook` seeds `next_version_number=1`.
- P3 disposable PostgreSQL suite; phase-boundary contract update; test seed counter sync helper.

## Expected effect

Monotonic counter allocation in development CI; P2 regressions preserved with synced test counters.

## Non-effects

No HTTP DELETE, FK tightening, cancellation marker, or production cutover (OD-P3-CUTOVER).
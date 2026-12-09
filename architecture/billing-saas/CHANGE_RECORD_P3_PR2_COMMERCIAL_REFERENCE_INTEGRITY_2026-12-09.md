# Change record — P3-PR2 commercial reference integrity

## BEFORE

P2 used `ON DELETE SET NULL` (or cascade on catalog mappings) for commercial price-version/tier references; unresolved outbox/command JSON refs had no normalized RESTRICT enforcement.

## CHANGE

- Migration `20261209120000_billing_pricebook_p3_commercial_reference_integrity`: `billing_price_version_guard_references`, RESTRICT FK tightening, Q07 backfill, release triggers, draft delete guard.
- Prisma model `BillingPriceVersionGuardReference` + `Restrict` on commercial relations.
- Publish outbox writer inserts `OUTBOX_PARENT` guard row in the same transaction.
- Disposable PG suite `pricebook-p3-commercial-reference.postgres.integration` (REF-SUB … REF-OUTBOX-DELIVERY).

## Expected effect

Direct SQL delete/update paths fail closed on commercial and durable references; publish facts protect versions until authoritative terminal outbox/command/delivery resolution.

## Non-effects

No HTTP DELETE route, no `cancelled_at` (P3-PR3), no subscription assignment writer changes beyond guard helpers (P4), no production cutover.
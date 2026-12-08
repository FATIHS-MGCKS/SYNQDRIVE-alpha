# P1 final contract seal B — G01–G08

| Field | Value |
|---|---|
| Operation | `SYNQDRIVE_MASTER_BILLING_PRICEBOOK_STRIPE_P1_FINAL_CONTRACT_SEAL_B` |
| PR | #2563 |
| Input head | `10c588a20100cf0f72f3dc2c1b894c9f6f9667f3` |
| Scope | Architecture contracts/evidence only |
| Production / Stripe mutation | None |

## Resolution matrix

| Finding | Resolution |
|---|---|
| G01 | Deadline-bounded session advisory lock before Serializable BEGIN; full restart; externally enforced full old-mutator outage (no unsafe rolling overlap) |
| G02 | Owner-bound single active future; explicit cancellation marker; atomic predecessor restoration; no gap/overlap |
| G03 | Exhausted lock/serialization retry canonical 409; ≤3 transaction attempts and ≤750 ms single monotonic server budget |
| G04 | RESTRICT FKs, direct/indirect tier protection, normalized command/outbox/delivery refs, direct SQL tests |
| G05 | Payload-v2 immutable target union; account+mode mapping identity; separately authorized reconciliation intent; binding P5 capability states |
| G06 | Individual RC/S/OWN/F/G/OD traceability plus clause-authorized detailed executable cases and exact-SHA evidence schema |
| G07 | Current-schema exact SQL; robust windows/tiers; coherence/durable delivery/orchestration checks; per-metric SAFE/EXPOSURE/UNKNOWN |
| G08 | Legacy adapters, mandatory revision, frontend/backend capability boundary, allocator outage, worker protocol gates, forward-fix release sequencing |

## Disposable PostgreSQL schema validation

- PostgreSQL: 16
- Repository migrations: 461 applied with the repository disposable recovery helper
- Query set: `P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql`
- Execution: PASS with `ON_ERROR_STOP=1`
- Seeded anomaly fixtures: invalid window, duplicate tier ordering, gap/unpriced tier,
  overlapping/multiple-future windows, flat mapping, DRAFT mapping, missing audit,
  dead-letter delivery and dangling durable reference were detected
- Purpose: schema/syntax and detection-behavior validation only; disposable results are not production evidence

## Stripe capability verification

- Installed SDK: `stripe` 17.7.0
- Official Stripe documentation reviewed for tiered recurring Prices, invoice previews,
  discounts/taxes, account targeting and idempotent requests.
- No provider API call or mutation was made.

## Preserved authority

OWN-01 through OWN-12 and F01 through F10 remain binding. PR #2543 seven-case PostgreSQL
regression remains mandatory.

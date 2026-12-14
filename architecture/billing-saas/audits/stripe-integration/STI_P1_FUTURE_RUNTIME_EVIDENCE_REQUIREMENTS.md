# STI P1 — Future runtime evidence requirements (plan only)

**Status:** planning artifact — **no** Stripe writes, production access, or flag changes in P1.

Preserves: `PRODUCTION_BASELINE_VERIFIED=NO`, `REAL_STRIPE_TEST_MODE_EVIDENCE_STATUS=NOT_COLLECTED_IN_P1`.

## Authorization prerequisite

Owner-authorized **REAL_STRIPE_TEST_MODE** harness with financial safety controls, isolated test orgs, and post-run cleanup attestation.

## Bounded scenarios

| # | Scenario | Evidence to capture | Closes / supports |
|---|----------|---------------------|-------------------|
| 1 | Test Mode account identity + `STRIPE_ACCOUNT_ID` mapping verify | Attested account id on mappings | STI-F005, STI-F023 |
| 2 | Isolated customer create + reuse | Customer idempotency under concurrency | STI-F008 |
| 3 | Subscription create/update via outbox push | Stripe dashboard + API read-back | STI-F002 |
| 4 | Webhook delivery for `customer.subscription.updated` | DB + outbox delivery logs | STI-F003 |
| 5 | 100% time-limited coupon create/attach (after impl) | Invoice totals $0; renewal after `validTo` | STI-F004 |
| 6 | Discount expiration → paid renewal | PaymentIntent / invoice amount > 0 | STI-F004 |
| 7 | Zero-value invoice | Mirror + hosted URL | STI-F012 |
| 8 | SetupIntent or Portal PM add | PM mirror + default flag | OBS-010 |
| 9 | `invoice.payment_failed` + Smart Retry window | Subscription status projection | STI-F016 |
| 10 | Cancel at period end vs immediate | Domain vs Stripe status | STI-F021, OBS-001 |
| 11 | Webhook replay / duplicate `event.id` | Idempotent ingest | STI-F006 |
| 12 | Reconciliation drift inject + auto-fix | Drift row + fix outcome | STI-F017 |
| 13 | TEST/LIVE isolation negative test | Reject wrong livemode | STI-F019 |
| 14 | Financial safety | No cross-org customer; cleanup script | Tenant isolation |

## Artifacts

- Sanitized webhook payload hashes, API request ids, correlation ids (no PAN/secret values).
- Separate **REAL_STRIPE_TEST_MODE** CI job or certification bundle — mocks **cannot** substitute (STI-F024).

## Out of scope for harness

F.S Mobility production org behavior (OBS pack) — requires separate Owner-authorized read-only production snapshot if ever needed.
# P4-PR2 independent review

**Reviewer:** Worker agent (self-review checklist per plan)  
**Result:** **PASS** (pending CI exact-head)

## Checklist

1. **F03** — `selectPriceVersion` uses `handlerInTransaction`; outbox enqueued inside Serializable tx before command `COMPLETED`.
2. **Idempotency** — `sub-price-version:{subscriptionId}:{itemId}:{targetVersionId}:{assignAt}` on `SUBSCRIPTION_CHANGED`.
3. **S-6 schedule** — Future `effectiveAt` creates `execute_scheduled_price_version` command; schedule path does not enqueue `billing.primary` on assignment intent.
4. **S-6 stale** — Executor marks command `FAILED` with `SCHEDULED_ASSIGNMENT_STALE`; integration test asserts zero Stripe-primary deliveries on failure path.
5. **Out of scope** — HTTP DELETE route still absent (P4-PR3).

## Notes

- `transitionSubscription` lifecycle outbox events unchanged for activate/trial; Stripe sync still via `SUBSCRIPTION_ACTIVATED` where applicable.
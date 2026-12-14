# STI P1 — Provider lifecycle matrix

| Lifecycle | Outbound (orchestrator) | Inbound (webhook) | Gaps |
|-----------|-------------------------|-------------------|------|
| Create subscription | Outbox-driven create/update | `customer.subscription.created` | Outbox aggregateId mismatch (STI-F003) |
| Update items/qty | Orchestrator item ops | `customer.subscription.updated` | Ping-pong risk after webhook (STI-F002) |
| Trial | Stripe trial fields | `trial_will_end` | Mapped via status mapper |
| Cancel / schedule | cancel_at_period_end APIs | `deleted` / updated | DB enum collapses scheduled cancel (STI-F021) |
| Reactivate | New sub after terminal | `created` after prior `deleted` | Not fully traced in P1 runtime |
| Proration | Stripe proration_behavior | Invoice webhooks | No local proration SSOT audit |
| Coupons/discounts | Attach existing `stripeCouponId` only | — | No coupon create (STI-F004) |

# STI P1 — Webhook event matrix

**Source:** `backend/src/modules/billing/domain/stripe-webhook-matrix.ts`
**Types discovered:** 23 (CBE P0 cited 24 — **off by one**)

| Event type | Handler path | Persistence | Notes |
|------------|--------------|-------------|-------|
| `customer.subscription.created` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Subscription projection + optional outbox side effects |
| `customer.subscription.updated` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Subscription projection + optional outbox side effects |
| `customer.subscription.deleted` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Subscription projection + optional outbox side effects |
| `customer.subscription.trial_will_end` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Subscription projection + optional outbox side effects |
| `invoice.created` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `invoice.finalized` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `invoice.paid` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `invoice.payment_failed` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `invoice.voided` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `invoice.marked_uncollectible` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Invoice mirror service |
| `payment_intent.succeeded` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `payment_intent.payment_failed` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `setup_intent.succeeded` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `setup_intent.setup_failed` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `payment_method.attached` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | PM mirror; requires org resolution |
| `payment_method.detached` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | PM mirror; requires org resolution |
| `payment_method.updated` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | PM mirror; requires org resolution |
| `payment_method.automatically_updated` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | PM mirror; requires org resolution |
| `charge.refunded` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `credit_note.created` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `charge.dispute.created` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `charge.dispute.closed` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |
| `customer.updated` | `StripeWebhookDispatcherService` | `StripeWebhookEvent` row | Dispatcher routed |

**Unsupported / orphan:** `invoice.updated` commonly expected for PDF URL refresh — **missing**. `StripeWebhookProcessorService` exists as stub — no replay queue consumer.
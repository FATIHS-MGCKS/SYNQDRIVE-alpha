# SUB P1 — Lifecycle transition matrix

Authoritative edges: `SUBSCRIPTION_LIFECYCLE_TRANSITIONS` / `assertTransitionAllowed` in `subscription-lifecycle.ts`. Enforcement: `SubscriptionLifecycleService.transitionSubscription`.

## Master HTTP ↔ lifecycle (canonical)

| Transition | From → To | HTTP (under `admin/billing/organizations/:orgId/subscription`) | Command type |
|------------|-----------|----------------------------------------------------------------|--------------|
| Draft | — → DRAFT | POST `.../draft` | MASTER_SUBSCRIPTION_DRAFT |
| Trial | DRAFT → TRIALING | POST `.../trial` | CONFIGURE_TRIAL |
| Activate | DRAFT/TRIALING → ACTIVE | POST `.../activate` | ACTIVATE |
| Pause | ACTIVE/PAST_DUE → PAUSED | POST `.../pause` | PAUSE |
| Reactivate | PAUSED/PAST_DUE → ACTIVE | POST `.../reactivate` | REACTIVATE |
| Schedule cancel | ACTIVE/PAST_DUE → CANCEL_SCHEDULED | POST `.../schedule-cancel` | SCHEDULE_CANCEL |
| Revoke cancel | CANCEL_SCHEDULED → ACTIVE | POST `.../revoke-cancel` | REACTIVATE |
| Assign rental/fleet | (items) | POST `.../assign-rental`, `assign-fleet` | ASSIGN_* |
| Price version | (pointers) | PATCH `.../price-version` | SELECT_PRICE_VERSION |
| Tariff / scheduled price | (scheduled items) | POST schedule-* | SCHEDULE_* |

## Non-transition mutations

Discount add/update/end (command-wrapped, no FSM). Billing anchor change. Scheduled price executor worker.

## Bypass paths (no `assertTransitionAllowed`)

| Path | Risk |
|------|------|
| `POST /billing/subscriptions` | Creates ACTIVE immediately (SUB-F-005) |
| Stripe webhook apply | Maps Stripe status → Prisma (SUB-F-006) |
| Stripe customer bootstrap creates | Default ACTIVE rows |

## Gaps

| Gap | Finding |
|-----|---------|
| `markPastDue`, `cancelImmediately` | No Master HTTP (SUB-F-011) |
| CANCEL_SCHEDULED → CANCELLED | Matrix allows; no Master finalize (SUB-F-012) |
| INCOMPLETE recovery | Matrix allows; limited HTTP |

`SUBSCRIPTION_LIFECYCLE_VERDICT`: **PARTIAL** — canonical Master API is coherent; parallel writers undermine SSOT.
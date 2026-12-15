# CBE-P3 — Exclusive implementation ownership

**Rule:** Exactly **one** workstream **implements** each shared artifact. The peer provides **contract review + acceptance evidence** (CAT-* tests), not a parallel copy.

## Shared Nest / backend artifacts

| Artifact / file area | Implementer | Reviewer | Notes |
|----------------------|-------------|----------|-------|
| `LifecycleCommandRequest` types + validation | **SUB** (`billing/lifecycle/commands/ingress`) | STI | STI calls HTTP/internal port only |
| `StripeWebhookLifecycleAdapter` | **STI** (`billing/stripe/webhook-lifecycle-adapter`) | SUB | No subscription Prisma writes |
| `SubscriptionChangedOutbox` emission | **SUB** | STI | aggregateId contract |
| `BillingStripeSyncListener` | **STI** | SUB | Consumes outbox only |
| `DiscountProjectionCommand` + handler | **SUB** emits; **STI** executes Stripe | Cross-review both | |
| `StripeDiscountProjectionService` | **STI** | SUB | |
| Invoice / PM mirror tables + ingest | **STI** | SUB | SUB owns read controllers |
| `EntitlementBridgeService` | **SUB** | Products | Guards consume API |
| Tenant/Master billing UI | **SUB** (`frontend` master/rental billing) | STI for API | |
| SetupIntent / Portal routes | **STI** | SUB | |
| Contract JSON Schema + generated types export | **SUB** owns package barrel `contracts/cbe` generation job | STI | Single export path |

## Platform integration ownership

| Authority | Integration owner | Billing role |
|-----------|-------------------|--------------|
| **Products** | Products module | Bridge consumption in guards |
| **IAM** | Users & Invites | Slug definitions; billing enforces |
| **Pricebook** | Pricebook mutation authority | SUB assign; STI sync trigger |
| **Billing infra** | Billing platform | Outbox, workers, queues — SUB emits, STI consumes stripe queue |

## Shared foundation completion gate (`CBE-GATE-SF1`)

Dependent STI-P2 / SUB-P2 phases **must not** start implementation slices until:

| # | Criterion | Evidence |
|---|-----------|----------|
| SF1-1 | `cbe.lifecycle-command.v1` + `cbe.outbox.subscription-changed.v1` sealed in `contracts/cbe/` | Merged PR + CAT-01/02 green |
| SF1-2 | Exclusive ownership table acknowledged in STI + SUB master plans | Handoff checklist |
| SF1-3 | Webhook adapter → lifecycle ingress wired with **no** direct subscription writes | Architecture conformance review |
| SF1-4 | Outbox `aggregateId` fix deployed **or** feature-flagged migration path documented | SUB release note |

**Does not require:** OPD-04 production catalog flag, production deploy, or Stripe writes beyond approved Test Mode planning.

**SHARED_FOUNDATION_GATE_DEFINED:** YES  
**EXCLUSIVE_COMPONENT_OWNERSHIP_DEFINED:** YES
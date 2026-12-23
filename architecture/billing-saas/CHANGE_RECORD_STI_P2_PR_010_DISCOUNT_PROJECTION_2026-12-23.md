# STI-P2-PR-010 — Discount projection with provider financial safety (STI-F004)

**Date:** 2026-12-23  
**Phase:** PH-3-DISC  
**Baseline:** `main` @ `e7a321698e6521ef8b9c4d69248523f70439ca5a` (SUB-P2-PR-029 merged)  
**Predicates:** Owner Plan Admission EFFECTIVE; **CBE-GATE-SF1** certified; **MILESTONE-SUB-DISCOUNT-COMMAND** on main

## Finding

| ID | Change |
|----|--------|
| STI-F004 | Mapping-driven Stripe discount projection from `cbe.discount-projection.v1` outbox commands; OPD-03 fail-closed; `pause_collection` financial safety |

## Scope (files)

| File | Role |
|------|------|
| `backend/src/modules/billing/stripe/discount-projection/**` | OPD-03 mapping registry, intent hash, financial safety, `StripeDiscountProjectionService` |
| `billing-stripe-discount-projection-outbox.processor.service.ts` | Outbox consumer `billing.sti.discount_projection` |
| `billing-stripe-discount-projection-outbox.worker.service.ts` | Scheduled worker (leader-gated) |
| `domain/stripe-subscription-orchestrator.ts` | Projection metadata keys; orchestrator reads mirrored `stripeCouponId` only |
| `stripe-subscription-orchestrator.service.ts` | Documented mirror-only discount resolution |
| `backend/.env.example` | `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` documented (default off) |

**Excluded:** commercial discount SSOT, SUB discount intent store (no edits).

## Runtime flags

| Env | Default | Role |
|-----|---------|------|
| `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` | **off** | STI executes projection + optional `pause_collection` |
| `DISCOUNT_PROJECTION_COMMAND_EMIT` | off (SUB-P2-PR-029) | SUB command producer |

CAT-03 financial activation remains gated until this PR is merged with acceptance evidence; flags stay off in production until separate owner activation.

## Acceptance (mocked / unit)

- **ACC-CAT-03** — `sti-acc-cat-03-discount-projection.acceptance.spec.ts`
- **ACC-F004-FAILSAFE** — `discount-projection-financial-safety.spec.ts` + fail-closed mapping path
- **ACC-JA-STI-01** — 100% coupon + attach (mocked Stripe port)
- **ACC-JA-STI-02** — EXPIRE clears subscription discounts (mocked)
- **ACC-JA-STI-09** — OPD-03 unsupported scope fail-closed + pause (mocked)

Genuine Stripe Test Mode certification: **SEPARATE_OWNER_AUTHORIZATION** (STI-P2-PR-024 harness).

## Security

- Tenant scope: subscription `organizationId` must match command
- No cross-org Stripe writes; coupon mirror updates scoped by `billingDiscountId`
- IAM unchanged (worker-only; no new tenant HTTP routes)

## SUB peer sign-off

Required before merge per `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md`.

## P4 remediation — independent security review (token `17a5c4ebbaba475e99ba76b26dae3bb7`, HEAD `1d93865e`)

- **Finding 1:** `applyFinancialSafety` resolves default Stripe port when none is injected; mapping-failure path passes resolved port. Processor integration test asserts `pauseSubscriptionCollection` without injected port.
- **Finding 2:** `failPermanent` no longer sets `pausedCollection` from fail-safe alone; tenant-scope failures with known `stripeSubscriptionId` use `applyFinancialSafety` with actual pause outcome.

## Rollback

Unset `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED`; outbox deliveries remain pending. SUB emit flag independent.

## Prohibitions respected

No commercial SSOT edits; no Stripe test/live mutations in CI; no production deploy; no financial activation arming.
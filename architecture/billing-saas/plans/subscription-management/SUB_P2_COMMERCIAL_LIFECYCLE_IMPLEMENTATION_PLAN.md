# SUB-P2 — Commercial lifecycle implementation plan

**Authority:** OD-CBE-P2-005 (canonical lifecycle authority).  
**Primary PRs:** SUB-P2-PR-002, PR-003 (+ STI-P2-PR-003 peer).

## Command inventory (target)

| Command | Preconditions | Subscription effects | Outbox |
|---------|---------------|----------------------|--------|
| `CREATE_DRAFT` | Org scoped; pricebook snapshot ref | `DRAFT` contract row | Optional audit |
| `ACTIVATE` | Valid draft; payment policy satisfied | `ACTIVE`; period start | `subscription-changed` |
| `SCHEDULE_CANCEL` | Active | `cancel_at_period_end` | Emit |
| `REVOKE_IMMEDIATE` | Policy / IAM | Terminal cancel | Emit + bridge |
| `CHANGE_PLAN` | Active; new price snapshot | Pointer + snapshot | Emit |
| `APPLY_DISCOUNT` | Master IAM | Local discount row | Emit + projection cmd |
| `INGRESS_STRIPE_MIRROR` | STI adapter only | Idempotent mirror apply | Emit when diff |

## Retire bypass paths (PR-003)

- Remove / guard `billing.controller` legacy subscription create that bypasses lifecycle service.
- Block `applyStripeSubscription` direct writes; all Stripe subscription state arrives via STI adapter → ingress commands.

## State machine alignment

Normative FSM: `architecture/billing-saas/audits/subscription-management/SUB_P1_LIFECYCLE_STATE_MACHINE_AUDIT.md`.  
Gaps F-005, F-011, F-012 closed via ingress validation (stale command rejection, lockVersion, idempotency keys).

## Acceptance

- UR-003 lifecycle command authority  
- CAT-02 command result contract  
- SC-09, SC-10, SC-11 scenario paths in `SUB_P2_TEST_AND_ACCEPTANCE_MATRIX.md`
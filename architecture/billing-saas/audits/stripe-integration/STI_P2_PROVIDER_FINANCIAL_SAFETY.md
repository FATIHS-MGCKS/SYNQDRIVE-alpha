# STI-P2 — Provider financial safety (discount projection failures)

**Package:** MP-F03  
**Authority:** OD-CBE-P2-003, OPD-03  
**Finding:** STI-F004  
**Implementation PR:** STI-P2-PR-010 (with SUB peer controls)

**Runtime (merged when STI-P2-PR-010 lands):** `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` default **off**; consumer id `billing.sti.discount_projection`; enforceable controls implemented in `backend/src/modules/billing/stripe/discount-projection/` (`pause_collection` with `keep_as_draft`, explicit `DiscountProjectionStatus`, at-risk window policy).

## Problem statement

SUB hold plus Stripe **invoice preview** does **not** prevent Stripe from independently finalizing or attempting collection on a renewal invoice. STI must define **enforceable provider-side** controls verified against Stripe API capabilities.

## Verified Stripe mechanisms (planning-time architecture — confirm in Test Mode before prod)

| Mechanism | Role | Prerequisite |
|-----------|------|--------------|
| `subscription.pause_collection` (`behavior`: `keep_as_draft` or `void`) | Block automatic collection while commercial discount state unresolved | Subscription exists; API version pin |
| `collection_method` + `days_until_due` | Delay collection / manual invoice path where product policy allows | Account capabilities |
| Open invoice **void** / **mark_uncollectible** | Remediate wrong-amount draft/open invoices before payment | Invoice not paid |
| **Coupon/discount** attach before `current_period_end` | Correct $0 or reduced renewal | Mapping supported per OPD-03 |
| `billing_cycle_anchor` / schedule updates | Controlled shift when sync missed deadline (SUB-authorized only) | Not used to hide failures |

**Not sufficient alone:** local `projectionStatus=FAILED` flag; preview-only verification; assuming webhooks always arrive before finalization.

## Pre-renewal synchronization deadlines

| Phase | Deadline (configurable) | STI action | SUB action |
|-------|-------------------------|------------|------------|
| Steady state | Before `T-72h` to period end | Project discount; verify Stripe subscription discounts match hash | Emit discount command with `revision` |
| At-risk | `T-24h` … `T-1h` | Escalate metric; optional `pause_collection` if hash mismatch | Block commercial renewal approval if unresolved |
| Period roll | `T-0` | If mismatch: **pause_collection** + alert; no silent full-price renewal | Grace / comms per OPD-01 |

## Failure states (explicit)

| State | Meaning | Collection posture |
|-------|---------|-------------------|
| `PROJECTED_OK` | Stripe matches SUB intent hash | Normal collection |
| `PROJECTED_PENDING` | In-flight idempotent write | Pause or defer per policy |
| `PROJECTED_FAILED_TRANSIENT` | Stripe API transient | Retry with backoff; pause if inside at-risk window |
| `PROJECTED_FAILED_PERMANENT` | Unsupported mapping (OPD-03) | Fail closed; pause_collection; SUB notified |
| `RECOVERY_IN_PROGRESS` | Void/credit/compensation running | pause_collection until `PROJECTED_OK` |

## Already-created / finalized / attempted invoices

1. **Draft / open:** void or replace line items via Stripe API (authorized STI job); never delete local-only.
2. **Finalized unpaid:** void if account rules allow; else credit note + SUB commercial decision.
3. **Paid wrong amount:** **compensating** credit note or refund path (Owner finance escalation); block repeat until hash OK.

## Restoration of normal collection

Resume only when:

- Stripe subscription discount hash matches SUB `revision`, and
- No open invoices with wrong totals (reconciliation job), and
- SUB clears commercial hold if one was set.

Clear `pause_collection` in same idempotent command.

## Retry and reconciliation

- Projection worker: exponential backoff; DLQ after N attempts; no unbounded silent retry.
- Nightly reconciliation: compare SUB intent table ↔ Stripe coupon/discount objects.
- On mismatch entering at-risk window: transition to `PROJECTED_FAILED_*` and pause.

## Scenarios (acceptance / Test Mode)

| Scenario | Evidence ID |
|----------|-------------|
| Create subscription with 100% discount | ACC-JA-STI-01 / ACC-CAT-03 |
| Modify discount retaining same `ends_at` (idempotency) | ACC-F004-IDEMPOTENT-ENDS |
| Remove discount before renewal | ACC-F004-REMOVE |
| Expiry → paid renewal path (controlled) | ACC-JA-STI-02 |
| Simulated projection failure at T-24h | ACC-F004-FAILSAFE-PAUSE |
| Open wrong invoice void before pay | ACC-F004-VOID-OPEN |

**Genuine Stripe Test Mode** required for certification (PR-024 execution — separate Owner auth).

## Bounded blocker (if Stripe account cannot pause_collection on prod)

Record **BLK-DISC-STRIPE-LIMIT** before PR-010 implementation merge if Test Mode proves account restriction. Mitigation: manual invoice + `collection_method=send_invoice` under SUB policy — **not** silent card charge.

## SUB peer dependency

SUB must not mark commercial period **renewal-approved** while STI reports `PROJECTED_FAILED_*` inside at-risk window. Documented in `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md`.
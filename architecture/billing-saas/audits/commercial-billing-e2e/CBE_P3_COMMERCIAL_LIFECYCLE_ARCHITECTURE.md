# CBE-P3 — Commercial lifecycle architecture

**Decision:** OD-005 — canonical lifecycle authority

## SSOT

`SubscriptionLifecycleService` (SUB) is the **only** writer of commercial subscription state transitions.

## Command model

- Explicit commands: `Activate`, `ScheduleCancel`, `RevokeCancel`, `CancelImmediately`, `MarkPastDue`, `Suspend`, `Resume`, `ApplyDiscount`, `ChangePrice`, etc.
- Each command: idempotency key, org scope, audit actor, precondition checks, outbox emission in **same transaction**.

## Webhook adapter (STI-owned implementation, SUB-owned semantics)

```
Stripe Event → validate → map to LifecycleCommand DTO → SUB command handler → outbox → optional STI outbound sync
```

- **Forbidden:** Webhook handlers patching `BillingSubscription` Prisma directly.
- **Stripe financial facts** stored in provider mirror tables updated **after** lifecycle accepts command or via read-only enrichment.

## Identifier integrity

- Outbox `aggregateId` = local subscription UUID (fixes STI-F003).
- Stripe `sub_*` stored on subscription row; used only in adapter mapping layer.

## Feedback loop prevention

- Event origin marker: `WEBHOOK | OUTBOUND_SYNC | LIFECYCLE`.
- Skip outbound push when change originated from webhook-applied command within dedup window.

## Failure boundaries

- Command validation failure → no partial DB write; return structured error to adapter.
- Adapter DLQ for unmappable events; replay requires authorized tooling.
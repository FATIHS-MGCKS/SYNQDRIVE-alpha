# MOI — Merge controller state machine (target)

```
                    ┌─────────────┐
                    │  INACTIVE   │◄── Kill switch / Legacy mode
                    └──────┬──────┘
                           │ Owner activate Normal
                           ▼
                    ┌─────────────┐
               ┌───►│    IDLE     │◄───┐
               │    └──────┬──────┘    │
               │           │ dequeue   │ recovery
               │           ▼           │
               │    ┌─────────────┐    │
               │    │ ACQUIRE_LEASE│───┘ fail/retry
               │    └──────┬──────┘
               │           │
               │           ▼
               │    ┌─────────────┐
               │    │ CERTIFY_HEAD│
               │    └──────┬──────┘
               │           │ fail → RELEASE / HOLD
               │           ▼
               │    ┌─────────────┐
               │    │ BUILD_INT   │
               │    └──────┬──────┘
               │           ▼
               │    ┌─────────────┐
               │    │ INT_CI_RUN  │
               │    └──────┬──────┘
               │           ▼
               │    ┌─────────────┐
               │    │ MERGE_EXEC  │── crash → RECONCILE on boot
               │    └──────┬──────┘
               │           ▼
               │    ┌─────────────┐
               └────│ POST_MERGE  │
                    │ ledger+deq  │
                    └─────────────┘
```

**Invariant:** At most one state ∈ {`ACQUIRE_LEASE`…`MERGE_EXEC`} globally in Normal Mode.
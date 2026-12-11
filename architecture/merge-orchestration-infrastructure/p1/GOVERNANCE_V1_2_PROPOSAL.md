# Coordinator Governance V1.2 — additive proposal (NOT ACTIVE)

**Activation:** forbidden in P1/P2 per operation boundary.

## Additions over V1.1

1. **MOI admission hook** — plan merge intent registered before autonomous Coordinator merge on `main`.
2. **Mode awareness** — Coordinator reads `MOI_MODE`; fails closed if Normal Mode and bypass attempted.
3. **Ledger event obligation** — workstreams emit moi.ledger.event.v1 on milestones.
4. **Conflict recovery** — MOI controller notified on governance refresh merges (read-only notify).

Preserves: admitted plan SHAs, Owner decisions, certification evidence, autonomous merge **only** in Legacy/authorized plans.
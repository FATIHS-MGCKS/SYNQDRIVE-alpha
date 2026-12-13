# VAI P2 — Autonomous execution contract (inactive)

**Status:** **INACTIVE** until `VAI-OD-PLAN-ADMIT` pins plan SHA.

## Coordinator duties (when active)

- Execute admitted subphases per [`PHASE_EXECUTION_MATRIX.md`](PHASE_EXECUTION_MATRIX.md) (autonomy: **22** `AUTO`, **23** `AUTO+GATE`, **5** `OWNER` — matrix-derived; phases **A–I** in scope; **J** Owner-only).
- Specialized subagent orchestration; model escalation; autonomous engineering/test-failure remediation.
- Independent review and exact-head certification per admitted subphase.
- Autonomous PR preparation and merge through applicable **MOI** governance; latest-main reconciliation.
- Dependency-aware parallel execution; automatic selection of next eligible admitted subphase.
- Maintain VAI + platform progress ledger append-only rows; safe pause/resume (blocked subphase blocks dependents only).
- Integrate with **MOI** governance (exact-head CI, no competing merge orchestrator).
- Independent review subagent per phase certification where matrix requires.

## Autonomous merge (future)

Permitted only for subphases classified **AUTO** or **AUTO+GATE** after:

1. Exact-head P2B.5 green; plus Voice workflow when **A-05** complete (Voice CI not required for plan admission).
2. Independent review PASS for subphase.
3. Hard gates satisfied (RO-VAI, deferrals).
4. MOI policy allows autonomous merge for admitted plan scope.

**Never autonomous:** **OWNER** class subphases (J-*), DSRG deploy, live provider, PSTN, production DB migration, Stripe live, gate waivers.

## Pause/resume

Blocked subphase blocks dependents only; parallel tracks continue per dependency graph.

## Plan amendment

Requires new Owner decision + new pinned SHA; phase IDs immutable.
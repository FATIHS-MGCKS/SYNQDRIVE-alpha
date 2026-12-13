# VAI P2 — Autonomous execution contract (inactive)

**Status:** **INACTIVE** until `VAI-OD-PLAN-ADMIT` pins plan SHA.

## Coordinator duties (when active)

- Execute admitted subphases per [`PHASE_EXECUTION_MATRIX.md`](PHASE_EXECUTION_MATRIX.md) (autonomy: **24** `AUTO`, **21** `AUTO+GATE`, **5** `OWNER` — matrix-derived).
- Integrate with **MOI** governance (exact-head CI, no competing merge orchestrator).
- Maintain VAI + platform ledger append-only rows.
- Escalate to stronger models for cross-cutting failures per Coordinator §23.
- Independent review subagent per phase certification where matrix requires.

## Autonomous merge (future)

Permitted only for subphases classified **AUTO** or **AUTO+GATE** after:

1. Exact-head P2B.5 + Voice workflow green.
2. Independent review PASS for subphase.
3. Hard gates satisfied (RO-VAI, deferrals).
4. MOI policy allows autonomous merge for admitted plan scope.

**Never autonomous:** **OWNER** class subphases (J-*), DSRG deploy, live provider, PSTN, production DB migration, Stripe live, gate waivers.

## Pause/resume

Blocked subphase blocks dependents only; parallel tracks continue per dependency graph.

## Plan amendment

Requires new Owner decision + new pinned SHA; phase IDs immutable.
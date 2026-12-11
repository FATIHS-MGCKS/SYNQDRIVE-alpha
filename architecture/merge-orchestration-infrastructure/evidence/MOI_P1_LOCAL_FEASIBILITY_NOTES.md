# MOI P1 — Local non-persistent feasibility notes

**Scope:** Mock/simulation only — **not** live GitHub enforcement proof.

## 1. Lease exclusivity (Python in-memory)

Executed 2026-12-11 on agent VM:

```
lease_sim_ok [1, False, False] rev 1
```

Three concurrent `try_acquire` calls: exactly one succeeds when lease held; models `controller.json` revision fencing.

## 2. Deterministic ledger ordering (conceptual)

Sort key `(occurred_at, workstream_id, event_id)` — verified by manual fixture sort (no committed script in P1).

## 3. Git tree equivalence

Local `git diff-tree` pattern documented in integration contract — standard Git capability (`LOCAL_FEASIBILITY_PROVEN` for algorithm; live API in P6).

## 4. Explicit non-proofs

- Ruleset merge denial for `cursor[bot]` — requires Owner ruleset + **IMPLEMENTATION_TEST_REQUIRED**
- GitHub Actions concurrency as FIFO queue — **rejected** (documented non-durable)
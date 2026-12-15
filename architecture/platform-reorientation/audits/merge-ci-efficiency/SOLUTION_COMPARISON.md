# Solution comparison — options A–E

Maps to governance sections **§6–§10** themes in MOI Lite simplification review (ledger, CI efficiency, native queue, effort) adapted to **post-MOI-retirement** reality. **No new MOI/orchestrator/DB service.** Reuses existing scripts/validators.

| Option | Summary | Resolves | CI impact | Merge conflict impact | Risk | New infrastructure |
|--------|---------|----------|-----------|-------------------------|------|-------------------|
| **A — Status quo (current)** | Coordinator V1.2 + manual merge + decentralized ledger fragments + full PR CI fan-out | — | Baseline ~33 workflows/impl push | HIGH on `PROGRESS_LEDGER` (class D) | Operational drag, queue latency | **None** |
| **B — Docs-only fast path (Coordinator §29)** | Path-filter P2B.5 / gate matrix for docs-only globs; keep exact-HEAD on impl | RC-03 doc-heavy runs | **Medium reduction** on docs PRs | Unchanged | Under-certify docs if globs too broad | Workflow edits only |
| **C — Ledger discipline enforcement (LITE-01 strict)** | Prohibit frozen-snapshot edits in feature PRs; fragments + render only; optional CI deny hand-edits | RC-01, RC-09 | Small (+ledger validate) | **Large reduction** on D hotspots | Agent training / review | Existing `moi-ledger-validate` |
| **D — Actions integration mutex (`queue: max`)** | One concurrent merge/integration lane; no MOI App | RC-06 parallel merge races | Reduces parallel duplicate CI across PRs | Does not fix file hotspots | Queue >100 cancel policy needed | Workflow-only (Lite §3) |
| **E — GitHub merge queue + auto-merge** | Native merge queue when eligible; auto-merge when green | RC-07 green-unmerged | Re-runs on merge group | Serializes merges | **Plan eligibility UNKNOWN** | GitHub feature flags |

## Scoring (qualitative — not weighted)

| Criterion | A | B | C | D | E |
|-----------|---|---|---|---|---|
| Conflict reduction | ○ | ○ | ●●● | ○ | ○ |
| CI minutes / PR | ○ | ●● | ○ | ●● | ○ |
| Exact-HEAD fidelity | ●●● | ●● | ●●● | ●●● | ●●● |
| Implementation effort | — | ●● | ●● | ●●● | ● (if eligible) |
| Aligns with MOI retirement | ●●● | ●●● | ●●● | ●● | ●● |

## Recommended package (audit opinion — Owner decision required)

**Near-term (P0):** **C** + targeted **B** — fix #2717 class incidents without resurrecting MOI.

**Medium-term:** **D** only if parallel Coordinator workstreams routinely collide on CI capacity; measure queue times first.

**Defer:** **E** until ruleset/plan eligibility attested.

**Explicitly rejected:** Full P1 MOI queue engine (retired per Owner decision 2026-12-13).
# MOI P0 — CI re-execution quantification

**Scope:** Incident PRs + branch pressure indicators. Counts from GitHub API @ 2026-12-11.

## Methodology

| Signal | Source |
|--------|--------|
| CI gate check-runs on commit SHA | `GET /repos/.../commits/{sha}/check-runs` filtered by name `CI gate (all critical jobs)` |
| Branch workflow fan-out | `GET /repos/.../actions/runs?branch=...&per_page=100` → `total_count` |
| `main` churn | `git log origin/main --since=2026-12-10 --oneline` |

## Quantified observations

| Metric | Value | Interpretation |
|--------|-------|----------------|
| `main` commits (since 2026-12-10 UTC) | **19** | High integration pressure; frequent exact-HEAD invalidation |
| #2615 branch Actions runs (`total_count`) | **143** | Repeated CI fan-out on reconciliation pushes |
| #2617 branch Actions runs (`total_count`) | **38** | Governance PR + 4× `main` merges → multiple full matrices |
| CI gate runs on **stale** HM head `f4cf89586` | **2** | Stale success possible on prior HEAD |
| CI gate runs on **current** HM head `e268777f3c` | **2** | Re-certification after rebase (still behind `main`) |
| CI gate on #2617 head `b71eced32` @ snapshot | **0** completed on new merge commit yet | Renewal in flight / pending |

## Invalidation drivers (ranked)

1. **Push to PR branch** after rebase/merge `main` → new HEAD SHA → exact-HEAD CI superseded (Coordinator §8).
2. **Workflow `cancel-in-progress: true`** → in-flight jobs cancelled when newer push on same ref.
3. **`main` merge** while other PRs certified against older base → `dirty` ledger without CI rerun on reconciled head.
4. **Docs-only attestation commits** on governance branches → invalidate prior green matrix (by design).

## Cancelled / superseded runs

Precise cancelled-run counts require per-workflow run inspection (not fully extracted in P0). Qualitative evidence: Billing #2615 `gh pr checks` showed majority **pending** after Install pass — consistent with queueing behind org concurrency or fresh run after push.

## Time waiting (partial)

| PR | Stall class | Duration evidence |
|----|-------------|-------------------|
| #2594/#2595 | `dirty` + stale CI | HM audit cites **~24h** order-of-magnitude stall before rebase (not machine-instrumented) |
| #2617 | Repeated ledger reconciliation | **~8h** between first commit and last merge commit (09:21–17:43 UTC); includes multiple CI cycles |

## Fairness / starvation risk

Without FIFO merge admission, **first-merge-wins** on `main` causes **later** PRs in queue to pay **O(n)** ledger rebases across concurrent workstreams — observed across HM, Coordinator, Billing, Dashboard on 2026-12-11.
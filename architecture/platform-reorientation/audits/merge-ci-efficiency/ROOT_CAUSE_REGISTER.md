# Root cause register

| ID | Root cause | Symptoms | Evidence class | Affected incidents |
|----|------------|----------|----------------|-------------------|
| RC-01 | **Ledger coupling:** parallel edits to frozen snapshot **and/or** committed generated tail **and/or** fragments in one PR without deterministic reconcile | `mergeable_state: dirty`; HM rows appear deleted in diff | CONFIRMED — merge-tree + file patch | #2717 |
| RC-02 | **Branch BEHIND `main`** without timely rebase | Stale ledger diff vs reality; exact-HEAD CI stale | CONFIRMED — `rev-list` counts | #2717 (1), #2727 (7), #2732 (5) |
| RC-03 | **Unconditional P2B.5 `pull_request`** trigger | ~12 jobs on docs-only PRs | CONFIRMED — workflow YAML | All impl + many docs PRs |
| RC-04 | **High domain workflow count** (37 PR-triggered) | ~33 workflow runs per push | CONFIRMED — #2717 API | #2717 |
| RC-05 | **Prod DB guard manifest** couples unrelated test script additions | Touch #2717 + #2727 when adding backend tests | CONFIRMED — file lists | #2717, #2727 |
| RC-06 | **MOI runtime retired** — no integration mutex | Parallel merges rely on human/Coordinator ordering | CONFIRMED — decision doc | Green-unmerged duration |
| RC-07 | **Autonomous merge not armed** | PRs stay OPEN while green | INFERRED — `auto_merge: null` | #2727, #2732 |
| RC-08 | **Runner queue latency** | `queued` checks/runs | OBSERVED — not quantified | #2717 snapshot |
| RC-09 | **Ledger render + snapshot in same PR** | Large PROGRESS_LEDGER hunks; HM regression risk | CONFIRMED — commit `953c28fe` message | #2717 |
| RC-10 | **Cloud agent wake / subscription limits** | Coordinator §23 idle disclosure | **UNKNOWN** — not in repo | Recovery timing |

## Ledger surface model (RC-01 + RC-09)

| Layer | Role | #2717 symptom | Validator |
|-------|------|---------------|-----------|
| **Frozen snapshot** | Historical milestone table (manual) | HM merged rows reverted in branch diff | Merge-tree / review |
| **Generated tail** | Deterministic render from all fragments | `sha256` / `fragment_count` churn | `validateLedgerAgainstFragments` |
| **Event fragments** | Append-only `ledger/events/**` | BILLING-KPI JSON adds (valid when schema OK) | `validateEventSchema` (`moi.ledger.event.v1`) |
| **Audit PR #2738 fragment (removed)** | Non-canonical JSON | CI run **49537201047** `Unsupported schema: undefined` | Same — **omitted** in closeout; evidence in audit docs only |

**Coupling confirmed:** Ordinary PRs that both edit snapshot/tail **and** add fragments multiply conflict and validation failure modes (Option **A** addresses).

## HM ledger “deletion” resolution (RC-01 + RC-02)

**Not data deletion:** merged HM milestones on `main` would be overwritten only if #2717 merged with branch-favoring conflict resolution.

**Corrective action class:** Rebase #2717 onto `08b4c5eba`, resolve `PROGRESS_LEDGER` by keeping `main` HM rows, re-apply BILLING-KPI fragments + deterministic render only.
# MOI — technical liveness watchdog capability matrix

**P0 scope:** Evaluate **detection / notification / recovery / autonomous resumption** honestly.

**LITE-03 update:** Minimal **scheduled** watchdog implemented — `watchdog-reconcile.mjs` + `moi-reconcile.yml` (read-only API, reconcile JSON artifact, issue template). **Not** full Coordinator replacement.

## Target conditions

| Condition | Detection (verified / available) | Notification | Recovery | Autonomous resume |
|-----------|----------------------------------|--------------|----------|-------------------|
| Stale or conflicting PRs (`dirty`) | **Yes** — GitHub REST/GraphQL `mergeable_state` | Subscriptions, PR comments, Issues | Agent/Owner rebase | **Partial** — Cloud Agent **follow-up** / queued user message; **not** proven always-on |
| Green CI + blocked mergeability | **Yes** — compare PR head SHA vs check-run head | Same | Rebase + CI retrigger | **Partial** |
| Idle workstream (agent stall) | **Partial** — no central heartbeat in repo | Cursor dashboard | Manual ping | **Not guaranteed** |
| Expired queue leases (future MOI) | **N/A** — no queue | — | — | — |
| Failed integration attempt | **Yes** — Actions run conclusions | `subscribe_github_ci` | Retry workflow_dispatch | **Partial** |
| Missing mandatory reviews | **Yes** — branch protection API **UNKNOWN**; PR review state readable | — | Request review | No |
| Dependency deadlock (DAG) | **Yes** — in plan docs; **not** automated centrally | — | Coordinator manual | No |
| Repeated CI invalidation | **Yes** — Actions `total_count`, check-run timestamps | — | Throttle pushes | No |
| Queue starvation | **Infer** — open PR age + dirty state | — | Merge controller (future) | Future |

## Cursor / repository tooling

| Capability | Evidence |
|------------|----------|
| `cursor-subscriptions` MCP | `subscribe_github_pr`, `subscribe_github_ci`, `subscribe_timer` — **event-driven wake** possible when agent run is active |
| Cloud Agent message queue | `cursor-cloud-get-message-queue` — follow-ups while agent exists |
| `gh event listen` | CLI notes preview / may not be enabled |
| Coordinator V1.1 §17–§23 (PROPOSED #2617) | **Behavioral** liveness rules; **explicitly** watchdog implementation **not** in V1.1 |

## Recommended watchdog shape (post-OD)

1. **Event-driven:** PR `synchronize`, `merge_group` (if adopted), check-run `completed` → workflow dispatches triage job (rate-limited).
2. **Scheduled reconciliation:** cron every N hours — list open `cursor/*` PRs; flag `dirty` + stale CI + age > threshold.
3. **Recovery actions:** Open/update issue, comment on PR, enqueue Coordinator agent via subscription — **no merge** without controller.
4. **Resource bounds:** cap API calls; single triage workflow concurrency.

## Honesty statement

**Automatic agent wake-up without a subscribed or scheduled Cloud Agent run is NOT demonstrated in this audit.** Detection ≠ autonomous resumption.
# MOI — Dual-mode transition state machine

## Modes

| Mode | Merge authority | Coordinator autonomous merge |
|------|-----------------|------------------------------|
| `MOI_NORMAL_MODE` | MOI App via controller | **Denied** on `main` |
| `LEGACY_FALLBACK_MODE` | Human Owner + Coordinator (cursor rules) | **Allowed** per V1.1 when merge authorized in plan |

## Transition NORMAL → LEGACY

1. Owner sets `MOI_KILL_SWITCH=1` (repo variable).
2. Controller completes or aborts in-flight integration (reconcile).
3. Fence stale leases (`fencing_generation++`).
4. Ruleset updated (Owner): restore Coordinator merge path; **block App** optional or deactivate App merge rule.
5. Queue preserved in `queue.jsonl`; no loss.

## Transition LEGACY → NORMAL

1. Kill switch cleared.
2. Full recertification of all `QUEUED` items (matrix).
3. Ruleset: App-only merge enforced.
4. Controller cold start; verify **no** second authority (`MODE-EXCLUSIVITY` test).

**Fail-closed:** If steps incomplete, remain in LEGACY.
# Coordinator Governance V1.2 — simplified proposal (Cursor Projects only)

| Field | Value |
|-------|-------|
| **Status** | **ACTIVE** on `main` — integrated in [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) §24–§29; Owner merge [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691) @ `ba664ba2a16c425e5449fdf3113763b40d57ec4b`; closeout **§15.3** |
| **Supersedes** | MOI-specific hooks in `merge-orchestration-infrastructure/p1/GOVERNANCE_V1_2_PROPOSAL.md` (**runtime retired**) |
| **V1.1** | **RETAINED ACTIVE** (additive) |

## Non-goals

- No custom merge controller, MOI App executor, admission queue, or exclusive merge ruleset.
- No replacement for GitHub merge / branch protection.

## Additive improvements over V1.1 (Owner-approved list)

1. **PR liveness cadence** — document expected Coordinator polling/subscription pattern when GitHub event subscriptions are unavailable (honest ceiling; no 24/7 guarantee).
2. **Write-scope manifest** — optional YAML frontmatter on admitted plans listing allowed path globs; foreign-path edits fail review gate.
3. **Ledger milestone events** — workstreams **may** append MOI ledger fragments for merge/deploy milestones; **not** coupled to merge admission.
4. **CI exact-HEAD attestation block** — standardized PR comment template fields (`head_sha`, `ci_gate`, `mergeable`) without MOI integration SHA.
5. **Concurrent workstream declaration** — admitted plans declare `concurrency_group` string for human coordination only (no repo mutex).
6. **Recovery taxonomy** — extend §17.3 blocker classes with `CI_QUEUE_STALL` and `DOCS_ONLY_FAST_PATH` (documentation-only).

## Activation (Owner-only)

- Separate PR marking `COORDINATOR_V1_2_ACTIVE=1` in `CURSOR_PROJECTS_COORDINATOR.md` header — **not** part of MOI retirement PR.
- No automatic promotion from MOI retirement merge.
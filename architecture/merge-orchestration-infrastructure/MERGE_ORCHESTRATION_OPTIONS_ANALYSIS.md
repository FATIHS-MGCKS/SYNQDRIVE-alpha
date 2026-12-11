# MOI — merge orchestration options analysis

> **Owner authority (2026-12-11):** P0 option text below remains **historical analysis**. Binding targets are **modified approved** options in [`decisions/MOI_OWNER_DECISION_REGISTER.md`](decisions/MOI_OWNER_DECISION_REGISTER.md) (e.g. OD-001 **C+**, OD-002 **B+**, OD-013 **A++**). Implementation **not** authorized.

## Option A — Native GitHub Merge Queue

| Dimension | Assessment |
|-----------|------------|
| **Availability** | **`LIKELY_INELIGIBLE`** on current **personal-account** repo until Owner confirms plan + enables queue on `main` |
| **Integration** | Add `merge_group` triggers to workflows that emit required checks; split integration CI from PR-head CI |
| **Exact-HEAD / Coordinator §8** | Queue tests **synthetic merge** SHAs — must redefine certification semantics (integration SHA vs PR HEAD) |
| **Independent review** | Reviews remain on PR; must confirm they survive queue merge commit |
| **Ledger** | Does **not** solve PROGRESS_LEDGER conflicts — still need RC-1 mitigation |
| **Enforcement** | **Strong** for serial merges **if** direct merges to `main` are blocked except queue |
| **Bypass risk** | Admin/bypass actors, manual merges, wrong ruleset configuration |

**Owner prerequisites:** plan upgrade (if needed), ruleset redesign, workflow migration, MOI-OD on exact-HEAD semantics.

## Option B — Repository-native Merge Controller (recommended baseline)

GitHub Actions (or existing repo automation) with **durable queue state** — **not** merely `concurrency:` groups on unrelated workflows.

| Requirement | Proposed approach |
|-------------|-------------------|
| Persistent FIFO queue | Append-only queue file under `architecture/merge-orchestration-infrastructure/state/` **or** GitHub Issues/Project with locked labels; single-writer workflow |
| Fairness / dependencies | Queue records: `pr`, `head_sha`, `admitted_plan_id`, `depends_on[]`, `enqueued_at` |
| Exclusive merge authority | One workflow job holds merge lease (GitHub App or `GITHUB_TOKEN` with restricted bypass); **deny** parallel merge workflows |
| Expected HEAD | Merge job verifies PR head SHA + base == current `main` + required checks on **that** SHA |
| Integration CI | Optional temporary branch `moi/integration/{sha}` for pre-merge matrix |
| Crash recovery | Lease TTL + heartbeat; stale lease → requeue idempotent merge attempt |
| Race-safe admission | Optimistic locking on queue state (commit SHA of queue file) |
| Least privilege | Dedicated GitHub App with `contents: write`, `pull_requests: write` only — **no** broad admin PAT on agents |

**Compatibility:** Preserves branch protection; complements Coordinator §8–§9 by **technical** serialization.

**Gaps:** Does not replace Owner merge for governance PRs unless explicitly configured; requires **MOI-OD** to enable auto-merge executor.

## Option C — External merge orchestration service

**Deferred.** Would introduce VPS/subscription costs and new trust boundary. Consider only if Option A and B cannot meet MOI-OD-012 acceptance criteria after implementation spike.

## Comparison summary

| Criterion | Option A (GH MQ) | Option B (Repo controller) | Option C (External) |
|-----------|------------------|----------------------------|---------------------|
| Serial merge enforcement | Strong (if eligible) | Strong (if wired + bypass closed) | Strong |
| Ledger conflict fix | No | No (paired with P0-E) | No |
| Exact-HEAD semantics | Must adapt | Configurable | Configurable |
| Cost | Plan-dependent | Actions minutes | **High** / **Denied without OD** |
| Cursor agent fit | Native | Native + subscriptions | Extra integration |

## Recommended architecture (P0)

**Phased:**

1. **P0-E (Owner decision):** Ledger fragment architecture — reduce RC-1.
2. **P1:** Repository-native **Merge Controller** (Option B) + fail-closed: only controller may merge autonomous PRs; Owner retains override.
3. **P1 parallel:** **Watchdog** (detection via subscriptions + scheduled reconciliation) — no auto-merge without controller.
4. **Evaluate Option A** only after Owner confirms GitHub Merge Queue eligibility and accepts integration-SHA certification model.

**Do not** implement in P0 (this audit).
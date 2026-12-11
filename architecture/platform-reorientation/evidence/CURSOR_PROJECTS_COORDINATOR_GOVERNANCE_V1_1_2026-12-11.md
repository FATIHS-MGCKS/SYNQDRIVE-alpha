# Cursor Projects Coordinator governance V1.1 — amendment record

**Date (UTC):** 2026-12-11  
**Operation:** `SYNQDRIVE_CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1`  
**Type:** Platform governance documentation (docs-only amendment)  
**Base `main` SHA:** `78c8fb5f56b802423783584715a55a87aecef70a`  
**V1 status:** **ACTIVE** (PR [#2569](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2569) @ `377412a4c0b697b7a390a82b11728d395411f24b`)  
**V1.1 status:** `PROPOSED` until Owner merge of introducing PR — **§17–§23 not binding until then**

## PHASE 1 — Current-state audit

### Documents reviewed

- Root [`AGENTS.md`](../../../AGENTS.md) (full Coordinator section + architecture workflow)
- [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) V1 ACTIVE (§1–§16)
- [`.cursor/rules/projektregel.mdc`](../../../.cursor/rules/projektregel.mdc), [`Architectur-Updates.mdc`](../../../.cursor/rules/Architectur-Updates.mdc)
- [`SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../../SYNQDRIVE_RENTAL_ARCHITECTURE.md) registry routing
- [`SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md`](../SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md)
- V1 evidence + activation closeout records (preserved)
- Cursor Cloud Agent subscription model (CI/PR/timer wake; expiry; no busy-wait) — documented in coordinator §23 and Cloud Agent runtime

### Existing V1 obligations (preserved)

| Area | V1 coverage |
|------|-------------|
| Plan admission + immutable SHA | §2 |
| Architecture-first + delegation | §3–§4 |
| Problem resolution + mandatory gate invariant | §5.5 |
| Independent review | §7 |
| Exact-HEAD CI | §8 (`stale CI` explicitly rejected) |
| Autonomous merge preconditions | §9 |
| Phase continuity + resumable state | §10 |
| Owner escalation boundaries | §11 |
| Production separation | §12 |
| Governance amendment Owner-only | §13.1 |
| Lifecycle evidence | §14 |

### Enforcement gaps (pre-V1.1)

| Gap | Consequence |
|-----|-------------|
| No mandatory **mergeability** polling distinct from CI wait | Green CI on unmergeable HEAD treated as “done” |
| No **liveness** taxonomy or stall investigation duty | Idle Coordinators while PRs `BEHIND` ~21 merges |
| No **cross-workstream** write-scope contract in admission | Concurrent ledger/authority collisions discovered late |
| No explicit **pre-merge race** / HEAD revalidation sequence | Concurrent `main` merges risk stale authorization |
| **Session idle** wake not specified | No obligation to use subscriptions/timers; no honesty on limits |
| Recovery stops at CI without **merge + phase resume** | Workstreams stall after technical green |

### Duplication / contradictions

- §5.5 already lists “merge conflicts” and §8 lists rebase — **V1.1 clarifies** mergeability triggers and GitHub state without weakening gates.
- §10 resumable state — **V1.1 extends** inventory fields, does not replace.
- **No contradiction** with DSRG, branch protection, or mandatory CI.

## Incident evidence — HM PRs #2594 / #2595

| Fact | Source |
|------|--------|
| Open docs PRs on HM closeout branches | GitHub PR [#2594](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2594), [#2595](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2595) |
| Stale HEAD CI success while merge blocked | Owner incident report; `mergeable_state: blocked` while checks green on old HEAD |
| ~21 merges behind `main` / DIRTY-CONFLICTING class | Owner incident report |
| Manual Owner intervention required to restart recovery | Owner incident report |

### Root cause (orchestration)

1. Coordinator **did not** treat non-mergeable state as a **recoverable blocker** requiring autonomous `origin/main` reconciliation (§18).
2. **Liveness** was inferred from conversation idle / CI success instead of **live GitHub mergeability** (§17).
3. No **subscription or checkpoint** forced re-entry after extended idle (§23).
4. **Not** a failure of mandatory CI — stale CI was correctly green for an **obsolete** HEAD; merge gates were rightfully blocked.

## PHASE 2 — Amendment summary (§17–§23)

| Section | Mechanism |
|---------|-----------|
| §17 | Workstream liveness inventory + stall classes + bounded polling |
| §18 | Automatic merge conflict / BEHIND recovery + CI/review renewal |
| §19 | Cross-workstream discovery, write scopes, producer/consumer handoffs |
| §20 | Concurrent merge safety + HEAD revalidation |
| §21 | Recovery, checkpoints, resumption, no silent abandon |
| §22 | Governance refresh + V1.1 adoption procedure for active projects |
| §23 | Runtime capability honesty + watchdog **proposal only** |

Admission table (§2.1) extended: operation id, write scope, dependencies — **additive**.

## PHASE 3 — Runtime capability

| Question | Answer |
|----------|--------|
| Persistent polling while agent inactive? | **No** — not a in-repo Coordinator daemon |
| Autonomous wake when inactive? | **Only via** supported subscriptions/timers/Owner follow-up — **expires** |
| Can agents read mergeability live? | **Yes** — when turn is active |
| PERSISTENT_LIVENESS_ENFORCEMENT_SUPPORTED | **Partial** — behavioral obligations when active; **no** 24/7 guarantee |

**Proposed future enforcement** (separate admission): scheduled liveness watchdog for open admitted PRs with `BEHIND`/`CONFLICTING` + stale green CI.

## PHASE 5 — Independent scenario validation

See [`CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_INDEPENDENT_REVIEW_2026-12-11.md`](CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_INDEPENDENT_REVIEW_2026-12-11.md).

## Non-effects

- No product code, CI workflow, branch protection, or production changes.
- No weakening of mandatory CI, review, or merge authorization.
- No mutation of existing workstream branches/PRs in this amendment PR.

## Validation

| Check | Result |
|-------|--------|
| `bash architecture/scripts/validate-module-registry.sh` | Recorded in PR final report |
| Exact-HEAD CI on amendment PR | PR [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617); label `i18n-governance-authority-change` applied for `AGENTS.md` governance extension |

## Acceptance

| Gate | Verdict |
|------|---------|
| Owner merge of V1.1 governance PR | **REQUIRED** per §13.1 |
| Autonomous merge of this PR | **DENIED** |
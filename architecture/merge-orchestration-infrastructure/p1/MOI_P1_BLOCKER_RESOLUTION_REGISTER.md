# MOI P1 — Blocker resolution register

**Note:** P1 **certifies documentation and feasibility classification** — blockers are **not** marked RESOLVED until live implementation tests pass (MOI-P8).

| Blocker | Final classification | Summary |
|---------|---------------------|---------|
| MOI-P1-BLK-LEDGER-MODE | **CONDITIONAL** | Dual contract specified in `EVENT_LEDGER_CONTRACT.md` |
| MOI-P1-BLK-DURABLE-STATE | **CONDITIONAL** | Git jsonl + revision guard; live race tests pending |
| MOI-P1-BLK-COST | **CONDITIONAL** | Free-tier feasible with quotas; cost guard required |
| MOI-P1-BLK-WAKE | **OPEN** | No persistent autonomous wake; notify/escalate only |
| MOI-P1-BLK-CAPACITY | **CONDITIONAL** | 10 WS admission design; 1 integration mutex |
| MOI-P1-BLK-MODE-EXCLUSIVITY | **CONDITIONAL** | Requires App+ruleset Owner setup + negative tests |
| MOI-P1-BLK-RULESET-VISIBILITY | **OPEN** | API 403 classic protection; **Owner export required** |

---

## MOI-P1-BLK-LEDGER-MODE

| Field | Value |
|-------|-------|
| **Root cause** | P0 RC-1 monolithic `PROGRESS_LEDGER.md` tail conflicts |
| **Alternatives** | (A) central manual edits (rejected); (B) event fragments + generated view (**selected**); (C) per-WS ledger PRs (rejected) |
| **Evidence** | [`EVENT_LEDGER_CONTRACT.md`](EVENT_LEDGER_CONTRACT.md); P0 ledger audit |
| **Target approach** | Normal: controller-only generated tail in integration commit; Legacy: CI deterministic render from fragments |
| **Limitations** | Render script + validators not implemented until P5 |
| **Owner prerequisites** | None for design; CI validator wiring in P5 |
| **Implementation verification** | Parallel WS dry-run generating events → single deterministic view hash |
| **Acceptance** | Same fragment set → identical `PROGRESS_LEDGER.md` bytes both modes |
| **Classification** | **CONDITIONAL** |

## MOI-P1-BLK-DURABLE-STATE

| Field | Value |
|-------|-------|
| **Root cause** | No persistent merge queue or lease store on `main` |
| **Alternatives** | External DB (denied); Issues-only queue (weak typing); **git-backed state** (**selected**); Actions concurrency-only (rejected) |
| **Evidence** | [`QUEUE_LEASE_MODEL.md`](QUEUE_LEASE_MODEL.md); local optimistic-lock sim [`../evidence/MOI_P1_LOCAL_FEASIBILITY_NOTES.md`](../evidence/MOI_P1_LOCAL_FEASIBILITY_NOTES.md) |
| **Target approach** | Append-only `queue.jsonl` + `controller.json` revision; single-writer workflow |
| **Limitations** | Push races need retry; large queue → compaction strategy in P3 |
| **Owner prerequisites** | App write access to state paths only via controller |
| **Implementation verification** | Chaos tests: duplicate controller jobs, stale lease, crash mid-merge |
| **Acceptance** | At-most-one active lease; no lost enqueue; idempotent merge attempts |
| **Classification** | **CONDITIONAL** |

## MOI-P1-BLK-COST

| Field | Value |
|-------|-------|
| **Root cause** | MOI-OD-008/014 EUR 0 policy |
| **Evidence** | P0 infra audit; GitHub-hosted `ubuntu-latest` only in target |
| **Target approach** | No paid runners/APIs; CI efficiency governance; abort if billing anomaly |
| **Limitations** | GitHub/Cursor quota spikes → degrade to Legacy |
| **Owner prerequisites** | Verify GitHub billing spend limit $0 optional caps; document account plan |
| **Classification** | **CONDITIONAL** |

## MOI-P1-BLK-WAKE

| Field | Value |
|-------|-------|
| **Root cause** | Coordinator §23 honesty; no 24/7 coordinator without events |
| **Evidence** | Cursor subscriptions scoped to agent session; P0 watchdog matrix |
| **Target approach** | Watchdog opens GitHub issues / labels; human or scheduled Actions reconciliation; optional Cursor subscribe **during** active coordinator turn |
| **Limitations** | **Cannot** guarantee autonomous resume after arbitrary idle duration |
| **Classification** | **OPEN** (capability ceiling documented; not a design flaw) |

## MOI-P1-BLK-CAPACITY

| Field | Value |
|-------|-------|
| **Root cause** | MOI-OD-010 ≥10 concurrent workstreams |
| **Evidence** | P0 CI fan-out; GitHub concurrent job limits (documented public limits, not metered here) |
| **Target approach** | Admit up to 10 active WS; queue depth backpressure; single integration |
| **Limitations** | Effective parallelism bounded by runner concurrency; not 10 simultaneous merges |
| **Classification** | **CONDITIONAL** |

## MOI-P1-BLK-MODE-EXCLUSIVITY

| Field | Value |
|-------|-------|
| **Root cause** | RC-2 concurrent `cursor[bot]` merges |
| **Evidence** | P0 incident; ruleset partial view |
| **Target approach** | Normal: App-only merge + controller off switch; Legacy: ruleset restored for Coordinator autonomous merges |
| **Owner prerequisites** | Ruleset + App install (see Owner Setup Register) |
| **Implementation verification** | Negative merge tests both modes |
| **Classification** | **CONDITIONAL** |

## MOI-P1-BLK-RULESET-VISIBILITY

| Field | Value |
|-------|-------|
| **Root cause** | Integration token 403 on branch protection API |
| **Evidence** | P0 GitHub infra audit 2026-12-11 |
| **Target approach** | Owner exports ruleset JSON + UI screenshots; reconcile with deploy-ci-gate contexts |
| **Classification** | **OPEN** until export received — does not block P1 doc certification |
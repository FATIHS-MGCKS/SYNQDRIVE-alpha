# Ledger fragment incremental rollout (post-MOI runtime retirement)

**Authority:** Coordinator + `architecture/platform-reorientation/PROGRESS_LEDGER.md` append discipline.

## Retained model

- Append-only JSON events under `ledger/events/MOI/**`
- Deterministic generated tail (`moi-ledger-render.mjs` / `moi-ledger-validate.mjs` on CI)

## Rollout rules (no MOI controller)

1. Workstreams append **one fragment per milestone** (merge attestation, deploy ack, governance closeout) — never batch unrelated modules in one fragment.
2. PRs that add fragments must pass **moi-ledger-validate** + dry-run render match.
3. **No autonomous push to `main`** for ledger render — render commit rides normal PR merge like any other change.
4. Duplicate `event_id` rejection remains mandatory (tamper/dedup in `ledger-lib.mjs`).
5. Optional dedup: coordinators reference prior fragment `event_id` in `meta.supersedes` (informational only).

## Retirement note

MOI merge-intent ledger coupling is **historical only**; new fragments use workstream ids unrelated to merge admission queue.

## MCE-P1 decoupling (fragments-only vs reconcile)

| Path | PR diff | CI validation |
|------|---------|---------------|
| **Ordinary feature / milestone** | May touch `ledger/events/{WORKSTREAM}/**` only — **no** `PROGRESS_LEDGER.md` | `moi-ledger-validate --layer-a-only` (layer **(a)**) |
| **Authorized reconcile** | Includes `PROGRESS_LEDGER.md` **and** one new [`reconcile-admissions/{uuid}.json`](../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/README.md) (v2 admission) | Full **(a)+(c)** hash match |

**Labels** (e.g. `moi-reconcile`) do **not** authorize reconcile. Frozen snapshot edits require `allows_frozen_snapshot_edit: true` on the admission JSON.

**On-demand render (reconcile PR only):** run `node architecture/scripts/moi/moi-ledger-render.mjs --write` locally or via `workflow_dispatch` on `moi-governance-validate.yml`; commit rendered tail in the **same** reconcile PR that carries admission JSON.

Coordinator PR checklist: [`MCE_P1_COORDINATOR_PR_CHECKLIST.md`](../platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_P1_COORDINATOR_PR_CHECKLIST.md).
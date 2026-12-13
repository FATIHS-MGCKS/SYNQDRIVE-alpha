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
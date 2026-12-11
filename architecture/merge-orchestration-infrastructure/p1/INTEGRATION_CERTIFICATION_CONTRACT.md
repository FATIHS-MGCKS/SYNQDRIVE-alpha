# MOI — Integration & certification contract (P1 target)

**Status:** P1 design — **not implemented**.

## 1. Certification artifacts

| Artifact | Description | Storage |
|----------|-------------|---------|
| `pr_head_attestation` | Exact `head_sha`, checks summary, review hashes, mergeable state | `state/evidence/{request_id}/pr_head.json` |
| `integration_candidate` | Branch name or compare ref, `integration_sha`, base at certification time | same dir |
| `integration_attestation` | Required checks on integration ref | `integration_ci.json` |
| `equivalence_record` | Tree/compare hash post-merge expectation | `equivalence.json` |
| `recert_matrix_version` | Matrix id applied | pointer |

## 2. Gates (mandatory — no weakening)

1. Admitted plan SHA matches `architecture/...` admission record.
2. `head_sha` === certified `pr_head_attestation.head_sha` (HEAD freeze).
3. All required checks **success** on `head_sha` (exact-HEAD policy).
4. Independent review validity per Coordinator §20 (MOI-OD-004).
5. Integration candidate generated only after base freshness rules.
6. Integration checks **success** on `integration_sha`.
7. Post-merge: `merge_commit` tree equals certified integration tree.
8. HEAD recovery paths re-run matrix per selective recert.

## 3. HEAD freeze

Queue record fields:

```json
{
  "certified_head_sha": "...",
  "head_freeze_until": "UTC timestamp or merge_complete",
  "supersedes": "request_id optional"
}
```

Controller rejects merge if `head_sha` on PR moved unless selective recert passed.

## 4. Base advancement

When `main` advances during queue wait:

- Recompute integration candidate from new base.
- New `integration_sha` invalidates prior integration attestation.
- Prior PR-HEAD attestation valid only if `head_sha` unchanged.

## 5. Crash-after-merge reconciliation

Controller on startup:

1. Read last `merge_attempt` in `controller.json`.
2. If `merge_commit_sha` exists on `main` → finalize ledger + dequeue.
3. If merge API succeeded but push uncertain → compare remote `main` tip.
4. Idempotency key on merge request prevents double merge.

## 6. Feasibility classes

| Capability | Class |
|------------|-------|
| Compare/tree API | `REPOSITORY_CAPABILITY_VERIFIED` |
| Local `git diff-tree` equivalence | `LOCAL_FEASIBILITY_PROVEN` |
| Live required checks on integration ref | `IMPLEMENTATION_TEST_REQUIRED` |
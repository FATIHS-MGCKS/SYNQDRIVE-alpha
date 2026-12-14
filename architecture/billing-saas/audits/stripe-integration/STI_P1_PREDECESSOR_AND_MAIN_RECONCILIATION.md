# STI P1 — Predecessor and main advancement reconciliation

**Closeout date:** 2026-12-14  
**Mode:** read-only documentation

## Predecessor provenance (CBE P0 PR #2709)

| Artifact | SHA / reference | Verification |
|----------|-----------------|--------------|
| Merge commit on `main` | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` | GitHub PR #2709 `merged_at` 2026-12-14T12:46:28Z |
| Final PR branch HEAD (pre-squash) | `8951c73d8cdb09b97bc70b249e02b52bb9a63753` | PR `head.sha` |
| Certified closeout commit (branch tip) | `5bb186c2465caac254f28204a46b7ef6d6961931` | Object exists in repository; **not** a direct git ancestor of merge commit (squash merge) |

**PREDECESSOR_FINAL_HEAD_RECONCILED:** **YES** — attestation chain documented; squash-merge semantics explicitly recorded (no false ancestry claim).

**PREDECESSOR_CONTENT_INTEGRITY:** **YES** — CBE discovery tree on `main` at `e7adf101c` contains frozen `CBE_P0_SYSTEM_INVENTORY.json` (112 rows, 22 `scopeAllocation=STI`, 10 `SHARED_INTERFACE`) and closeout certification artifacts. Final PR HEAD `8951c73d8` was the merged squashed content carrier into `e7adf101c`.

**Predecessor CI:** Owner-reported success on final PR HEAD workflows; STI-P1 did not re-run historical workflows in this closeout.

## STI audit baseline vs current `main`

| Ref | SHA | Role |
|-----|-----|------|
| STI code-trace baseline (CBE merge) | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` | Primary repository evidence anchor |
| Current `origin/main` (closeout) | `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f` | PR #2714 merge target |

**MAIN_ADVANCEMENT_RECONCILED:** **YES** — `git diff e7adf101c..6d84fec88 -- backend/src/modules/billing` is **empty** at closeout. No STI finding revalidation required for billing runtime drift on `main` since baseline; governance/docs-only commits on `main` (ledger rows, other workstreams) do not alter traced Stripe billing code paths.

## Handoff / inventory semantics

- CBE narrative “24 webhook types” vs implementation **23** in `stripe-webhook-matrix.ts` — documented discrepancy; inventory semantics unchanged.
- Dual entitlement plane and shared-interface register on `main` unchanged vs CBE closeout.
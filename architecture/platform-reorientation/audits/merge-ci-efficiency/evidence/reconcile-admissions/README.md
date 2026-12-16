# Per-operation ledger reconcile admissions (MCE hotfix)

**Do not** reuse or edit admissions after merge. **Do not** modify `PROGRESS_LEDGER.md` on ordinary workstream PRs.

## Lifecycle

1. Owner / Coordinator opens a **dedicated reconcile PR** that only regenerates the MOI generated tail (plus optional milestone fragments already on `main`).
2. Add **one new** `{admission_id}.json` in this directory (schema `mce.ledger.reconcile.admission.v2`).
3. Set `target_pull_request` to that PR number and `ledger_base_sha` to the PR base commit SHA.
4. CI runs full layer **(a)+(c)** validation. After merge, the admission file is **historical record** — never updated in place.
5. Feature PRs append **fragments only** under `ledger/events/**`; post-merge `main` push runs layer **(a)** only.

The retired shared file `MCE_LEDGER_RECONCILE_ADMISSION.json` must not return.

See [`MCE_LEDGER_HOTFIX_COORDINATOR_ADOPTION.md`](MCE_LEDGER_HOTFIX_COORDINATOR_ADOPTION.md).
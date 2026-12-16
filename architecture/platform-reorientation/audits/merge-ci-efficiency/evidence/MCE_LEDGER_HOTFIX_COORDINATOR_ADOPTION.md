# MCE ledger hotfix — coordinator adoption (HM #2750, Master Dashboard, Billing)

**Operation:** `SYNQDRIVE_MCE_TARGETED_LEDGER_DECOUPLING_HOTFIX` · **Tracker:** MCE-8

## Corrected behavior

| Trigger | `PROGRESS_LEDGER.md` in diff? | Validation |
|---------|------------------------------|------------|
| PR or `main` push | **No** | Layer **(a)** only — fragments, schema, duplicates, immutability |
| PR or `main` push | **Yes** | Layer **(a)+(c)** + **new** `reconcile-admissions/{uuid}.json` bound to PR number + `ledger_base_sha` |

**Retired:** shared `MCE_LEDGER_RECONCILE_ADMISSION.json` (do not resurrect).

## HM (#2750) and parallel workstreams

1. Rebase onto current `main`; **drop** any `PROGRESS_LEDGER.md` or admission JSON edits from the feature branch.
2. Keep milestone proof in `ledger/events/HM/**` fragments only.
3. If generated tail is stale after several fragment merges, open a **separate Coordinator reconcile PR** (not bundled with feature code):
   - `node architecture/scripts/moi/moi-ledger-render.mjs --write`
   - One new `reconcile-admissions/<uuid>.json` (`schema` v2, `target_pull_request`, `ledger_base_sha`)
   - Merge after full validate green.

## Master Dashboard

Same as HM: P6 / MA-DASH fragments without central ledger edits. Reconcile only when render hash must match fragment union.

## Billing (#2717 path)

Follow [`BILLING_KPI_MCE_ADOPTION_RECOVERY_2026-12-15.md`](../../../../billing-saas/plans/evidence/BILLING_KPI_MCE_ADOPTION_RECOVERY_2026-12-15.md) with hotfix overrides: **no** shared admission file; fragments-only on KPI PRs; dedicated reconcile if tail render required.

## Verification checklist

- [ ] Feature PR diff excludes `PROGRESS_LEDGER.md` and `reconcile-admissions/**`
- [ ] Post-merge `moi-ledger-validate` on `main` passes (layer a) for fragment-only merges
- [ ] Reconcile PR adds exactly one admission file; CI layer (a)+(c) passes
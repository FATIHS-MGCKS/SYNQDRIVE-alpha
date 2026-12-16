# MCE ledger hotfix — independent technical review

**Date:** 2026-12-16 (Europe/Berlin) · **Scope:** defect 1 (push validation) + defect 2 (admission hotspot)

## Defect 1

**Finding:** `moi-ledger-validate.yml` used full layer (c) on every `main` push, contradicting P1 fragments-only post-merge path (runs 49716231240, 49740078556).

**Fix:** `resolveValidateMode` handles `push` via `before..after` diff; fragments-only → `--layer-a-only`. Reconcile pushes require new per-operation admission.

## Defect 2

**Finding:** Single shared admission JSON on `main` forced unrelated PRs (#2750 vs Master Dashboard) to conflict.

**Fix:** Retire shared file; `mce.ledger.reconcile.admission.v2` with PR + base SHA binding; forbid central ledger/admission touches on fragments-only PRs (policy fail-closed).

## Tests

- `mce-ledger-hotfix-policy.test.mjs` — sequential push fragment modes; ledger-without-admission fails
- Extended `moi-ledger-pr-policy.test.mjs` — v2 admission; fragments-only CI smoke

## Residual risk

Tail hash on `main` may lag fragments until Coordinator reconcile PR; **by design** — layer (a) post-merge stays green.
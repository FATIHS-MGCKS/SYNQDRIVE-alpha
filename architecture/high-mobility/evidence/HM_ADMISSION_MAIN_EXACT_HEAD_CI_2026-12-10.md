# HM admission merge — `main` exact-head CI attestation

| Field | Value |
|-------|-------|
| **Commit** | `1091533de529112b461165f78bb7796045809244` |
| **PR** | [#2584](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2584) merge to `main` |
| **First observed** | 2026-12-10 ~01:38 (Europe/Berlin) |

## Status

| Field | Value |
|-------|-------|
| **CI state @ closeout refresh** | **NOT_CLEAN** — mixed `cancelled` jobs + `failure` on **CI gate (Master Dashboard certification)** on commit `1091533de` (52 check runs: 37 success, 15 non-success) |
| **PR #2586 base validation** | Exact-head CI **SUCCESS** 18/18 @ `96b3017c` on branch targeting this `main` base — see [`HM_ADMISSION_P1_PR_EXACT_HEAD_CI_2026-12-10.md`](HM_ADMISSION_P1_PR_EXACT_HEAD_CI_2026-12-10.md) |
| **Terminal SUCCESS on merge commit alone** | **NO** — do not equate PR-green with admission-merge-commit gate replay |

## Method

GitHub Check Runs API on ref `1091533de529112b461165f78bb7796045809244` / branch `main` (Cloud Agent verification). Subscription: `cursor-subscriptions` `sub_29aae35e-e15f-4dcc-a65b-83ba6564242e` on `main` (one-shot default branch).

## Closeout rule

Set `MAIN_EXACT_HEAD_CI=SUCCESS` with workflow run URL and job count only after the repository **CI gate (all critical jobs)** workflow reports success on this commit. Do not open recursive CI-only commits on `main` solely to refresh this attestation.
# HM admission merge — `main` exact-head CI attestation

| Field | Value |
|-------|-------|
| **Commit** | `1091533de529112b461165f78bb7796045809244` |
| **PR** | [#2584](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2584) merge to `main` |
| **First observed** | 2026-12-10 ~01:38 (Europe/Berlin) |

## Status

| Field | Value |
|-------|-------|
| **CI state @ attestation** | **IN_PROGRESS** |
| **Failed checks observed** | **0** (in-progress only) |
| **Terminal SUCCESS claimed** | **NO** — update this file when GitHub Actions completes |

## Method

GitHub Check Runs API on ref `1091533de529112b461165f78bb7796045809244` / branch `main` (Cloud Agent verification). Subscription: `cursor-subscriptions` `sub_29aae35e-e15f-4dcc-a65b-83ba6564242e` on `main` (one-shot default branch).

## Closeout rule

Set `MAIN_EXACT_HEAD_CI=SUCCESS` with workflow run URL and job count only after the repository **CI gate (all critical jobs)** workflow reports success on this commit. Do not open recursive CI-only commits on `main` solely to refresh this attestation.
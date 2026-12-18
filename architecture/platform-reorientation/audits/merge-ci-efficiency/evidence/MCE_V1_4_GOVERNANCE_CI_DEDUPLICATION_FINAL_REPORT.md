# MCE V1.4 — governance CI deduplication

**Date:** 2026-12-18 (Europe/Berlin) · **Operation:** `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` · **MOI runtime:** **RETIRED**

## Before (measured — pre-consolidation)

**Reference commit:** `2b8a39f27acbf53d6e27926a8987729e3ec8fdab` ([`cursor/coordinator-model-policy-amendment-b2f6`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/commit/2b8a39f27acbf53d6e27926a8987729e3ec8fdab)) — ledger-path PR with **four separate workflow runs** (four checkouts, four Node setups, duplicate validator scripts).

| Workflow run | Job | Started (UTC) | Completed (UTC) | Job wall time (s) |
|--------------|-----|---------------|-----------------|-------------------|
| [50275002551](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50275002551) | moi-ledger-validate | 10:23:26 | 10:23:43 | **17** |
| [50275002546](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50275002546) | moi-security-validate | 10:29:59 | 10:30:12 | **13** |
| [50275002598](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50275002598) | moi-ledger-render (dry-run) | 10:26:42 | 10:27:06 | **24** |
| [50275002754](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50275002754) | moi-certification-validate | 10:32:37 | 10:32:51 | **14** |

| Metric | Before (measured) |
|--------|-------------------|
| Distinct `pull_request` workflow runs (governance quartet) | **4** |
| Sum of per-job wall times (all jobs, not calendar span) | **68 s** |
| Verified duplicate `moi-ledger-validate.mjs` invocations per push/PR (certification + render + dedicated job) | **≥3** |
| Verified duplicate `moi-security-validate.mjs` (certification chain) | **≥2** |

## After (fill on exact-HEAD CI for this PR)

Append measured rows after merge-candidate CI completes on the PR head SHA (single `MOI governance validate` workflow run: one `governance-core` bundle + four gate jobs).

| Metric | After (measured) |
|--------|------------------|
| Distinct workflow runs (governance quartet triggers) | _TBD — exact-HEAD CI_ |
| Sum governance job wall times | _TBD_ |
| `moi-ledger-validate.mjs` executions in bundle job | **1** (by design) |
| `moi-security-validate.mjs` executions in bundle job | **1** (by design) |

## Design

- **Canonical workflow:** `.github/workflows/moi-governance-validate.yml`
- **Retired triggers:** `moi-certification-validate.yml`, `moi-ledger-validate.yml`, `moi-security-validate.yml`, `moi-ledger-render.yml` (removed — no parallel `pull_request` fires)
- **Preserved check identities:** job `name:` fields unchanged for branch protection / PR UI
- **#2757:** `resolveValidateMode` push/`pull_request` behavior unchanged; render dry-run **skipped on `push`** (same as legacy render workflow)
- **Branch protection / rulesets:** not modified in-repo (`baseline-main-required-checks.reference.json` unchanged); deploy gate contexts unchanged

## FINAL_REPORT (draft until post-CI + reviews)

```
DUPLICATE_VALIDATORS_REMOVED=4_workflow_triggers_consolidated_to_1; ledger_validate_script_dup_ge_3_to_1; security_script_dup_ge_2_to_1
TRIGGER_COVERAGE_PRESERVED=union(PR_paths); union(main_push_paths); workflow_dispatch
MANDATORY_GATES_PRESERVED=moi-ledger-validate;moi-security-validate;moi-certification-validate;moi-ledger-render (dry-run)
LEDGER_INTEGRITY=moi-ledger-validate+unit_tests+render_dry_run unchanged semantics; moi-ledger-pr-policy unchanged
SECURITY_VALIDATION=moi-security-validate.mjs unchanged; runtime retirement guards unchanged
MOI_RUNTIME_RETIRED=yes
MEASURED_CI_REDUCTION=before: 4 runs / 68s job wall sum @ 2b8a39f27; after: TBD exact-HEAD
INDEPENDENT_REVIEWS=pending
EXACT_HEAD_CI=pending
ADDITIONAL_COST=0
FINAL_VERDICT=pending
```
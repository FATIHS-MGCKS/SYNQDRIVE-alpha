# MOI Lite — terminal certification honesty remediation

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MOI_LITE_FINAL_FEATURE_FREEZE_SYSTEM_AUDIT_AND_TERMINAL_CERTIFICATION` (F3) |
| Findings | AUDIT-D-01, AUDIT-D-02, AUDIT-D-03 |
| `main` baseline (pre-fix) | `5b412592e6cfcbff303d2b640336a859ace94d45` |

## Changes

1. **Integration candidate cert** — static validators run in detached worktree at `integration_candidate_sha`; `mandatory_ci_verified` only when GitHub check-run `MOI integration candidate certification` succeeds on that SHA; otherwise `NOT_RUN_INTEGRATION_CI` with `integration_static_verified: true`.
2. **Head path-filter** — `MOI_PATH_FILTERED_CERTIFIED` sets `mandatory_ci_verified: false`, `moi_scoped_ci_verified: true`.
3. **Block gate** — `assertIntegrationCandidateCertified` requires `integration_static_verified`; optional `MOI_REQUIRE_INTEGRATION_CANDIDATE_CI=1` for check-run success.

## Certification class

| Class | Status |
|-------|--------|
| STATIC_AT_SHA | **YES** (ledger + security at candidate) |
| INTEGRATION_CHECK_RUN_ON_SHA | **Conditional** (requires workflow dispatch on candidate) |
| NORMAL_MODE | **NO** |
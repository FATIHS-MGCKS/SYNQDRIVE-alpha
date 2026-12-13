# MOI Lite — CI + security remediation (PR #2662)

| Field | Value |
|-------|-------|
| PR | [#2662](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2662) |
| Operation | `SYNQDRIVE_MOI_LITE_GAP_CLOSEOUT_SECURITY_AND_CI_REMEDIATION` |

## CI root causes

| Workflow run | Failure | Fix |
|--------------|---------|-----|
| 49051277248 | `event_id must be UUID v4: f3a8c1d2-…` | Valid fragment `fad729b3-19a4-44d0-8452-1b6b902fb220` |
| 49051277237 | Same validator | Same |
| 49051277253 | Ledger gate / integration validate | Same |

## Security

| Control | Status |
|---------|--------|
| Auth workflow main-only | `if: github.ref == refs/heads/main` + checkout `refs/heads/main` |
| Environment-bound secret | `environment: moi-trusted-auth` (Owner creates; main branch rule) |
| No misleading live auth | `SKIP_PREPROVISION` vs `LIVE_AUTH_SUCCESS` |
| Static workflow validators | `moi-auth-workflow-validate.mjs`, `workflow-credential-audit.mjs` |

## Attestation / merge integrity (reconciled)

| Requirement | Status |
|-------------|--------|
| Exact-HEAD CI on PR head | Queried when not fixture; `mandatory_ci_verified` explicit; strict gate via `MOI_REQUIRE_MANDATORY_CI=1` only |
| Integration candidate CI | **Not claimed** — `integration_candidate_ci.verification=NOT_RUN_SHADOW` |
| Ledger on candidate | Worktree render hash in equivalence record (live path) |
| Privileged merge | Disabled; equivalence + post-merge tree check implemented for LITE-04 |
| Merged content equivalence (live) | **Not verified** — no live merge in this operation |

**Independent security review:** APPROVE (no medium+ findings on remediation diff).
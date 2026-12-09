# USR-P3B.4C — Targeted product defect remediation

**PR:** [#2554](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2554)  
**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2`  
**Predecessor closeout:** **FAIL** @ `c73c023926008fd190c540a342e731e85a4a5ad6` (preserved — not rewritten)

## DEFECT-01 — MFA-reset HTTP 403

| Field | Value |
|-------|-------|
| **Root cause** | HTTP test helper `issueMfaResetStepUpSession` replaced challenge **GLOBAL** grant with action-scoped `MFA_RESET_OTHER_USER` grant. `SecurityGovernanceController.resetMfa` applies **two** step-up gates: `MasterAdminMfaGuard(MASTER_USER_MANAGEMENT)` then `StepUpGuard(MFA_RESET_OTHER_USER)`. Scoped grant fails `validateGrant` for `MASTER_USER_MANAGEMENT` → HTTP **403** (`STEP_UP_EXPIRED` / `STEP_UP_REQUIRED`). |
| **Classification** | **B** — invalid test fixture; production dual-guard contract matches R10-D challenge GLOBAL pattern. |
| **Fix** | Align helper with `issueRevokeStepUpSession(..., 'GLOBAL')` / `issueMasterPrivilegedHttpSession`. |
| **CI reference** | Run `48186093073`, job `147903448391` — **FAIL** before fix. |

## DEFECT-02 — D01 delete button not disabled

| Field | Value |
|-------|-------|
| **Root cause** | `governed-deletion-unresolved-store` is external to React; `recordGovernedDeletionUncertainOutcome` updated Map without notifying `UserDetailDrawer`, so `deleteOutcomeUnresolved` stayed false until unrelated re-render. |
| **Classification** | **A** — frontend lifecycle defect (store subscription missing). |
| **Fix** | `subscribeGovernedDeletionUnresolved` + revision counter; `UserDetailDrawer` uses `useSyncExternalStore`. |
| **CI reference** | Run `48186092976`, Vitest job `147905284402` — D01 **FAIL** (224/225) before fix. |

## Local regression (agent VM)

| Gate | Result |
|------|--------|
| `UserDetailDrawer.deletion-seal-b1.ui.test.tsx` (D01 subset file) | **PASS** (6/6) |
| `usr-p3b4-seal-d-vitest-gate.sh` | **PASS** 225/225, 42 files |
| `p3b4_http_contract` PostgreSQL | **NOT_RUN** (no Docker disposable PG on agent VM) |
| `validate-module-registry.sh` | **PASS** |

## Exact-head policy

New certification required on remediation push SHA. Do **not** reuse green workflows @ `c73c023` for MFA or D01 proof.
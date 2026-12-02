# USR-P3B.4 — Central Security & Access user-management frontend integration

**Workstream:** `MASTER_ADMIN_USERS_AND_IAM`  
**Package:** `USR-P3B4_FRONTEND_INTEGRATION`  
**Status:** IMPLEMENTED (repository); **not merged / deployed / production-certified**

## Owner decisions (binding)

| ID | Decision |
|----|----------|
| **USR-P3B4-OWN-01** | `EXISTING_DELETION_SECURITY_PARITY` |
| **USR-P3B4-OWN-02** | `MASTER_BILLING_OUT_OF_SCOPE` |

## Scope delivered

- Extended `api.admin.securityAccess` for P3B.1–P3B.3 central mutations and role-access read.
- B01 read-model: `membershipId`, `organizationStatus`, `organizationRoleId` on user detail memberships.
- B01.3 optional `securityOperationId` on session revoke HTTP bodies (backward compatible).
- Unified privileged orchestration via `master-security-governance-admission.ts` + extended `useMasterIdentityPrivilegedMutations`.
- UI: `GlobalAccountLifecyclePanel`, `MembershipGovernanceSection`, `EffectiveAccessDrawer`; hardened sessions/MFA/delete in `UserDetailDrawer`.

## Predecessor baseline (unchanged obligation)

Four-segment IAM PostgreSQL gate: **369 / 51 / 0 skips** (`usr-p3a3-postgres-gate.sh`).

## Repair pass (USR-P3B.4B implementation repair)

| Item | Outcome |
|------|---------|
| **R01 protected inventory** | `hardcoded-copy-inventory.json` restored to `origin/main`; `git diff origin/main --` empty (0 bytes). `i18n:check:ci` read-only: inventory not written. |
| **R02 nine-locale governance** | Native governance strings in `de/pl/fr/cs/nl/es/tr/it`; EN keys extended for effective-access UI; `master-security-access-governance-locale.runtime.ui.test.tsx`. |
| **R03 operation identity** | `useConfirmedOperationId` for MFA reset, revoke-all, delete; session revoke map per session; drawer clears all pending on user change. |
| **R04 ambiguous retry** | `master-security-privileged-retry.ts`; deletion `allowAmbiguousRetry: false`. |
| **R06 effective access** | Fetch-generation stale guard; module permission flattening; expandable authoritative list. |
| **R07 membership/roles** | Paginated org load; `admin.securityAccess.listOrgRoles`; stale role fetch generations. |
| **Frontend vitest** | `src/master/security-access`: **83 tests / 19 files** (local, 2026-12-02 CET). |

### SEAL-A HTTP contract repair + residual closeout (2026-12-02)

- Repaired then completed R10 residuals A-R01–A07 in `usr-p3b4-http-contract.postgres.integration.spec.ts` (**19** PostgreSQL HTTP tests, **19/19** pass).
- `origin/main` integrated at `49bcd5f22`; merge-base equals latest main; combined gate local **388/52**, `COMBINED_GATE_EXIT_CODE=0`, `COMBINED_REQUIRED_SKIPS=0`.
- Evidence: `USR_P3B4_R10_HTTP_CROSSWALK.md`; `USR_P3B4_FA01_FA50_CROSSWALK.md` (FA14/27/40/41/49 corrected to PARTIAL).
- **A-R02 note:** scoped `REVOKE_OTHER_USER_SESSIONS` grant validates via `IamMfaStepUpService`; session-revoke HTTP dual-guard admits GLOBAL header only (scoped-only header → 403 without policy change).

### C01–C04 closure pass (2026-12-02)

- Privileged executor: pending overwrite guard, step-up vs ambiguous retention split, ambiguous retry preflight, refresh-after-success isolation.
- Global lifecycle: confirmed operation IDs, eligibility/access chips, mapped governance errors.
- R10: `usr-p3b4-http-contract.postgres.integration.spec.ts` added to P3B.3 gate manifest (A,B,D,F,G).
- Frontend: **87 tests / 20 files** in `src/master/security-access` (local vitest).

### SEAL-A acceptance (owner CI rerun, frozen HEAD `7978d5335`)

- Vehicle Detail Typecheck + critical aggregate **SUCCESS** on attempt 2 (run `46822564307`); `USR-P3B4-CI-01` not applied.
- Combined PostgreSQL exact-HEAD: **391/52/0** (CI job `143259788723`).
- SEAL-A product certification **accepted**; no R10 scope reopen.

### SEAL-B bounded product completion (this pass)

| Area | Evidence |
|------|----------|
| B01 executor | `retryPendingAfterStepUp` (STEP_UP only) + `retryPendingAfterAmbiguousTransport`; `PrivilegedOperationRecoveryBanner`; governance lifecycle vitest |
| B02 global lifecycle | Hooks-order fix; `organizationAccessUsable` chip; confirm-time operation IDs; `GlobalAccountLifecyclePanel.ui.test.tsx` |
| B03 membership | Paginated `fetchAllOrgRolesForOrganization`; scoped `useConfirmedOperationId`; org util test |
| B04 effective access | `formatEffectiveRoleVersionLabel` (no `[object Object]`) |
| B06 deletion | Unknown outcome banner + read-only reconcile; ambiguous delete test in `UserDetailDrawer.privileged-actions.ui.test.tsx` |
| B07 refresh | `SecurityAccessHub` → user list generation + attention summary; refresh failure toast (no mutation replay) |
| i18n | 6 new keys × 9 locales; `npm run i18n:check:ci` PASS |

- Frontend vitest `src/master/security-access`: **93 tests / 23 files** (local, 2026-12-02 CET).

### Remaining acceptance gaps (merge hold)

- **R10** dedicated PostgreSQL HTTP evidence for B01 membershipId + session `securityOperationId` matrix (A–L) not fully added in this pass (service unit test only for membershipId).
- **R11** FA01–FA50 executable crosswalk not complete.
- **R12** Playwright/browser screenshot acceptance not executed.
- **Four-segment PostgreSQL gate** not re-certified locally in this VM (run hung; rely on CI).

## Certification

Local gate execution and PR CI are recorded on the implementation PR branch HEAD — not claimed as merge/deploy/production.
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

### Remaining acceptance gaps (merge hold) — **superseded for R10/gate status (2026-12-03 CET)**

> **Authoritative (post–SEAL-A):** R10 HTTP contract PostgreSQL evidence is **complete** on frozen SEAL-A HEAD `7978d5335` (22 tests; crosswalk `USR_P3B4_R10_HTTP_CROSSWALK.md`). Combined four-segment PostgreSQL gate **391/52/0** is **certified** on SEAL-A exact-HEAD CI job `143259788723`. The bullets below remain historically accurate for the original SEAL-B attempt only.

- **R10** dedicated PostgreSQL HTTP evidence for B01 membershipId + session `securityOperationId` matrix (A–L) not fully added in this pass (service unit test only for membershipId). *(Historical — superseded by SEAL-A acceptance.)*
- **R11** FA01–FA50 executable crosswalk not complete.
- **R12** Playwright/browser screenshot acceptance not executed.
- **Four-segment PostgreSQL gate** not re-certified locally in this VM (run hung; rely on CI). *(Historical — superseded; see SEAL-B1 gate attestation below.)*

### SEAL-B1 bounded privileged-operation safety repair (2026-12-03 CET)

**Branch HEAD (pre-push baseline):** `af19532b5` → superseded by SEAL-B1 commit on PR **#2554** (`cursor/usr-p3b4-frontend-implementation-44c2`).

| B1 area | Repair |
|---------|--------|
| B1-01 | Canonical executor retains `retentionKind` across step-up ↔ ambiguous transitions; immutable pending envelope; deletion ambiguous → `governed-deletion-unresolved-store` (no generic ambiguous replay) |
| B1-02 | `useConfirmedOperationId` stable return + arm-once; dialog confirm-time IDs |
| B1-03 | `master-security-dialog-admission` (dialog generation + optional membership scope); membership assign/invite/role + user drawer MFA/delete/revoke-all |
| B1-04 | Unresolved deletion blocks dispatch admission; UI banner persists; reconcile uses `refreshAuthoritative({ preserveDetailOnError: true })`; does not auto-clear unknown |
| B1-06 | `refreshAuthoritative` explicit `success` \| `not_found` \| `failed` \| `stale` |
| i18n | `userDetail.delete.reconcileInconclusive` × 9 locales |

**Frontend vitest** `src/master/security-access`: **110 tests / 28 files** (local, 2026-12-03 CET).

**PostgreSQL four-segment gate** (exact-HEAD after SEAL-B1 commit): local `usr-p3a3-postgres-gate.sh --mandatory-four-segment 1` **PASS** (`COMBINED_GATE_EXIT_CODE=0`).

**SEAL-B1 scope explicitly not delivered (historical):** membership UI completeness, effective-access presentation, full cross-surface refresh — **addressed in SEAL-B2 below**; FA01–FA50 browser acceptance and merge/deploy remain open.

### SEAL-B2 bounded functional UI completion (2026-12-04 CET)

**Predecessor B1 HEAD:** `83c71e8f5056775175ed00bbc4d84f72b92d7df3` (infrastructure rerun superseded prior Vehicle/Legal typecheck HOLD — GitHub runs `47258938914`, `47258938746` SUCCESS).

| B2 area | Delivery |
|---------|----------|
| B2.1 Global lifecycle | Authoritative status chips (identity eligibility vs org access usability); fail-closed missing lifecycle; deactivate/suspend/reactivate via existing executor; localized rejection via existing codes |
| B2.2 Membership workflows | Assign/invite confirm guards (org/role loading, errors, stale IDs, empty lists); suspend/reactivate/remove/scoped dialogs; `effectiveAccessRevision` bump on authoritative membership change |
| B2.3 Effective access | Context IDs; org/global/membership status; separate authoritative vs runtime permission lists; privileged/denied/decision reasons; `overridesEnforcedByRuntimeAuthority === false` limitation |
| B2.4 Refresh | Session revoke-all path aligned with `onUsersListRefresh` / `onAuthoritativeChanged`; read-failure toast without mutation replay (B1 contract preserved) |
| B2.5 UX/i18n | Nine-locale keys for membership/effective-access states (`npm run i18n:check:ci` read-only PASS) |

**Executable crosswalk:** `USR_P3B4_SEAL_B2_EXECUTABLE_CROSSWALK.md`

**SEAL-B2 scope explicitly not delivered:** FA01–FA50 browser matrix (SEAL-C), permanent Security & Access frontend CI binding (SEAL-D), merge/deploy.

### SEAL-B1 terminal closeout — F26–F30 (2026-12-03 CET)

| Defect | Repair |
|--------|--------|
| **F26** | Governed deletion **step-up retry allowed**; ambiguous generic replay still blocked; API-bound tests in `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` |
| **F27** | `authDispatchIdentityAllowsAmbiguousRetry`; retain/step-up auth predicates; `auth-api-transport.continuity.test.ts` with real MFA admission |
| **F28** | Owner claim enforcement + domain-scoped release; `useMasterIdentityPrivilegedMutations.step-up-owner.test.ts` |
| **F29** | Dialog origins decoupled from `identityMutations` / `pendingRevision`; global lifecycle + membership admission wiring |
| **F30** | Actor-scoped unresolved store (no access tokens); original dispatch actor binding |

**Executable crosswalk:** `USR_P3B4_SEAL_B1_EXECUTABLE_CROSSWALK.md` — **44/44 PASS** (2026-12-03 CET final bounded B1 acceptance).

**Frontend vitest (SEAL-B1 mandatory):** 153 tests / 37 files (security-access + continuity + MFA orchestration + step-up scope). **Security-access-only:** 140 tests / 34 files.

**R01–R05:** token-rotation integration test, scoped App origin invalidation, dialog-origin O01–O09 unit matrix, real-router deletion integration, 44-row crosswalk restored.

## Certification

Local gate execution and PR CI are recorded on the implementation PR branch HEAD — not claimed as merge/deploy/production.
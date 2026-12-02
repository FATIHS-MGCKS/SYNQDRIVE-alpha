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

### SEAL-A HTTP contract repair (2026-12-02)

- Repaired `usr-p3b4-http-contract.postgres.integration.spec.ts`: explicit dual membership seed, canonical target session issuance, no early-return false passes, authenticated 403 matrix, action-specific step-up negative proof, DTO min/max validation, R10 A–L (15 HTTP tests).
- Evidence: `USR_P3B4_R10_HTTP_CROSSWALK.md`; restored `USR_P3B4_FA01_FA50_CROSSWALK.md` (50 original FA rows).
- CI note: run `46781400009` on predecessor `66caaa659` failed when P3B4 suite contained invalid fixtures (addressed in this repair).

### C01–C04 closure pass (2026-12-02)

- Privileged executor: pending overwrite guard, step-up vs ambiguous retention split, ambiguous retry preflight, refresh-after-success isolation.
- Global lifecycle: confirmed operation IDs, eligibility/access chips, mapped governance errors.
- R10: `usr-p3b4-http-contract.postgres.integration.spec.ts` added to P3B.3 gate manifest (A,B,D,F,G).
- Frontend: **87 tests / 20 files** in `src/master/security-access` (local vitest).

### Remaining acceptance gaps (merge hold)

- **R10** dedicated PostgreSQL HTTP evidence for B01 membershipId + session `securityOperationId` matrix (A–L) not fully added in this pass (service unit test only for membershipId).
- **R11** FA01–FA50 executable crosswalk not complete.
- **R12** Playwright/browser screenshot acceptance not executed.
- **Four-segment PostgreSQL gate** not re-certified locally in this VM (run hung; rely on CI).

## Certification

Local gate execution and PR CI are recorded on the implementation PR branch HEAD — not claimed as merge/deploy/production.
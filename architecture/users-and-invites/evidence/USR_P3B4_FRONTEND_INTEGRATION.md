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

## Certification

Local gate execution and PR CI are recorded on the implementation PR branch HEAD — not claimed as merge/deploy/production.
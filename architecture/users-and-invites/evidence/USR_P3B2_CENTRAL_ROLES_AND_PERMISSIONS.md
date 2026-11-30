# USR-P3B.2 — Central Master Admin organization roles and effective permissions

**Workstream:** `USR_P3B_ROLES_AND_ACCESS_LIFECYCLE`  
**Package:** `USR_P3B2_CENTRAL_ROLES_AND_PERMISSIONS`  
**Base main SHA:** `c7975b192c653956c525e66e64c99ce54c611336` (merge of PR #2546)  
**Authorization:** implementation + scoped product PR only — **no merge, deploy, workflow YAML extension, or mandatory CI arm.**

## Canonical reuse (no parallel authority)

| Concern | Authority |
|---------|-----------|
| Role definitions / versions | `OrganizationRoleService`, `OrganizationRoleVersionService` |
| Effective permissions | `computeEffectiveAccess` (`effective-access-engine`) |
| Membership lifecycle | unchanged P3B.1 boundaries — role change requires **ACTIVE** membership |
| Session invalidation | `IamSessionPolicyService.enqueueInTransactionWithAuthoritativeInvalidation` + `resolveMembershipSessionTriggers` |
| Privileged actor | `assertPrivilegedMasterAdminActorInTx` (shared with P3B.1) |
| Durable audit / idempotency | `MasterAdminAuditDeliveryService` + `master_security_membership_role_operation` binding |
| Last effective admin | `assignRoleToMembershipInTransaction` (P3B.1 S02 lock + `assertNotLastEffectiveOrgAdmin`) |

**Parallel authority:** **NO** (`MasterSecurityMembershipRoleService` adapter only).

## HTTP contract (new)

| Method | Path | Step-up |
|--------|------|---------|
| GET | `/api/v1/admin/security/users/:userId/memberships/:membershipId/role-access` | MFA gate only (read) |
| POST | `/api/v1/admin/security/users/:userId/memberships/:membershipId/role` | `MASTER_USER_MANAGEMENT` |

DTO: `dto/master-security-membership-role.dto.ts` (`idempotencyKey`, `organizationRoleId`, optional `assignmentMode`, `pinnedRoleVersionId`, `reason`).

## Transaction call graph (role change)

```
POST role
 └─ prisma.$transaction
     ├─ acquireSecurityOperationAdmissionLock(securityOperationId)
     ├─ admitOrReplayInTx (MA audit outbox binding + roleOperationResult metadata)
     ├─ acquireCanonicalSecurityMutationLocks(org, target, actor)
     ├─ assertPrivilegedMasterAdminActorInTx
     ├─ assertOrganizationActiveInTx / assertTargetUserActiveInTx
     ├─ assertCentralRoleChangeAdmissionInTx (ACTIVE membership only)
     ├─ assertMasterSecurityCrossActionConflictFree (shared operation id across P3B.1/P3B.2)
     ├─ OrganizationRoleVersionService.assignRoleToMembershipInTransaction
     │    └─ resolveAssignableRoleAdmissionInTransaction (fresh role/version/permission snapshot under lock)
     ├─ IamSessionPolicyService.enqueueInTransactionWithAuthoritativeInvalidation
     ├─ IamAuditService.enqueueInTransaction (ROLE_ASSIGNED)
     └─ persistAuthoritativeAuditIntent (metadata: operationBinding + roleOperationResult)
post-commit: process session intents + IAM outbox
```

## Local PostgreSQL execution

**Opt-in env:** `USR_P3B2_CENTRAL_ROLES_PG=1`  
**Gate (local only):** `backend/scripts/test/usr-p3b2-postgres-gate.sh`  
**Evidence validator:** `backend/scripts/test/usr-p3b2-postgres-gate-evidence.mjs`  
**Negative harness:** `backend/scripts/test/usr-p3b2-postgres-gate-evidence-negative-harness.sh`  
**Manifest:** `backend/scripts/test/usr-p3b2-gate-suite-manifest.json` (**12 suites** — incl. `p3b2_protected_http_runtime`, `org_role_publication_fence`)  
**Owner CI decision:** **USR-P3B-OWN-CI-02** = **OWNER_APPROVED** (see `decisions/DECISION_REGISTER.md`)  
**Mandatory product gate:** `backend/scripts/test/usr-p3a3-postgres-gate.sh` child segment **P3B.2** (`USR_P3B2_CENTRAL_ROLES_PG=1` forced by parent — not optional)  
**Combined validator:** `usr-p3a3-p3b1-combined-gate-evidence.mjs` — **P3A (≥119) + P3B.1 (≥85) + P3B.2 (≥40)** → **≥254** tests, **≥30** suites, **0** required skips  
**S01 runtime read:** distinguishes `configuredOverrideProjection` vs `runtimeGuardEffective` (`overridesEnforcedByRuntimeAuthority=false`; matches `PermissionsGuard` / `OrganizationMembership.permissions`)  
**S03 barriers:** `usr-p3b2-role-last-admin-barriers.postgres.integration.spec.ts` (six controlled winner-order cases; B2/C2 use canonical `suspendMembership` / `removeMembership`)  
**W01 publication fence:** `organization-role-change-publication-fence.postgres.integration.spec.ts` + `OrganizationRoleChangeService.revalidatePublicationImpactsUnderLock`; preview hash binds membership impact contract  
**W02 writer admission:** atomic `deleteRole` in-use check + `createApprovedVersion` snapshot under canonical lock  
**W03 protected HTTP:** `usr-p3b2-protected-http-runtime.postgres.integration.spec.ts` (PermissionsGuard bookings + StationScopeGuard stations + unrelated-org session)  
**W04 HTTP security:** RP14 missing step-up / wrong-session-family in `usr-p3b2-role-http-evidence.postgres.integration.spec.ts`

**Mandatory GitHub CI:** **WIRED** via existing `usr-p3a-postgres-ci.yml` parent gate (no workflow YAML mutation).

## RP01–RP30 acceptance matrix (binding)

Statuses: **PASS** | **FAIL** | **NOT_EXECUTED**

| ID | Verdict | Suite / evidence |
|----|---------|------------------|
| RP01 | PASS | `usr-p3b2-central-roles.postgres.integration.spec.ts` |
| RP02 | PASS | same |
| RP03 | PASS | `usr-p3b2-role-assignment-evidence.postgres.integration.spec.ts` |
| RP04 | PASS | same |
| RP05 | PASS | same |
| RP06 | PASS | `usr-p3b2-central-roles.postgres.integration.spec.ts` |
| RP07 | PASS | same |
| RP08 | PASS | same |
| RP09 | PASS | same |
| RP10 | PASS | `usr-p3b2-role-assignment-evidence.postgres.integration.spec.ts` |
| RP11 | PASS | same |
| RP12 | PASS | `usr-p3b2-role-assignment-evidence.postgres.integration.spec.ts` + `usr-p3b2-role-http-evidence.postgres.integration.spec.ts` (HTTP DTO) |
| RP13 | PASS | `usr-p3b2-role-http-evidence.postgres.integration.spec.ts` |
| RP14 | PASS | same |
| RP15 | PASS | `usr-p3b2-role-actor-races.postgres.integration.spec.ts` |
| RP16 | PASS | `usr-p3b2-role-session-access.postgres.integration.spec.ts` |
| RP17 | PASS | same |
| RP18 | PASS | same |
| RP19 | PASS | `usr-p3b2-role-last-admin-races.postgres.integration.spec.ts` |
| RP20 | PASS | `usr-p3b2-role-assignment-evidence.postgres.integration.spec.ts` |
| RP21 | PASS | `usr-p3b2-role-last-admin-races.postgres.integration.spec.ts` |
| RP22 | PASS | same |
| RP23 | PASS | same |
| RP24 | PASS | `usr-p3b2-role-idempotency.postgres.integration.spec.ts` |
| RP25 | PASS | `usr-p3b2-central-roles.postgres.integration.spec.ts` |
| RP26 | PASS | same |
| RP27 | PASS | `usr-p3b2-role-idempotency.postgres.integration.spec.ts` |
| RP28 | PASS | same |
| RP29 | PASS | same |
| RP30 | PASS | `usr-p3b2-rp30-gate-regression.postgres.integration.spec.ts` |

**Pass count (executed):** 30  
**Fail count:** 0  
**Not executed:** 0

## Schema / migrations

**SCHEMA_CHANGES:** none  
**MIGRATIONS:** none

## Owner decisions required

- Wire P3B.2 mandatory suites into GitHub combined gate without shrinking 204-test P3A+P3B.1 floor.

## P3B.1 documentation reconciliation

P3B.1 remains **certified at merge** `c7975b192…`. P3B.2 does not supersede P3B.1 certification; it extends Master Admin security with role assignment adapter only.
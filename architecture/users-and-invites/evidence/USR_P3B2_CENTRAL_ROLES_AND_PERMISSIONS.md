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
     ├─ OrganizationRoleVersionService.assignRoleToMembershipInTransaction (skipLockAcquisition)
     ├─ IamSessionPolicyService.enqueueInTransactionWithAuthoritativeInvalidation
     ├─ IamAuditService.enqueueInTransaction (ROLE_ASSIGNED)
     └─ persistAuthoritativeAuditIntent (metadata: operationBinding + roleOperationResult)
post-commit: process session intents + IAM outbox
```

## Local PostgreSQL execution

**Opt-in env:** `USR_P3B2_CENTRAL_ROLES_PG=1`  
**Gate (local only):** `backend/scripts/test/usr-p3b2-postgres-gate.sh`  
**Manifest:** `backend/scripts/test/usr-p3b2-gate-suite-manifest.json` (1 suite, 8 cases at first delivery)  
**Tested product SHA:** `7aad51570eaf5db99923d7ebbd481f77a99f87e4`  
**Log artifacts:** `/opt/cursor/artifacts/p3b2-postgres-gate-7aad515.log`, `/opt/cursor/artifacts/p3b1-regression-after-p3b2-v2.log`

**Mandatory GitHub CI:** **NOT_WIRED** (owner approval required per workstream scope).  
**Recommended minimal CI integration (proposal):** add optional workflow job or extend combined gate manifest after owner review — do **not** weaken existing 204-test P3A+P3B.1 baseline.

## RP01–RP30 acceptance matrix (binding)

Statuses: **PASS** | **FAIL** | **NOT_EXECUTED**

| ID | Verdict | Suite / evidence |
|----|---------|------------------|
| RP01 | PASS | `usr-p3b2-central-roles.postgres.integration.spec.ts` — authorized role change |
| RP02 | PASS | same — `getMembershipRoleAccess` read contract |
| RP03 | NOT_EXECUTED | custom org role assignment — reuse org role engine; no dedicated P3B.2 case yet |
| RP04 | NOT_EXECUTED | pinned vs FOLLOW_LATEST — no dedicated assertion suite |
| RP05 | NOT_EXECUTED | retired / ineligible version denial |
| RP06 | PASS | cross-org role id denied (`ORGANIZATION_ROLE_NOT_FOUND`) |
| RP07 | PASS | membership user mismatch |
| RP08 | PASS | non-ACTIVE membership blocked |
| RP09 | PASS | non-ACTIVE organization blocked |
| RP10 | NOT_EXECUTED | global identity/credential preservation audit |
| RP11 | NOT_EXECUTED | unrelated membership preservation |
| RP12 | NOT_EXECUTED | platform escalation — enforced by design (no platform fields on DTO); no negative test |
| RP13 | NOT_EXECUTED | HTTP/guard unauthorized actor |
| RP14 | NOT_EXECUTED | step-up / family guards on role POST |
| RP15 | NOT_EXECUTED | family-only revocation race on role mutation |
| RP16 | NOT_EXECUTED | immediate permission downgrade on protected request |
| RP17 | NOT_EXECUTED | refresh cannot restore removed privileges |
| RP18 | NOT_EXECUTED | fresh session permission parity |
| RP19 | NOT_EXECUTED | last-effective-admin on central role POST (inherited via `assignRoleToMembershipInTransaction`) |
| RP20 | NOT_EXECUTED | custom effective-admin semantics |
| RP21 | NOT_EXECUTED | concurrent cross-target role downgrade |
| RP22 | NOT_EXECUTED | concurrent role vs lifecycle |
| RP23 | NOT_EXECUTED | both winner orders |
| RP24 | PARTIAL | single-tx path implemented; no isolated persistence-failure injection |
| RP25 | PASS | idempotent replay |
| RP26 | PASS | changed-payload conflict |
| RP27 | NOT_EXECUTED | concurrent duplicate + lost-ack |
| RP28 | NOT_EXECUTED | audit delivery failure recovery |
| RP29 | NOT_EXECUTED | durable audit accountability matrix |
| RP30 | PARTIAL | P3B.1 gate **85/85** @ harness fix; full P3A+P3B.1 combined **204** not re-run this package |

**Pass count (executed):** 8  
**Fail count:** 0  
**Not executed:** 22 (plus partial RP24)

## Schema / migrations

**SCHEMA_CHANGES:** none  
**MIGRATIONS:** none

## Owner decisions required

- Wire P3B.2 mandatory suites into GitHub combined gate without shrinking 204-test P3A+P3B.1 floor.
- Expand RP03–RP23 HTTP and concurrency proof packages (optional follow-up PRs within P3B.2 or seal pass).

## P3B.1 documentation reconciliation

P3B.1 remains **certified at merge** `c7975b192…` / head `42380915…`. P3B.2 does not supersede P3B.1 certification; it extends Master Admin security with role assignment adapter only.
# USR-P3B.1 — Central Master Admin membership lifecycle (repository evidence)

**Workstream:** `USR_P3B_ROLES_AND_ACCESS_LIFECYCLE`  
**Package:** `USR_P3B1_CENTRAL_MEMBERSHIP_MANAGEMENT`  
**Authorization:** owner attestation recorded 2026-11-29 — implementation only; **no merge, deploy, or flag arm claimed.**

## Owner decisions (USR-P3B)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B-OWN-01** | **OWNER_APPROVED** | `DIRECT_ASSIGNMENT_AND_INVITATION` |
| **USR-P3B-OWN-02** | **OWNER_APPROVED** | Distinct global `INACTIVE` vs `SUSPENDED` (lifecycle unchanged; membership ops preserve global status) |
| **USR-P3B-OWN-03** | **OWNER_APPROVED** | `ACTIVE_ORGANIZATIONS_ONLY` for access-granting ops |
| **USR-P3B-OWN-04** | **OWNER_APPROVED** | `MASTER_ADMIN_PROMOTION_DEFAULT_DENY` — no platform-role promotion on these routes |

## Canonical reuse

| Concern | Authority |
|---------|-----------|
| Membership lifecycle | `IamMembershipLifecycleService` |
| Invitations | `OrganizationInviteService` |
| Org roles | `OrganizationRoleService` |
| Audit | `MasterAdminAuditDeliveryService` + outbox idempotency (`master_security_membership_operation`) |
| Last admin | `org-admin-protection.util` (B07: globally non-`ACTIVE` users excluded from effective-admin count) |

**Parallel authority:** none (`MasterSecurityMembershipService` is an adapter only).

## HTTP contract (`/api/v1/admin/security`)

| Method | Path | Step-up |
|--------|------|---------|
| POST | `users/:userId/memberships/assign` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/memberships/invite` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/memberships/:membershipId/suspend` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/memberships/:membershipId/reactivate` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/memberships/:membershipId/remove` | `MASTER_USER_MANAGEMENT` |

DTO allowlists: `dto/master-security-membership.dto.ts`. Idempotency: client `idempotencyKey` → `securityOperationId` + audit outbox binding.

## Local PostgreSQL execution (agent)

**Opt-in:** `USR_P3B1_CENTRAL_MEMBERSHIP_PG=1`  
**Suite:** `usr-p3b1-central-membership.postgres.integration.spec.ts`  
**Disposable DB:** loopback `usr_p2_*` + IAM parity SQL (same preflight as USR-P2/P3A)  
**Gate:** `backend/scripts/test/usr-p3b1-postgres-gate.sh`  
**Result (safety seal @ `020af31ca`):** **8/8 PASS**, exit **0** (assign, idempotency, suspension assign block, last-admin remove denial, org inactive, cross-user membership, effective-admin count, replay).

**P3A regression gate (@ `020af31ca`):** `usr-p3a3-postgres-gate.sh` → **11/11 suites, 119/119 tests**, exit **0** (evidence: `/opt/cursor/artifacts/usr-p3a3-gate-r08.log`).

## ATOMIC_MEMBERSHIP_SAFETY_SEAL (2026-11-29)

### Transaction call graph (assign / invite grants)

```
POST assign|invite
 └─ prisma.$transaction
     ├─ acquireSecurityOperationAdmissionLock(securityOperationId)
     ├─ readIdempotentReplayInTx → return if audit outbox binding matches
     ├─ acquireCanonicalSecurityMutationLocks(org,user,actor)
     ├─ assertOrganizationActiveForGrantInTx
     ├─ assertTargetUserActiveInTx
     ├─ ensureDefaultRoles (tx client)
     ├─ assign: applyJoinInTransaction (+ org role permissions in join payload)
     │   invite: persistNewInviteInTransaction (+ provisionedUserId binding)
     └─ persistAuthoritativeAuditIntent (same tx — MA outbox binding + result metadata)
post-commit: iamAudit.processOutboxIds; invite ensureInviteDeliveryContinuity
```

**Scoped ops (suspend / remove / reactivate) — single transaction:**

```
POST suspend|remove|reactivate
 └─ prisma.$transaction
     ├─ acquireSecurityOperationAdmissionLock + readIdempotentReplayInTx
     ├─ acquireCanonicalSecurityMutationLocks(org,user,actor)
     ├─ re-read membership by id (user/org binding)
     ├─ suspend|remove: applyLeaverInTransaction (skip outer lock — in-tx locks held)
     │   reactivate: assertOrganizationActive + assertTargetUserActive + applyReactivateInTransaction (preferFreshRoleFields)
     ├─ persistAuthoritativeAuditIntent (MA outbox + operation metadata)
     └─ return mutation | replay
post-commit: commitLifecycleSideEffects (session intents, IAM audit outbox, notification); MA immediate delivery best-effort
```

Canonical `IamMembershipLifecycleService.reactivate` now acquires locks and uses `applyReactivateInTransaction` with fresh membership read (no stale preflight role fields on MA path).

### Direct assignment state matrix (C03)

| Existing `MembershipStatus` | `assign` |
|----------------------------|----------|
| none | `applyJoinInTransaction` → ACTIVE |
| ACTIVE | `MEMBERSHIP_ALREADY_ACTIVE` |
| INVITED | `MEMBERSHIP_INVITE_PENDING` |
| REACTIVATION_REQUIRED | `MEMBERSHIP_REACTIVATION_REQUIRED` |
| SUSPENDED, OFFBOARDING | `MEMBERSHIP_ASSIGN_BLOCKED` |
| REMOVED | `MEMBERSHIP_REMOVED_ISOLATION` |

### Response contract (invite R06)

`membershipId` may be **null** when no membership row exists; `inviteId` is always the authoritative invite identifier.

### G01 inventory

`frontend/src/i18n/hardcoded-copy-inventory.json` restored from `origin/main` (empty base-aware diff).

## Acceptance matrix M01–M30 (traceability)

**Gate:** `backend/scripts/test/usr-p3b1-postgres-gate.sh` — **4 suites / 53 tests / 0 required skips** (structured manifest + evidence validator). **M01–M30** executed in `usr-p3b1-m01-m30.postgres.integration.spec.ts` (30/30 PASS on candidate HEAD).

| ID | REQUIREMENT (summary) | TEST_SUITE | TEST_CASE | EXECUTION_RESULT | VERDICT |
|----|------------------------|------------|-----------|------------------|---------|
| M01 | Direct assign | `usr-p3b1-m01-m30.postgres.integration.spec` | M01 | PG gate | **PASS** |
| M02 | Central invite | same | M02 | PG gate | **PASS** |
| M03 | Active membership conflict | same | M03 | PG gate | **PASS** |
| M04 | Global identity preserved | same | M04 | PG gate | **PASS** |
| M05 | Cross-org isolation | same | M05 | PG gate | **PASS** |
| M06 | Credentials on suspend | same | M06 | PG gate | **PASS** |
| M07 | Suspend transition | same | M07 | PG gate | **PASS** |
| M08 | Suspended blocks assign | same | M08 | PG gate | **PASS** |
| M09 | Reactivate ACTIVE | same | M09 | PG gate | **PASS** |
| M10 | Reactivate session policy | same | M10 | PG gate | **PASS** |
| M11 | Remove isolation | same | M11 | PG gate | **PASS** |
| M12 | REMOVED blocks assign | same | M12 | PG gate | **PASS** |
| M13 | INVITED blocks assign | same | M13 | PG gate | **PASS** |
| M14 | Wrong user membershipId | same | M14 | PG gate | **PASS** |
| M15 | Wrong org role | same | M15 | PG gate | **PASS** |
| M16 | Unauthenticated HTTP | same | M16 | real HTTP harness | **PASS** |
| M17 | Missing step-up | same | M17 | real HTTP harness | **PASS** |
| M18 | Invalid step-up | same | M18 | real HTTP harness | **PASS** |
| M19 | Non-ACTIVE org assign | same | M19 | PG gate | **PASS** |
| M20 | Non-ACTIVE org reactivate | same | M20 | PG gate | **PASS** |
| M21 | Last admin remove | same | M21 | PG gate | **PASS** |
| M22 | Idempotent suspend | same | M22 | PG gate | **PASS** |
| M23 | Inactive global user assign | same | M23 | PG gate | **PASS** |
| M24 | Assign replay | same | M24 | PG gate | **PASS** |
| M25 | Invalid idempotency key | same | M25 | PG gate | **PASS** |
| M26 | MA audit persistence | same | M26 | PG gate | **PASS** |
| M27 | Concurrent duplicate assign | same | M27 | PG gate | **PASS** |
| M28 | Audit outbox uniqueness | same | M28 | PG gate | **PASS** |
| M29 | Scoped audit metadata | same | M29 | PG gate | **PASS** |
| M30 | Stack wiring smoke | same | M30 | PG gate | **PASS** |

**C08 regressions (candidate):** USR-P2 PG gate **exit 0**; USR-P3A **119/119**; backend **build**; registry validator **PASS**; i18n PR gate **PASS** vs `aa1e105e`.

**P3B.2–P3B.4:** **NOT IMPLEMENTED** (recorded dependency).

### CI integration recommendation (C09)

**Preferred:** extend `usr-p3a3-postgres-gate.sh` (product gate) after existing 11 suites:

```bash
log 'USR-P3B.1 central membership PostgreSQL (mandatory)'
export USR_P3B1_CENTRAL_MEMBERSHIP_PG=1
bash scripts/test/usr-p3b1-postgres-gate.sh
```

Alternative (lighter coupling): import `usr-p3b1-gate-suite-manifest.json` into `usr-p3a3-postgres-gate-evidence.mjs` as an appended manifest section and invoke the four P3B.1 Jest specs inside the same disposable DB session (reuses migration/parity once).

**Workflow:** existing `usr-p3a-postgres-ci.yml` already path-filters `backend/**` and runs the product gate — **no workflow edit required** once the gate script invokes P3B.1.

**CI_AUTHORITY_CHANGES_REQUIRED=NO** for workflow YAML; **YES** for gate-script/product-gate manifest merge (owner-approved authority PR recommended before claiming GitHub P3B.1 certification).
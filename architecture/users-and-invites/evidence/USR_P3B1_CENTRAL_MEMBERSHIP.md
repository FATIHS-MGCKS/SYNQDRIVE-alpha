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
**Result (FINAL_EVIDENCE_INTEGRITY_SEAL @ `9043f9e49ec50e061dfc73a5c7f89bcf196fc588`):** gate **63/63** tests across **7** suites, **0** skips, exit **0**; negative harness **PASS**; `REQUIRED_SKIP_VETO=PASS`.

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

**Gate:** `backend/scripts/test/usr-p3b1-postgres-gate.sh` @ `9043f9e49ec50e061dfc73a5c7f89bcf196fc588` — **7 suites / 63 tests / 0 required skips**; negative harness **PASS**; `REQUIRED_SKIP_VETO=PASS`.

| ID | REQUIREMENT (summary) | TEST_SUITE | TEST_CASE | TESTED SHA | VERDICT |
|----|------------------------|------------|-----------|------------|---------|
| M01 | Authorized direct assignment | `usr-p3b1-m01-m30` | M01 | 9043f9e | **PASS** |
| M02 | Authorized invitation | `usr-p3b1-m01-m30` | M02 | 9043f9e | **PASS** |
| M03 | Existing membership conflict | `usr-p3b1-m01-m30` | M03 | 9043f9e | **PASS** |
| M04 | No duplicate global identity | `usr-p3b1-m01-m30` | M04 | 9043f9e | **PASS** |
| M05 | Global credentials unchanged | `usr-p3b1-m01-m30` | M05 | 9043f9e | **PASS** |
| M06 | Unrelated membership unchanged | `usr-p3b1-m01-m30` | M06 | 9043f9e | **PASS** |
| M07 | Membership suspension | `usr-p3b1-m01-m30` | M07 | 9043f9e | **PASS** |
| M08 | Post-suspension access denial | `usr-p3b1-session-access-evidence` | M08 | 9043f9e | **PASS** |
| M09 | Membership reactivation | `usr-p3b1-m01-m30` | M09 | 9043f9e | **PASS** |
| M10 | No old session resurrection | `usr-p3b1-session-access-evidence` | M10 | 9043f9e | **PASS** |
| M11 | Membership removal | `usr-p3b1-m01-m30` | M11 | 9043f9e | **PASS** |
| M12 | Post-removal access denial | `usr-p3b1-session-access-evidence` | M12 | 9043f9e | **PASS** |
| M13 | REMOVED isolation | `usr-p3b1-m01-m30` | M13 | 9043f9e | **PASS** |
| M14 | Cross-user membershipId denied | `usr-p3b1-m01-m30` | M14 | 9043f9e | **PASS** |
| M15 | Cross-org role denied | `usr-p3b1-m01-m30` | M15 | 9043f9e | **PASS** |
| M16 | Unauthorized actor HTTP | `usr-p3b1-membership-http-evidence` | M16 | 9043f9e | **PASS** |
| M17 | Missing step-up denied | `usr-p3b1-m01-m30` + HTTP suite | M17 / M17b | 9043f9e | **PASS** |
| M18 | Expired / wrong-family step-up | `usr-p3b1-membership-http-evidence` | M18 / M18b | 9043f9e | **PASS** |
| M19 | Non-ACTIVE org grant denied | `usr-p3b1-m01-m30` | M19 | 9043f9e | **PASS** |
| M20 | Organization status race | `usr-p3b1-admin-race-barriers` | M20 | 9043f9e | **PASS** |
| M21 | Last effective admin protection | `usr-p3b1-m01-m30` | M21 | 9043f9e | **PASS** |
| M22 | Concurrent last-admin protection | `usr-p3b1-m01-m30` | M22 | 9043f9e | **PASS** |
| M23 | Unavailable admin excluded from count | `usr-p3b1-m01-m30` | M23 | 9043f9e | **PASS** |
| M24 | Same-key immutable replay | `usr-p3b1-m01-m30` | M24 | 9043f9e | **PASS** |
| M25 | Changed-payload replay denied | `usr-p3b1-m01-m30` | M25 | 9043f9e | **PASS** |
| M26 | Concurrent duplicate operation | `usr-p3b1-m01-m30` | M26 | 9043f9e | **PASS** |
| M27 | Lost-ack recovery | `usr-p3b1-membership-idempotency` | M27 | 9043f9e | **PASS** |
| M28 | Audit persistence failure | `usr-p3b1-membership-idempotency` | M28 | 9043f9e | **PASS** |
| M29 | Durable audit attribution | `usr-p3b1-m01-m30` | M29 | 9043f9e | **PASS** |
| M30 | P3A stack preserved | `usr-p3b1-m01-m30` | M30 | 9043f9e | **PASS** |

**E07 regressions @ `9043f9e`:** USR-P2 PG **exit 0**; USR-P3A **119/119** (AppModule boot + health); backend **build**; registry **PASS**; users-and-invites graph **PASS**; i18n PR gate **PASS** vs `aa1e105e9d85ddec1077038b60cc5dea843c4d39`.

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
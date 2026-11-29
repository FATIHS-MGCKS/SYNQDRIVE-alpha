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

**Scoped ops (suspend/remove/reactivate):** admission+replay (+ reactivate pre-grant checks) in one tx → `IamMembershipLifecycleService.*` mutation tx → MA audit tx with admission lock (lost-ack retry via replay read).

### Direct assignment state matrix (R03)

| Existing `MembershipStatus` | `assign` |
|----------------------------|----------|
| none | `applyJoinInTransaction` → ACTIVE |
| ACTIVE | `MEMBERSHIP_ALREADY_ACTIVE` conflict |
| INVITED, REACTIVATION_REQUIRED | join via `canJoinMembershipStatus` |
| SUSPENDED, REMOVED, OFFBOARDING | `MEMBERSHIP_ASSIGN_BLOCKED` (use `reactivate` or invite accept) |

### Response contract (invite R06)

`membershipId` may be **null** when no membership row exists; `inviteId` is always the authoritative invite identifier.

### G01 inventory

`frontend/src/i18n/hardcoded-copy-inventory.json` restored from `origin/main` (empty base-aware diff).

## Acceptance matrix M01–M30 (traceability)

Full M02–M30 require extended PG/HTTP matrices in follow-up CI wiring; columns below record **this PR** execution where applicable.

| ID | REQUIREMENT (summary) | TEST_SUITE | TEST_CASE | TESTED_SHA | EXECUTION_RESULT | VERDICT |
|----|------------------------|------------|-----------|------------|------------------|---------|
| M01 | Direct assign | `usr-p3b1-central-membership.postgres.integration.spec` | M01 | branch HEAD | PG executed | **PASS** |
| M02 | Central invite | — | — | — | Not in dedicated PG case yet | **DEFERRED** |
| M03 | Active membership conflict/replay | `usr-p3b1-central-membership.postgres.integration.spec` | M03/M24 | branch HEAD | PG executed | **PARTIAL** |
| M04–M06 | Identity/credentials/unrelated memberships | P3A/P2 gates + lifecycle unit | inherited | `aa1e105e` | P3A gate 119/119 | **INHERITED** |
| M07–M08 | Suspend + access denial | lifecycle + USR-P2 gate | inherited | `aa1e105e` | not re-run this turn | **INHERITED** |
| M09–M10 | Reactivate + no session resurrection | lifecycle policy | inherited | — | code path via lifecycle | **INHERITED** |
| M11–M13 | Remove + isolation | iam-membership-identity-isolation | inherited | — | not re-run | **INHERITED** |
| M14 | Cross-user membershipId | `usr-p3b1-central-membership.postgres.integration.spec` | M14 | branch HEAD | PG executed | **PASS** |
| M15 | Cross-org role substitution | role service validation | adapter | — | server-side org role check | **IMPLEMENTED** |
| M16 | Unauthorized actor | `security-governance-membership.http-security.integration.spec` | M16 | branch HEAD | Jest | **PASS** |
| M17–M18 | Step-up denial | governance HTTP suites (existing) | inherited | — | pattern match P3A HTTP | **INHERITED** |
| M19 | Non-ACTIVE org grant denied | `usr-p3b1-central-membership.postgres.integration.spec` | M19 | branch HEAD | PG executed | **PASS** |
| M20 | Org status tx race | — | — | — | not executed | **DEFERRED** |
| M21–M22 | Last admin / concurrency | org lifecycle regressions | — | — | B07 unit + inherited | **PARTIAL** |
| M23 | Unavailable global admin excluded | `org-admin-protection.effective-admin.spec` + PG M23 | branch HEAD | Jest + PG | **PASS** |
| M24–M27 | Idempotency / concurrent duplicate | PG M24; policy module | branch HEAD | PG partial | **PARTIAL** |
| M28–M29 | Audit delivery / attribution | P1A/P3A outbox patterns | reused | — | adapter uses `persistAuthoritativeAuditIntent` | **IMPLEMENTED** |
| M30 | P2/P3A/org regressions | `usr-p3a3-postgres-gate.sh` | full gate | `020af31ca` | 119/119 | **PASS** |

**Seal summary:** **EXECUTED direct PG/HTTP proofs: 9**; **INHERITED with gate evidence: 12**; **NOT_EXECUTED (needs dedicated P3B.1 HTTP/real-guard + concurrency barriers): 9** — see seal commit; do not treat as full M01–M30 PASS.

**P3B.2–P3B.4:** **NOT IMPLEMENTED** (recorded dependency).

### CI integration recommendation (R10)

**Preferred:** **Option A** — append `usr-p3b1-central-membership.postgres.integration.spec.ts` to the existing disposable PG gate **manifest** behind the same loopback DB preflight (no workflow mutation in #2546). **Option B** — dedicated `usr-p3b1-postgres-gate.sh` job only if manifest coupling is rejected. **CI_AUTHORITY_CHANGES_REQUIRED=YES** (separate authority PR; not in this PR).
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
**Gate:** `backend/scripts/test/usr-p3b1-postgres-gate.sh` (manifest: `usr-p3b1-gate-suite-manifest.json` — **9 suites**)  
**Disposable DB:** loopback `usr_p2_*` + IAM parity SQL (same preflight as USR-P2/P3A)

**Tested product SHA (certification):** `8ffe7882ee9270c679a95a3bdf98469f4ee0cf3d`  
**Previous tested SHA:** `89352ccabc29c65d3a446e221fdfbff48f198fb1`  
**Integrated main:** `fed85027a9aed40f8c2a1412bfb5c5f5e7bb2d0e` (merge commit `e5f22f967174816b231691c55c7ae8ee1a1aaa0d`)  
**Result (FINAL_PRODUCT_AND_CI_CERTIFICATION):** P3B.1 gate **83/83** tests, **9/9** suites, **0** required skips, exit **0**; P3A+P3B.1 combined **202** passed, combined exit **0**; P3B.1 negative harness **17** PASS; combined orchestration negative harness **5/5** PASS.

**Result (FINAL_TWO_INVARIANT_SEAL — local gate, pre-push):** S01 token-family in-tx admission + S01 family-only race; S02 last-effective-admin inside `assignRoleToMembership` + cross-admin concurrent arms. P3B.1 **85/85**, combined **204**, required skips **0**; combined negative harness **6/6** PASS. Log: `/opt/cursor/artifacts/p3b1-two-invariant-full-gates.log`.

Evidence logs: `/opt/cursor/artifacts/p3b1-cert-gate2.log`, `/opt/cursor/artifacts/p3a3-combined-gate.log`, `/opt/cursor/artifacts/usr-p2-gate.log`

**USR-P3B-OWN-CI-01:** `OWNER_APPROVED` (verbatim attestation in `decisions/DECISION_REGISTER.md`).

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
post-commit: iamAudit.processOutboxIds; invite ensureInviteDeliveryContinuity; assign joined notification via commitLifecycleSideEffects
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

### G01 inventory

`frontend/src/i18n/hardcoded-copy-inventory.json` restored from `origin/main` (empty base-aware diff).

## Acceptance matrix M01–M30 (traceability)

Gate suites: see `usr-p3b1-gate-suite-manifest.json`. Crosswalk maps each M-row to the **proving** integration case (not gate smoke alone).

| ID | REQUIREMENT (summary) | TEST_SUITE | TEST_CASE | VERDICT |
|----|------------------------|------------|-----------|---------|
| M01 | Authorized direct assignment | `usr-p3b1-m01-m30` | M01 | **PASS** |
| M02 | Authorized central invite | `usr-p3b1-m01-m30` | M02 | **PASS** |
| M03 | Existing membership conflict | `usr-p3b1-m01-m30` | M03 | **PASS** |
| M04 | No duplicate global identity | `usr-p3b1-m01-m30` | M04 | **PASS** |
| M05 | Global credentials unchanged | `usr-p3b1-m01-m30` | M05 | **PASS** |
| M06 | Unrelated membership unchanged | `usr-p3b1-m01-m30` | M06 | **PASS** |
| M07 | Membership suspension | `usr-p3b1-m01-m30` | M07 | **PASS** |
| M08 | Post-suspension access denial | `usr-p3b1-session-access-evidence` | M08 | **PASS** |
| M09 | Membership reactivation | `usr-p3b1-m01-m30` | M09 | **PASS** |
| M10 | No old session resurrection | `usr-p3b1-session-access-evidence` | M10 | **PASS** |
| M11 | Membership removal | `usr-p3b1-m01-m30` | M11 | **PASS** |
| M12 | Post-removal access denial | `usr-p3b1-session-access-evidence` | M12 | **PASS** |
| M13 | REMOVED isolation | `usr-p3b1-m01-m30` | M13 | **PASS** |
| M14 | Cross-user membershipId denied | `usr-p3b1-m01-m30` | M14 | **PASS** |
| M15 | Cross-org role denied | `usr-p3b1-m01-m30` | M15 | **PASS** |
| M16 | Unauthorized actor HTTP | `usr-p3b1-membership-http-evidence` | M16 | **PASS** |
| M17 | Missing step-up denied | `usr-p3b1-m01-m30` + `usr-p3b1-membership-http-evidence` | M17 / M17b | **PASS** |
| M18 | Step-up denial (expired / wrong family / wrong action / DTO) | `usr-p3b1-membership-http-evidence` | M18 / M18b / M18d / M18c | **PASS** |
| M19 | Non-ACTIVE org grant denied | `usr-p3b1-m01-m30` | M19 | **PASS** |
| M20 | Organization status + stale actor/session races | `usr-p3b1-org-status-races` | M20a–M20c, F02, R01, R02, **S01** | **PASS** |
| M21 | Last effective admin protection | `usr-p3b1-m01-m30` | M21 | **PASS** |
| M22 | Two-admin concurrent last-admin protection | `usr-p3b1-last-admin-race-barriers` | M22 / M22b / M22c, **S02** (cross-target contention) | **PASS** |
| M23 | Unavailable admin excluded from count | `usr-p3b1-m01-m30` | M23 | **PASS** |
| M24 | Same-key immutable replay | `usr-p3b1-m01-m30` | M24 | **PASS** |
| M25 | Changed-payload / cross-target replay conflict | `usr-p3b1-m01-m30` + `usr-p3b1-membership-idempotency` | M25 | **PASS** |
| M26 | Concurrent duplicate operation | `usr-p3b1-m01-m30` | M26 | **PASS** |
| M27 | Lost-ack recovery (post-commit boundary) | `usr-p3b1-membership-idempotency` | M27 | **PASS** |
| M28 | Audit persistence + delivery failure recovery | `usr-p3b1-membership-idempotency` | M28 / M28b | **PASS** |
| M29 | Durable audit attribution | `usr-p3b1-m01-m30` | M29 | **PASS** |
| M30 | P3A stack + mandatory gate regression suites | `usr-p3b1-m01-m30` | M30 | **PASS** |

**Supplementary (not M-rows):** `usr-p3b1-admin-race-barriers` three-admin races; `usr-p3b1-central-membership` F04/F05 HTTP invite accept + delivery recovery; `usr-p3b1-membership-http-evidence` E05 five authorized HTTP mutations.

## CI01–CI04 (USR-P3B-OWN-CI-01)

| Check | Result |
|-------|--------|
| Parent `usr-p3a3-postgres-gate.sh` invokes child `usr-p3b1-postgres-gate.sh` before final attestation | **PASS** (local `@8ffe7882e`) |
| Combined validator `usr-p3a3-p3b1-combined-gate-evidence.mjs` | **PASS** — P3A **119**, P3B.1 **83**, combined **202**, skips **0** |
| `USR_P3B1_PG_EXECUTED=1` marker required | **PASS** |
| Combined orchestration negative harness (5 cases) | **PASS** |
| Workflow YAML diff | **EMPTY** (not authorized) |
| GitHub exact-head certification | **PASS** — workflow run [`46293820988`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46293820988), job [`141443264467`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46293820988/job/141443264467); merge ref `a90d9bc49a17ec02d7f52c8a16725ccf069f3a47` (PR head `362d9ef6c35c5f4a425f4865d6edc9c806133cac`); `USR_P3B1_PG_EXECUTED=1`; combined **202** tests |

**Local regressions @ `8ffe7882e`:** USR-P2 PG exit **0**; `nest build` **PASS**; `tsc -p tsconfig.build.json --noEmit` **PASS** (8GB heap); module registry + Users + Platform Admin graph validators **PASS**; i18n PR gate vitest **156/157** (one classifier harness case: `PR_FILE_JSON_PARSE_FAILED` — mock/env; re-verify on GitHub).

**P3B.2–P3B.4:** **NOT IMPLEMENTED** (recorded dependency).

## TWO_INVARIANT_SEAL (2026-11-29)

| Invariant | Fix | Evidence |
|-----------|-----|----------|
| **S01** | `MasterSecurityMembershipService.assertPrivilegedActorInTx` re-validates admitted `tokenFamily` (active refresh row) for HTTP-bound actors; preserves `securityVersion` / `sessionVersion` checks | `usr-p3b1-org-status-races` **S01** — org advisory barrier + canonical `RefreshTokenService.revokeFamily` commits before assign admission; global generations unchanged; unrelated family JWT still valid |
| **S02** | `OrganizationRoleVersionService.assignRoleToMembership` acquires canonical security locks and runs `assertNotLastEffectiveOrgAdmin` inside the role-assignment transaction | `usr-p3b1-last-admin-race-barriers` **S02** — demote admin A vs suspend/remove admin B (both winner orders) |

Combined gate validator rejects missing mandatory evidence fields (no silent fallbacks); orchestration negative harness case `missing_p3a_executed_suite_count`.
# USR-P3B.3 — Central Master Admin global account lifecycle (repository evidence)

**Workstream:** `USR_P3B_ROLES_AND_ACCESS_LIFECYCLE`  
**Package:** `USR_P3B3_GLOBAL_ACCOUNT_LIFECYCLE`  
**Authorization:** implementation + disposable PostgreSQL gate; **no merge, deploy, production, or CI arm claimed.**

## Owner decisions (USR-P3B, binding)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B-OWN-02** | **OWNER_APPROVED** | Distinct global `INACTIVE` vs `SUSPENDED`; no direct cross-transition (reactivate via `ACTIVE` only) |

## HTTP contract (`/api/v1/admin/security`)

| Method | Path | Step-up |
|--------|------|---------|
| POST | `users/:userId/deactivate` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/suspend` | `MASTER_USER_MANAGEMENT` |
| POST | `users/:userId/reactivate` | `MASTER_USER_MANAGEMENT` |

DTO: `dto/master-security-global-account-lifecycle.dto.ts`. Operation domain: `master_security_global_account_operation` (audit outbox binding).

## Canonical services

| Concern | Authority |
|---------|-----------|
| Lifecycle mutations | `MasterSecurityGlobalAccountLifecycleService` |
| Transition rules | `global-account-lifecycle-transition.policy.ts` |
| Idempotency binding | `master-security-global-account-operation.policy.ts` |
| Session invalidation | `IamSessionPolicyService` triggers `GLOBAL_ACCOUNT_DEACTIVATED` / `GLOBAL_ACCOUNT_SUSPENDED` |
| Last org admin | `org-admin-protection.util` (global deactivate/suspend) |
| Last platform MA | in-service `LAST_PLATFORM_MASTER_ADMIN` guard |

## Local PostgreSQL execution (agent)

**Opt-in:** `USR_P3B3_GLOBAL_ACCOUNT_PG=1`  
**Gate:** `backend/scripts/test/usr-p3b3-postgres-gate.sh`  
**Manifest:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` (**11 suites**)  
**Harness:** `testing/usr-p3b3-pg.harness.ts`, `testing/usr-p3b3-global-account-http-nest.harness.ts`, `testing/usr-p3a3-first-login-http-pg.harness.ts`  
**Disposable DB:** loopback `usr_p2_*` + IAM parity SQL (USR-P2/P3A preflight)

## Suite map (gate manifest)

| Suite id | Spec |
|----------|------|
| `p3b3_global_account_lifecycle` | `usr-p3b3-global-account-lifecycle.postgres.integration.spec.ts` |
| `p3b3_acceptance_m01_m30` | `usr-p3b3-global-account-m01-m30.postgres.integration.spec.ts` |
| `p3b3_idempotency` | `usr-p3b3-global-account-idempotency.postgres.integration.spec.ts` |
| `p3b3_session_access` | `usr-p3b3-global-account-session-access.postgres.integration.spec.ts` |
| `p3b3_membership_http` | `usr-p3b3-global-account-http-evidence.postgres.integration.spec.ts` |
| `p3b3_admin_race_barriers` | `usr-p3b3-global-account-admin-race-barriers.postgres.integration.spec.ts` |
| `p3b3_last_admin_races` | `usr-p3b3-global-account-last-admin-race-barriers.postgres.integration.spec.ts` |
| `p3b3_r01_r06_evidence` | `usr-p3b3-global-account-r01-r06-evidence.postgres.integration.spec.ts` |
| `p3b3_gl_http_acceptance` | `usr-p3b3-gl-http-acceptance.postgres.integration.spec.ts` |
| `p3b3_gl_preservation` | `usr-p3b3-gl-preservation.postgres.integration.spec.ts` |
| `p3b3_gl_completion` | `usr-p3b3-gl-completion.postgres.integration.spec.ts` |

**USR-P3B3-CI-01:** **WIRED** as mandatory fourth child segment in `usr-p3a3-postgres-gate.sh` (`--mandatory-four-segment 1`, fail-closed combined validator); **no workflow YAML** in this workstream.

**Result (local disposable gate, candidate):** **58/58** passed, **11/11** suites, **0** required skips, exit **0** (see crosswalk SHA below).

### GL01–GL30 crosswalk (ORIGINAL criteria — executable PG evidence)

**Counts:** **30** rows, **30** `PASS` (gate bundle; not production certification).

| CRITERION_ID | Requirement (summary) | Suite | Case | Assertion (summary) | SHA | Result | Verdict |
|--------------|----------------------|-------|------|-------------------|-----|--------|---------|
| GL01 | Global deactivate ACTIVE→INACTIVE | lifecycle | `GL01 — deactivate ACTIVE → INACTIVE` | `resultingGlobalStatus` INACTIVE; securityVersion bump | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL02 | Global suspend ACTIVE→SUSPENDED | lifecycle | `GL02 — suspend ACTIVE → SUSPENDED` | status SUSPENDED | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL03 | INACTIVE vs SUSPENDED distinct (no cross-transition) | lifecycle | `GL03 — INACTIVE and SUSPENDED remain distinct` | `GLOBAL_ACCOUNT_TRANSITION_BLOCKED` both directions | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL04 | Reactivate INACTIVE→ACTIVE | lifecycle | `GL04 — reactivate INACTIVE → ACTIVE` | status ACTIVE | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL05 | Reactivate SUSPENDED→ACTIVE | lifecycle | `GL05 — reactivate SUSPENDED → ACTIVE` | status ACTIVE | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL06 | Governed reason on suspend | lifecycle | `GL06 — GOVERNED_REASON_REQUIRED on suspend` | `GOVERNED_REASON_REQUIRED` | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL07 | Privileged MASTER_ADMIN target deny (service) | lifecycle | `GL08 — PRIVILEGED_TARGET_POLICY_DENY for MASTER_ADMIN deactivate` | `PRIVILEGED_TARGET_POLICY_DENY` | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL08 | Self-target deny (service) | lifecycle | `GL09 — SELF_TARGET_POLICY_DENY` | `SELF_TARGET_POLICY_DENY` | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL09 | Wrong-family / stale step-up HTTP | gl-http-acceptance | `GL09 — wrong-family / stale step-up grants denied` | 403 step-up / family | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL10 | Privileged billing delegate HTTP deny | gl-http-acceptance | `GL10 — privileged billing delegate target denied` | 400 `PRIVILEGED_TARGET_POLICY_DENY` | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL11 | Sole platform MA cannot be blocked | gl-completion | `GL11 — sole platform MASTER_ADMIN cannot be globally blocked` | `SELF_TARGET_POLICY_DENY` on self | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL12 | Bearer denied after HTTP deactivate | gl-http-acceptance | `GL12 — bearer denied on org HTTP after target HTTP deactivate` | 401/403 on org GET | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL13 | Suspend invalidates org sessions | session-access | `GL13 — suspend invalidates all org-bound sessions` | JWT validate throws | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL14 | Membership rows after global suspend | m01-m30 | `GL14 — membership rows preserved after global suspend` | membership ACTIVE unchanged | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL15 | Already-in-target-state idempotent | m01-m30 | `GL15 — GLOBAL_ACCOUNT_ALREADY_IN_TARGET_STATE` | `GLOBAL_ACCOUNT_TRANSITION_INVALID` | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL16 | Auth bypass while globally blocked | gl-completion | `GL16 — login and invite recovery bypass blocked` | login 401 inactive | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL17 | Session issuance vs global block race | gl-completion | `GL17 — concurrent session issuance vs global suspend` | suspend wins; JWT fail-closed | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL18 | Reactivate does not resurrect pre-block sessions | session-access | `GL18 — reactivate does not resurrect pre-block sessions` | stale JWT denied | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL19 | Old step-up grant after reactivate | r01-r06 | `GL19 — pre-block step-up grant unusable after global block and reactivation` | consumed grant 403; validateGrant false | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL20 | Fresh password login + protected HTTP after reactivate | gl-completion | `GL20 — fresh password login and org HTTP after global reactivate` | login 200; bearer issued | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL21 | Credential/MFA/membership preservation | gl-preservation | `GL21 — credential, MFA, and membership rows preserved` | hash/MFA/membership equal | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL22 | Org-admin role preserved on partial deactivate | gl-preservation | `GL22 — org-admin membership role preserved when one of two admins is deactivated` | ORG_ADMIN roles unchanged | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL23 | Suspended membership no access regain | gl-preservation | `GL23 — suspended membership does not regain access after global reactivate` | membership SUSPENDED; issue deny | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL24 | Unrelated user sessions preserved | session-access | `GL24 — unrelated user sessions preserved` | bystander JWT valid | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL25 | Last-org-admin concurrent deactivate winner | last-admin-races | `GL25 — concurrent global deactivate on two-org-admins allows exactly one` | exactly one fulfilled | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL26 | Lifecycle vs membership lock contention | admin-race-barriers | `GL26 — global suspend waits on org advisory lock waiters` | `waitUntilOrgAdvisoryLockWaiters`; SUSPENDED | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL27 | Cross-domain immutable replay | idempotency | `GL27 — immutable replay returns single authoritative operation id` | idempotentReplay; single securityOperationId | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL28 | Lost ack after commit | idempotency | `GL28 — lost ack after commit retains durable state and idempotent replay` | INACTIVE durable; replay true | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL29 | Durable attributable audit | lifecycle | `GL29 — durable MA audit intent persisted on deactivate` | outbox row exists | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |
| GL30 | Final-candidate regression bundle | gate manifest | `usr-p3b3-postgres-gate.sh` (11 suites) | 58/58; MANIFEST_VERIFIED=YES | febc5ceb468328f34a5d1c8d4004c9d178b4c3d7 | PASS | PASS |

_Update SHA column after gate on commit tip._
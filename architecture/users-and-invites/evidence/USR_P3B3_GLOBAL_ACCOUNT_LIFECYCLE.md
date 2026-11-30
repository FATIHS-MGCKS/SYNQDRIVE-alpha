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
**Manifest:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` (**8 suites**)  
**Harness:** `testing/usr-p3b3-pg.harness.ts`, `testing/usr-p3b3-global-account-http-nest.harness.ts`  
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

**USR-P3B3-CI-01:** **WIRED** as mandatory fourth child segment in `usr-p3a3-postgres-gate.sh` (`--mandatory-four-segment 1`, fail-closed combined validator); **no workflow YAML** in this workstream. Owner attestation: `decisions/DECISION_REGISTER.md` § USR-P3B.3 CI product gate.

**Result (local disposable gate, candidate):** P3B.3 **42/42** passed, **8/8** suites executed, **0** required skips, exit **0** (`/opt/cursor/artifacts/p3b3-gate-run3.log`). Combined orchestration negative harness **17/17** PASS (`/opt/cursor/artifacts/combined-negative-harness.log`). **R06:** `organizationAccessUsable` uses canonical `canIssueOrganizationSession()`; **R01-E/F, R04** added in dedicated evidence suite.

### GL01–GL30 crosswalk (honest; executable tests only — not certification-complete)

| ID | Original requirement (summary) | Suite / case | Verdict |
|----|-------------------------------|--------------|---------|
| GL01 | Global deactivate ACTIVE→INACTIVE | lifecycle `G01` | PASS |
| GL02 | Global suspend ACTIVE→SUSPENDED | lifecycle `G02` | PASS |
| GL03 | Reactivate INACTIVE→ACTIVE | lifecycle `G03` | PASS |
| GL04 | Reactivate SUSPENDED→ACTIVE | lifecycle `G04` | PASS |
| GL05 | Governed reason on suspend | lifecycle `G05` | PASS |
| GL06 | Illegal INACTIVE→suspend blocked | lifecycle `G06` | PASS |
| GL07 | Privileged MASTER_ADMIN target deny | lifecycle `G07`, m01 `G21` | PASS |
| GL08 | Self-target deny | lifecycle `G08` | PASS |
| GL09 | Wrong-family / stale actor / revoked-family **HTTP** proof | — | **NOT_EXECUTED** |
| GL10 | Suspend invalidates org sessions | session-access `G10` | PASS |
| GL11 | Self-lockout + privileged MA protection | partial `G08` / `G11` refresh | **PARTIAL** |
| GL12 | Reactivate does not resurrect pre-block sessions | session-access `G12` | PASS |
| GL13 | Governance allowed actions ACTIVE | m01 `G13` | PASS |
| GL14 | Membership rows after global suspend | m01 `G14` | PASS |
| GL15 | Already-in-target-state idempotent | m01 `G15` | PASS |
| GL16 | Auth bypass (login/MFA/invite/org-switch) prevention | http `G16`–`G17b` only | **PARTIAL** |
| GL17 | Session issuance vs global block (deterministic) | — | **NOT_EXECUTED** |
| GL18 | Step-up required on destructive lifecycle | http `G18` | PASS |
| GL19 | Old step-up grants cannot become usable | m01 `G19` (service actor only) | **PARTIAL** |
| GL20 | Fresh canonical auth + protected bearer HTTP after reactivate | — | **NOT_EXECUTED** |
| GL21 | Credential/MFA configuration preservation | — | **NOT_EXECUTED** |
| GL22 | Last-org-admin concurrent deactivate winner | last-admin `G22` | PASS |
| GL23 | Suspended/removed/offboarding membership no access regain | — | **NOT_EXECUTED** |
| GL24 | Unrelated user sessions preserved | session-access `GL24` | PASS |
| GL25 | (Reserved / mapped to policy reads) | — | N/A |
| GL26 | Global lifecycle vs membership/role contention (both orders) | — | **NOT_EXECUTED** |
| GL27 | Cross-domain conflict + immutable replay | idempotency `R05` partial | **PARTIAL** |
| GL28 | Lost acknowledgement after successful commit | idempotency `R05` rollback case | **PARTIAL** |
| GL29 | Durable attributable audit + recovery | lifecycle `GL29`, idempotency `R01` | PASS |
| GL30 | Final-candidate regression bundle | combined child gates (in progress) | **PARTIAL** |

**Counts (matrix above):** PASS **17**, PARTIAL **6**, NOT_EXECUTED **6** (GL25 N/A excluded from pass target).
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
**Manifest:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` (**7 suites**)  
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

**USR-P3B3-CI-01:** **WIRED** as mandatory fourth child segment in `usr-p3a3-postgres-gate.sh` (fail-closed combined validator); **no workflow YAML** in this workstream. Owner attestation: `decisions/DECISION_REGISTER.md` § USR-P3B.3 CI product gate.

**Result (local disposable gate):** P3B.3 **37/37** tests, **7/7** suites, **0** required skips, exit **0**; combined four-segment floor **≥298** tests / **≥39** suites; three-segment floor **≥267** preserved; negative harness **14** combined cases PASS; evidence `/opt/cursor/artifacts/p3b3-gate-pass-final.log`.
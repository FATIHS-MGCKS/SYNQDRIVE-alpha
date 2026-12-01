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
**Manifest:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` (**19 suites**)  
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
| `p3b3_seal_a_http` | `usr-p3b3-seal-a-http-evidence.postgres.integration.spec.ts` |
| `p3b3_seal_b_lockset` | `usr-p3b3-seal-b-lockset-race.postgres.integration.spec.ts` |
| `p3b3_seal_b_multi_org` | `usr-p3b3-seal-b-multi-org-veto.postgres.integration.spec.ts` |
| `p3b3_seal_b_gl26` | `usr-p3b3-seal-b-gl26-contention.postgres.integration.spec.ts` |
| `p3b3_seal_b_session` | `usr-p3b3-seal-b-session-races.postgres.integration.spec.ts` |
| `p3b3_seal_b_http_actor` | `usr-p3b3-seal-b-http-actor-race.postgres.integration.spec.ts` |
| `p3b3_seal_b_cross_domain` | `usr-p3b3-seal-b-cross-domain.postgres.integration.spec.ts` |
| `p3b3_seal_b_residuals` | `usr-p3b3-seal-b-residuals.postgres.integration.spec.ts` |

**USR-P3B3-CI-01:** **WIRED** as mandatory fourth child segment in `usr-p3a3-postgres-gate.sh` (`--mandatory-four-segment 1`, fail-closed combined validator); **no workflow YAML** in this workstream.

**Result (local disposable gate, SEAL-C candidate):** **102/102** passed, **19/19** suites, **0** required skips, exit **0** (`e434a6fd9` child segment); four-segment combined + exact-head GitHub certification tracked separately below.

**Result (local disposable gate, SEAL-B):** **89/89** passed, **19/19** suites, **0** required skips, exit **0** (`7516d9fec`); superseded by SEAL-C child counts; **GL30 remains PARTIAL** until full combined + non–P3B.3-only regression proof.

### GL01–GL30 crosswalk (ORIGINAL criteria — executable PG evidence)

**Counts:** SEAL-A strengthened GL06/GL14–GL16/GL19–GL23/GL27–GL28; SEAL-B adds **B01–B08** deterministic concurrency/residual rows; **GL26** extended with PAIR A–E + `pg_blocking_pids` in `seal-b-gl26-contention`; **GL30** = **P3B.3 child gate only** — **PARTIAL** (not four-segment combined; not GL30 full PASS).

| CRITERION_ID | Requirement (summary) | Suite | Case | Assertion (summary) | SHA | Result | Verdict |
|--------------|----------------------|-------|------|-------------------|-----|--------|---------|
| GL01 | Global deactivate ACTIVE→INACTIVE | lifecycle | `GL01 — deactivate ACTIVE → INACTIVE` | `resultingGlobalStatus` INACTIVE; securityVersion bump | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL02 | Global suspend ACTIVE→SUSPENDED | lifecycle | `GL02 — suspend ACTIVE → SUSPENDED` | status SUSPENDED | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL03 | INACTIVE vs SUSPENDED distinct (no cross-transition) | lifecycle | `GL03 — INACTIVE and SUSPENDED remain distinct` | `GLOBAL_ACCOUNT_TRANSITION_BLOCKED` both directions | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL04 | Reactivate INACTIVE→ACTIVE | lifecycle | `GL04 — reactivate INACTIVE → ACTIVE` | status ACTIVE | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL05 | Reactivate SUSPENDED→ACTIVE | lifecycle | `GL05 — reactivate SUSPENDED → ACTIVE` | status ACTIVE | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL06 | Unsupported global transition denial | lifecycle | `GL06 — GOVERNED_REASON_REQUIRED on suspend` + transition policy | `GOVERNED_REASON_REQUIRED` / `GLOBAL_ACCOUNT_TRANSITION_BLOCKED` | (SEAL-A gate tip) | PASS | PASS |
| GL07 | Unauthorized actor denied | http-evidence | `G16 — unauthorized actor denied` | HTTP 401 without bearer | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL08 | MFA and action-scoped step-up enforced | http-evidence | `GL18 — missing step-up denied on deactivate` | HTTP 403 without step-up | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL09 | Wrong-family / stale step-up HTTP | gl-http-acceptance | `GL09 — wrong-family / stale step-up grants denied` | 403 step-up / family | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL10 | Privileged billing delegate HTTP deny | gl-http-acceptance | `GL10 — privileged billing delegate target denied` | 400 `PRIVILEGED_TARGET_POLICY_DENY` | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL11 | Sole platform MA cannot be blocked | gl-completion | `GL11 — sole platform MASTER_ADMIN cannot be globally blocked` | `SELF_TARGET_POLICY_DENY` on self | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL12 | Bearer denied after HTTP deactivate | gl-http-acceptance | `GL12 — bearer denied on org HTTP after target HTTP deactivate` | 401/403 on org GET | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL13 | Suspend invalidates org sessions | session-access | `GL13 — suspend invalidates all org-bound sessions` | JWT validate throws | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL14 | Platform-wide refresh revocation on global block | m01-m30 / session-access | refresh families revoked | revokedAt set; rotate denied | (SEAL-A gate tip) | PASS | PASS |
| GL15 | Multi-organization session denial | session-access | org-bound JWT denied per org | validateAccessJwt throws | (SEAL-A gate tip) | PASS | PASS |
| GL16 | Blocked recovery paths (INACTIVE + SUSPENDED) | gl-completion | `GL16 — blocked recovery paths while globally *` | login/MFA/reset/invite/switch denied | (SEAL-A gate tip) | PASS | PASS |
| GL17 | Session issuance vs global block race | gl-completion | `GL17 — concurrent session issuance vs global suspend` | suspend wins; JWT fail-closed | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL18 | Reactivate does not resurrect pre-block sessions | session-access | `GL18 — reactivate does not resurrect pre-block sessions` | stale JWT denied | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL19 | Target-owned unconsumed step-up invalidated | r01-r06 | `GL19 — target-owned unconsumed step-up grant invalidated on global block` | grant removed; validateGrant false; refresh denied post-reactivate | (SEAL-A gate tip) | PASS | PASS |
| GL20 | Positive HTTP 200 after reactivate (both block states) | gl-completion | `GL20 — positive org HTTP authorization after global suspend/deactivate and reactivate` | GET org user 200; stale bearer/refresh 401 | (SEAL-A gate tip) | PASS | PASS |
| GL21 | Credential/MFA/membership preservation | gl-preservation | `GL21 — credential, MFA, and membership rows preserved` | hash/MFA/membership equal | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL22 | Org-admin role preserved on partial deactivate | gl-preservation | `GL22 — org-admin membership role preserved when one of two admins is deactivated` | ORG_ADMIN roles unchanged | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL23 | Suspended membership no access regain | gl-preservation | `GL23 — suspended membership does not regain access after global reactivate` | membership SUSPENDED; issue deny | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL24 | Unrelated user sessions preserved | session-access | `GL24 — unrelated user sessions preserved` | bystander JWT valid | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL25 | Multi-organization last-effective-admin safety | last-admin-races | `GL25 — concurrent global deactivate on two-org-admins allows exactly one` | exactly one fulfilled across orgs | (SEAL-A gate tip) | PASS | PASS |
| GL26 | Lifecycle vs membership lock contention | seal-b-gl26 | `B03 PAIR A–E` (10 arms) | ordered winner then loser; loser state preserved; one effective admin survivor | e434a6fd9 | PASS | PASS |
| GL27 | Cross-domain immutable replay | idempotency | `GL27 — immutable replay returns single authoritative operation id` | idempotentReplay; single securityOperationId | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL28 | Lost ack after commit | idempotency | `GL28 — lost ack after commit retains durable state and idempotent replay` | INACTIVE durable; replay true | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL29 | Durable attributable audit | lifecycle | `GL29 — durable MA audit intent persisted on deactivate` | outbox row exists | a231d8e2e601e189693bef398b150d3d965b562f | PASS | PASS |
| GL30 | P3B.3 child gate regression | gate manifest | `usr-p3b3-postgres-gate.sh` (**19** suites post–SEAL-B) | MANIFEST_VERIFIED=YES; not combined/P2/full GL30 | (SEAL-B gate tip) | PASS | PARTIAL |

### SEAL-B crosswalk (B01–B08 — deterministic concurrency)

| Case id | Requirement (summary) | Suite | Test name | Assertion (summary) |
|---------|----------------------|-------|-----------|---------------------|
| B01 | Uncovered org lockset race + post-block deny | seal-b-lockset | `B01 — …` / `B01b — …` | `CANONICAL_LOCKSET_RETRY`; assign/reactivate `GLOBAL_ACCOUNT_NOT_ACTIVE` |
| B02 | Multi-org last-admin veto | seal-b-multi-org | `B02 — …` / `B02b` / `B02c` | veto + sessions preserved; custom eff-admin; spare enables success |
| B03 | GL26 PAIR A–E contention | seal-b-gl26 | `B03 PAIR A–E` | `waitUntilOrgAdvisoryLockWaiters` + `waitUntilBackendBlocked` |
| B04 | GL17 session/MFA races | seal-b-session | `B04 —` / `B04b` / `B04c` | fail-closed issuance/refresh/MFA vs global block |
| B05 | HTTP actor family race | seal-b-http-actor | `B05 —` | in-flight HTTP suspend + family revoke → 401/403 |
| B06 | Protected HTTP contract stability | seal-b-residuals | `B08-G — HTTP protected contract…` | suspend → reactivate → suspend HTTP 200 |
| B07 | Cross-domain idempotency | seal-b-cross-domain | `B07 —` … `B07e` | `OPERATION_CROSS_ACTION_CONFLICT`; both orders |
| B08 | Residuals A–F | seal-b-residuals | `B08-A` … `B08-F` | credential/TOTP/processIntents/rollback/lost ack/preservation |

_SEAL-A note: `A02_BLOCKED_CREDENTIAL_SETUP` covered via password-reset confirm denial (dedicated credential-setup mail artifact remains P3A-owned)._

## SEAL-C exact-head CI closeout (`9cb3ccb9c8dc8b5936fb70b80e7cf6ca4165ef95`, PR #2551)

### C06A verification (agent 2026-12-01 UTC)

| Field | Value |
|-------|-------|
| Remote PR HEAD | `9cb3ccb9c8dc8b5936fb70b80e7cf6ca4165ef95` |
| `origin/main` | `92ad08c13a6c888e0b87fa48c2f882391885e7e7` |
| Merge base | `92ad08c13a6c888e0b87fa48c2f882391885e7e7` |
| PR mergeable | `true` (`mergeable_state: unstable` — failing check) |
| Workflow YAML delta vs `main` | none |
| Protected i18n inventory delta vs `main` | none (authority-protection paths) |

### C06B attempt 1 — Vehicle Detail boundary-repair job (failed)

**Workflow:** Vehicle Detail — Production Readiness CI · [run `46666595063`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46666595063) · [failed job `142714171873`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46666595063/job/142714171873)

| Step | Conclusion |
|------|------------|
| Initialize containers | success |
| Enable PostGIS extension | success |
| npm ci / Prisma generate / db push | success |
| **OSM charging importer tests (pyosmium required)** | **failure** |
| `npm run test:boundary-repair:postgres` | **skipped** (prior step failure) |

**Corrected failure classification:** `GITHUB_RUNNER_APT_TRANSIENT` — `apt-get install -y -qq python3-pyosmium python3-psycopg2` exited **100** (`Could not wait for server fd - select (11: Resource temporarily unavailable)` fetching `python3-pyosmium` `.deb`). **Not** a demonstrated PostgreSQL bootstrap defect and **not** a demonstrated deterministic product defect. Incidental Postgres log lines (`database "synqdrive" does not exist` during container init) are **not** the demonstrated immediate cause.

**Agent rerun:** `gh run rerun --failed` and `workflow_dispatch` returned **403** (`Resource not accessible by integration`) — owner or privileged token must re-run failed jobs on this HEAD.

**Vehicle Detail CI gate (all critical jobs):** **skipped** on attempt 1 because the boundary-repair job failed ([gate job `142725425359`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/46666595063/job/142725425359)).

### C06C local four-segment re-certification @ `9cb3ccb9c` (agent VM)

Command: `bash backend/scripts/test/usr-p3a3-postgres-gate.sh --mandatory-four-segment 1`  
Log: `/opt/cursor/artifacts/combined-four-segment-seal-c-c06c.log`

| Segment | Tests | Suites | Required skips | Exit |
|---------|------:|-------:|---------------:|-----:|
| P3A | 119 | 11 | 0 | 0 |
| P3B1 | 85 | 9 | 0 | 0 |
| P3B2 | 63 | 12 | 0 | 0 |
| P3B3 | 102 | 19 | 0 | 0 |
| **Combined** | **369** | **51** | **0** | **0** |
| Three-segment historical | 267 | 32 | — | baseline intact |

Combined orchestration negative harness: **17/17 PASS**. Central registry validator: **PASS** (`architecture/scripts/validate-module-registry.sh`).

### C06C GitHub aggregate @ `9cb3ccb9c` (44 checks on HEAD)

| Authority | Representative check | Conclusion |
|-----------|------------------------|------------|
| USR-P2 PostgreSQL gate | disposable PostgreSQL certification | success |
| USR-P3A PostgreSQL gate | disposable PostgreSQL certification + authority regression contract | success |
| Vehicle Detail PR CI | Backend boundary repair PostgreSQL tests | **failure** |
| Legal Documents PR CI | CI gate (all critical jobs) | success |
| Module registry governance | validate-module-registry | success |
| i18n new debt gate | i18n-new-debt-gate | success |
| i18n authority protection | i18n-authority-protection | success |
| S4A PostgreSQL integration | S4A PostgreSQL integration (required) | success |

Legitimate conditional skips: S4 unit/PG suites (no S4 foundation diff), USR-P2/P3A workflow bootstrap validation. **Critical skip (blocking):** Vehicle Detail **CI gate (all critical jobs)**.

### GL30 @ exact head

**GL30 remains PARTIAL** — local four-segment combined gate **PASS** does not satisfy GL30 until **exact-head GitHub** Vehicle Detail critical gate (boundary repair PG + importer precondition) and full applicable non–P3B.3-only CI are **success** on the same HEAD without required-test skipping.
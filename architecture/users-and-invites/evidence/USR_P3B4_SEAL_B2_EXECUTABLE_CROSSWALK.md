# USR-P3B4 SEAL-B2 — Executable product crosswalk (bounded functional UI)

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Predecessor (SEAL-B1 accepted):** `83c71e8f5056775175ed00bbc4d84f72b92d7df3`  
**Terminal acceptance base:** `dd9bffa9ef99a3767f6b9f0d50481b11e14533d9` → post-terminal commit (see PR head)  
**Mode:** Rendered production components + existing B1 executor; no new IAM architecture.

**Mandatory frontend commands (terminal acceptance):**

```bash
cd frontend && npx vitest run src/master/security-access
```

**Observed security-access scope:** 38 files, **189 passed**, 0 failed, 0 skipped.

```bash
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
```

**Observed expanded regression:** 42 files, **208 passed**, 0 failed, 0 skipped.  
**B1 floor preserved:** 44/44 executable rows in `USR_P3B4_SEAL_B1_EXECUTABLE_CROSSWALK.md` unchanged; B1 executor (`useMasterIdentityPrivilegedMutations.ts`) **no diff** on terminal slice.

**PostgreSQL (exact-HEAD predecessor on branch tip before terminal commit):** job `144862335557` on run `47279764322` — **391 tests / 52 suites / 0 required skips**, R10 **22/22** (local rerun blocked: no Docker/PostgreSQL on agent VM; same-HEAD gate re-run required post-push).

| Requirement | Test file | Test name | Mutation / API assertion | Authoritative read / UI assertion | Command | Result | Verdict |
|-------------|-----------|-----------|--------------------------|-----------------------------------|---------|--------|---------|
| F31 No list remount | `seal-b2-terminal-stateful.integration.test.tsx` | `F31: users list refresh preserves search query without remounting tab` | `listUsers` called twice; second call `search: 'needle'` | Search input value preserved; `registerListRefresh` in-place refresh | `npx vitest run …/seal-b2-terminal-stateful.integration.test.tsx` | pass | PASS |
| F31 Hub authoritative list refresh | `SecurityAccessHub.tsx` + `SecurityUsersTab.tsx` | (product wiring) | Removed `key={usersListGeneration}`; `registerListRefresh` + `refreshAuthoritative` | `AuthoritativeUsersListReadResult` surfaced; failed reads not treated as success | code review + F31 test | wired | PASS |
| F32 Confirmed mutation + failed GET | `seal-b2-terminal-stateful.integration.test.tsx` | `F32: membership mutation then failed authoritative GET shows recovery and read-only retry updates UI once` | `reactivateMembership` **1×**; `getUser` fail then succeed on retry-only | `read-refresh-recovery-banner`, stale banner, row **ACTIVE**, banner cleared | same | pass | PASS |
| F32 Target switch isolation | same | `F32: target switch while read recovery pending does not contaminate user B` | `reactivateMembership` on user A only | Recovery banner absent after switch to user B | same | pass | PASS |
| F32 Governed deletion reconcile | `UserDetailDrawer.deletion-seal-b1.ui.test.tsx` | `D03: failed reconciliation read preserves unknown outcome` | `getUser` reject once on reconcile | `deletion-reconcile-refresh`; `user-detail-delete` disabled | `npx vitest run …deletion-seal-b1.ui.test.tsx` | pass | PASS |
| R01 Authoritative read results | `useSecurityAccess.stale-concurrency.test.ts` | `B1-06: refreshAuthoritative reports failed read distinctly from success` | — | `failed` vs `success` on `refreshAuthoritative` | security-access suite | pass | PASS |
| R01 Operation-specific refresh scope | `seal-b2-functional-harness.integration.test.tsx` | `B2: membership reactivate success dispatches canonical membership target` | `reactivateMembership` payload | `onChanged` scope `REFRESH_AFTER_MEMBERSHIP_CHANGE` | harness | pass | PASS |
| R01 Stale effective-access isolation | `EffectiveAccessDrawer.isolation.ui.test.tsx` | `does not apply user A delayed response after user B is selected` | — | User B panel; delayed A ignored | isolation test | pass | PASS |
| R01 Detail identity fail-closed | `seal-b1-harness-b-real-components.integration.test.tsx` | `D12: not_found detail read…` | — | `USER_DETAIL_IDENTITY_MISMATCH` in UI | harness B | pass | PASS |
| R02 Backend DTO sections | `seal-b2-functional-harness.integration.test.tsx` | `B2: effective access drawer renders authoritative and runtime projections` | `getMembershipRoleAccess` | authoritative / runtime / inactive overrides testids | harness | pass | PASS |
| R02 Malformed response fail-closed | same | `B2: malformed effective access response fails closed` | partial DTO | `MALFORMED_RESPONSE` error; no panel | harness | pass | PASS |
| R02 Wrong org rejected | `EffectiveAccessDrawer.isolation.ui.test.tsx` | `rejects role access response for wrong organization id` | — | error state | isolation | pass | PASS |
| R03 Org discovery generation | `seal-b2-functional-harness.integration.test.tsx` | `B2: closed assign dialog ignores delayed organization response` | — | Late org name absent | harness | pass | PASS |
| R03 Role discovery failure blocks assign | same | `B2: failed organization role discovery disables assign confirmation` | `assignMembership` not called | confirm disabled | harness | pass | PASS |
| R04 Global deactivate stateful UI | `seal-b2-terminal-stateful.integration.test.tsx` | `global lifecycle: ACTIVE to INACTIVE updates authoritative status chip in drawer` | `deactivateGlobalAccount` **1×** | Lifecycle panel text **INACTIVE** after `getUser` refresh | terminal stateful | pass | PASS |
| R04 Global deactivate executor | `seal-b2-functional-harness.integration.test.tsx` | `B2: global deactivate submits through real B1 executor` | `deactivateGlobalAccount` | `onChanged` | harness | pass | PASS |
| R04 Membership assign / reactivate / remove | harness assign / reactivate / remove tests | (see file) | Canonical API payloads | `onChanged` invoked | harness | pass | PASS |

**PARTIAL (mandatory residual vs full SEAL-B2 browser matrix):**

| Requirement | Gap | Verdict |
|-------------|-----|---------|
| R04 GLOBAL_SUSPEND / GLOBAL_REACTIVATE stateful chip transitions | Only GLOBAL_DEACTIVATE → INACTIVE stateful drawer proof in terminal slice; suspend/reactivate not duplicated here | PARTIAL |
| R04 INVITE / SUSPEND / ROLE_CHANGE stateful `getUser` row diff | Harness proves dispatch + refresh callback; not full drawer `getUser` store for every workflow | PARTIAL |
| R04 Denial matrix (last-admin, inactive org, unsupported transition) | Backend PG complementary; no new stateful denial UI rows added this terminal slice | PARTIAL |
| R03 Org/role pagination rendered selection | Generation guards wired; no new pagination walkthrough test | PARTIAL |
| Session/MFA authoritative refresh display | B1 harness coverage retained; no new functional read assertions added | PARTIAL |

**Corrected unsupported predecessor claims:**

| Prior claim | Correction |
|-------------|------------|
| Query preservation via list generation bump | **Unsupported** — remount reset query; fixed via in-place `refreshAuthoritative` (F31). |
| Full read-refresh recovery without mounted detail | **Unsupported** — recovery hidden when `boundDetail` cleared; fixed via stale preservation + banner outside detail branch (F32). |

**Not in SEAL-B2 (SEAL-C / browser):** FA01–FA02 list UX, FA10 browser distinction, FA23 unsupported-transition matrix browser proof, FA46 audit navigation, FA47–FA48 full loading/keyboard/browser acceptance.

**FA summary (meanings unchanged from B2 contract):**

| FA_TOTAL | FA_PASS | FA_PARTIAL | FA_FAIL | FA_NOT_EXECUTED |
|----------|---------|------------|---------|-----------------|
| 50 | 32 | 12 | 0 | 6 |

(SEAL-C owns browser-only FA rows; executable rows above reference Vitest evidence.)
# USR-P3B4 SEAL-B2 — Executable product crosswalk (bounded functional UI)

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Predecessor (SEAL-B1 accepted):** `83c71e8f5056775175ed00bbc4d84f72b92d7df3`  
**Mode:** Rendered production components + existing B1 executor; no new IAM architecture.

**Mandatory frontend commands (post-B2 closeout):**

```bash
cd frontend && npx vitest run src/master/security-access
```

**Observed security-access scope:** 37 files, **184 passed**, 0 failed, 0 skipped.

```bash
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
```

**Observed expanded regression:** 41 files, **203 passed**, 0 failed, 0 skipped.  
**B1 floor preserved:** 44/44 executable rows in `USR_P3B4_SEAL_B1_EXECUTABLE_CROSSWALK.md` unchanged (D12 assertion updated for explicit detail identity mismatch).

| B2 area | Test file | Test name | Key assertions | Verdict |
|---------|-----------|-----------|------------------|---------|
| R01 Authoritative read results | `useSecurityAccess.stale-concurrency.test.ts` | `B1-06: refreshAuthoritative reports failed read distinctly from success` | Explicit `failed` vs `success` on `refreshAuthoritative` | PASS |
| R01 Operation-specific refresh scope | `seal-b2-functional-harness.integration.test.tsx` | `B2: membership reactivate success dispatches canonical membership target` | `onChanged` invoked with `REFRESH_AFTER_MEMBERSHIP_CHANGE` scope object | PASS |
| R01 Hub list dedup | `SecurityAccessHub.tsx` (wiring) | — | `onAttentionRefresh` + `onUsersListRefresh` only; removed duplicate `onAuthoritativeChanged` list bump | PASS |
| R01 Stale effective-access isolation | `EffectiveAccessDrawer.isolation.ui.test.tsx` | `does not apply user A delayed response after user B is selected` | User B content; delayed A ignored | PASS |
| R01 Detail identity fail-closed | `seal-b1-harness-b-real-components.integration.test.tsx` | `D12: not_found detail read…` (tail) | `USER_DETAIL_IDENTITY_MISMATCH` when API returns mismatched `id` | PASS |
| R02 Backend DTO sections | `seal-b2-functional-harness.integration.test.tsx` | `B2: effective access drawer renders authoritative and runtime projections` | `configured-assigned` / authoritative / runtime lists; inactive overrides; decision reasons | PASS |
| R02 Wrong org rejected | `EffectiveAccessDrawer.isolation.ui.test.tsx` | `rejects role access response for wrong organization id` | Error state; panel not shown | PASS |
| R02 Mismatch fail-closed | `role-access-response-validation.ts` + `EffectiveAccessDrawer.tsx` | (runtime) | `validateMembershipRoleAccessResponse` before render | PASS |
| R03 Org discovery generation | `seal-b2-functional-harness.integration.test.tsx` | `B2: closed assign dialog ignores delayed organization response` | Late org list not applied after close | PASS |
| R03 Role discovery failure blocks assign | same | `B2: failed organization role discovery disables assign confirmation` | Confirm disabled; no `assignMembership` | PASS |
| R04 Global deactivate (real executor) | same | `B2: global deactivate submits through real B1 executor` | `deactivateGlobalAccount`; `onChanged` | PASS |
| R04 Membership assign / reactivate / remove | same | assign / reactivate / remove tests | Canonical API payloads + refresh callback | PASS |

**PARTIAL (honest residual vs SEAL-C):**

| Area | Gap | Verdict |
|------|-----|---------|
| R01 Full drawer read-only retry banner E2E | No stable Vitest proof of `read-refresh-retry-only` after membership mutation in full `UserDetailDrawer` (logic wired; hook-level failure semantics covered) | PARTIAL |
| R04 GLOBAL_SUSPEND / GLOBAL_REACTIVATE success UI | Not added in this closeout slice | PARTIAL |
| R04 INVITE / SUSPEND / ROLE_CHANGE rendered post-mutation rows | Callback asserted; not full stateful `getUser` row diff in harness | PARTIAL |
| R04 Denial matrix (last-admin, inactive org) | Still covered by prior B1 matrices where present; not re-run here | NOT_EXECUTED_THIS_CLOSEOUT |

**Not in SEAL-B2 (SEAL-C / browser):** FA01–FA02 list UX, FA10 browser distinction, FA23 unsupported-transition matrix, FA46 audit navigation, FA47–FA48 full loading/keyboard/browser acceptance.

**Infrastructure supersession (B1 predecessor):** Owner rerun validated Vehicle Detail + Legal Documents typecheck on HEAD `83c71e8f5`; PostgreSQL job `47258938792` — see PR comment `7400603515`.
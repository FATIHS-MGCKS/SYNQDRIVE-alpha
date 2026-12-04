# USR-P3B4 SEAL-B1 — Executable requirement crosswalk (44 rows)

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Certification mode:** real integration harnesses (A/B/C) + router API-boundary tests; helper-only suites are supplemental only.

**Mandatory frontend command:**

```bash
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
```

**Observed (2026-12-04 CET, cancellation parity):** 40 files, **195 passed**, 0 failed, 0 skipped.

**Security & Access scope only:**

```bash
cd frontend && npx vitest run src/master/security-access
```

**Observed:** 36 files, **176 passed**, 0 failed, 0 skipped.

**Supplemental (not certifying 44 alone):** `seal-b1-dialog-origin-acceptance.test.ts`, `seal-b1-identity-acceptance.test.ts`, `seal-b1-app-orchestration.acceptance.test.ts` — unit/admission simulations; do not replace rendered workflow evidence.

| ID | Requirement | Test file | Test name | Key assertions | Result | Verdict |
|----|-------------|-----------|-----------|----------------|--------|---------|
| T01 | Initial `STEP_UP_REQUIRED` retains pending STEP_UP | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T01/T02/T10: initial STEP_UP retains pending; second initial rejected` | `getPendingRetentionKind() === 'STEP_UP'` | pass | PASS |
| T02 | Initial ambiguous transport retains `AMBIGUOUS_TRANSPORT` without step-up owner | same | `T02: initial ambiguous transport retains AMBIGUOUS without step-up owner` | AMBIGUOUS; no step-up owner claim | pass | PASS |
| T03 | Step-up retry then ambiguous updates retention | same | `T03: step-up retry then ambiguous updates retention to AMBIGUOUS_OUTCOME` | `resetUserMfa` ×2; pending AMBIGUOUS | pass | PASS |
| T04 | Ambiguous retry then `STEP_UP_REQUIRED` updates retention | same | `T04: ambiguous retry then STEP_UP_REQUIRED updates retention` | pending returns to STEP_UP; same payload | pass | PASS |
| T05 | Repeated ambiguous retry keeps same operation identity | same | `T05: repeated ambiguous retry retains same operation key` | same `operationKey` | pass | PASS |
| T06 | Step-up retry definitive failure clears pending | same | `T06: step-up retry definitive failure clears pending` | `hasPending() === false` | pass | PASS |
| T07 | Ambiguous-retry definitive conflict clears pending | same | `T07: ambiguous-retry definitive conflict clears pending` | pending cleared | pass | PASS |
| T08 | Mutation success clears pending even if refresh throws | same | `T08: success clears pending even if refresh callback throws` | success; pending cleared | pass | PASS |
| T09 | Unrelated MFA step-up retry does not replay ambiguous pending | same | `T09: unrelated MFA step-up retry does not replay ambiguous pending` | retry false; AMBIGUOUS retained | pass | PASS |
| T10 | Second initial dispatch rejected while pending | same | `T01/T02/T10: initial STEP_UP retains pending; second initial rejected` | `IDENTITY_MUTATION_PENDING_UNRESOLVED` | pass | PASS |
| T11 | Refused identity step-up owner claim does not compete | `useMasterIdentityPrivilegedMutations.step-up-owner.test.ts` | `T11/F28: refused identity owner claim does not retain competing step-up pending` | owner conflict; org-iam preserved | pass | PASS |
| T12 | Auth dispatch identity change blocks stale ambiguous retry | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T12: auth dispatch identity change on ambiguous retry clears without second dispatch` | one API call; pending cleared | pass | PASS |
| I01 | Rerender without new arm keeps stable identity API object | `useConfirmedOperationId.seal-b1-identity.test.ts` | `I01: rerender without new arm keeps stable identity and stable API object` | stable ref / peek | pass | PASS |
| I02 | `requireArmed` without release keeps same id | same | `I02: repeated requireArmed without release keeps same id` | same id | pass | PASS |
| I03 | Step-up continuation preserves immutable payload/envelope | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D13/R04: STEP_UP then success dispatches PRIVACY_DATA_DELETION with same reason` | `deleteUser` same reason/target | pass | PASS |
| I04 | Ambiguous retry preserves operation identity | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T05: repeated ambiguous retry retains same operation key` | same `operationKey` | pass | PASS |
| I05 | Two independent revoke-all `securityOperationId` values | `seal-b1-harness-b-real-components.integration.test.tsx` | `I05: two successful revoke-all confirmations dispatch distinct securityOperationId values` | two calls; distinct `securityOperationId` | pass | PASS |
| I06 | Two independent MFA-reset idempotency keys | same | `I06: two successful MFA resets dispatch distinct idempotencyKey values` | two calls; distinct keys | pass | PASS |
| I07 | Fresh id after terminal failure then corrected confirm | same | `I07: definitive MFA reset failure then corrected confirmation uses fresh idempotencyKey` | distinct keys across failure/success | pass | PASS |
| I08 | Rendered membership assign/invite/role step-up pending + MFA retry same payload | `seal-b1-harness-b-real-components.integration.test.tsx` | `I08 assign: step-up pending survives loading then MFA retry dispatches same payload`; `I08 invite: …`; `I08 role change: …` | `assignMembership` / `inviteMembership` / `changeMembershipRole` ×2 same payload; `getPendingRetentionKind() === 'STEP_UP'` after confirm + `flushPromises` | pass | PASS |
| I09 | Competing confirm clicks → one admitted dispatch | `seal-b1-harness-b-real-components.integration.test.tsx` | `I09: competing confirm clicks dispatch revoke-all API at most once` | `revokeAllSessions` call count ≤ 1 | pass | PASS |
| O01 | Cancel lifecycle dialog during step-up; no further dispatch | `seal-b1-harness-b-real-components.integration.test.tsx` | `O01: cancel global lifecycle dialog after step-up pending prevents second dispatch` | `deactivateGlobalAccount` ×1 | pass | PASS |
| O02 | Cancel membership assignment/invite during step-up; no further dispatch | same | `O02 assign cancel: STEP_UP pending cleared; retry dispatches zero additional API calls`; `O02 invite cancel: …` (suspend regression: `O02: cancel membership suspend dialog…`) | STEP_UP pending before cancel; `retryPendingAfterStepUp()` false; API ×1 | pass | PASS |
| O03 | Switch role-change target; old continuation denied; new valid confirmation | same | `O03: switching membership role-change target denies old continuation and blocks retarget dispatch` | stale retry retires STEP_UP pending; `changeMembershipRole` mem-a then mem-b; old continuation no second dispatch | pass | PASS |
| O04 | Cancel MFA-reset confirmation; no stale continuation | same | `O04: cancel MFA reset dialog after step-up pending prevents second dispatch` | `resetUserMfa` ×1 | pass | PASS |
| O05 | Cancel revoke-all confirmation; no stale continuation | same | `O05: cancel revoke-all dialog after step-up pending prevents second dispatch` | `revokeAllSessions` ×1 | pass | PASS |
| O06 | Close drawer during pending step-up; no stale dispatch | same | `O06: close drawer after step-up pending prevents stale dispatch on reopen` | no second dispatch on reopen | pass | PASS |
| O07 | Close UI after dispatch; late response cannot retarget user | same | `O07: late MFA reset response cannot apply to user B after confirm on A` | call remains on user-a | pass | PASS |
| O08 | Close/reopen requires fresh origin | same | `O08: close and reopen MFA dialog requires fresh confirmation origin` | second dispatch only after fresh confirm | pass | PASS |
| O09 | Unrelated MFA cannot trigger stored operation | `master-app-mfa-lifecycle.integration.test.ts` | `C-success: unrelated MFA success does not retry ambiguous identity pending` | `retriedIdentity === false` | pass | PASS |
| D01 | Dispatched delete + ambiguous transport | `UserDetailDrawer.deletion-seal-b1.ui.test.tsx` | `D01: dispatched delete followed by ambiguous transport records unresolved and blocks replay` | `deleteUser` ×1; unresolved store | pass | PASS |
| D02 | Ambiguous delete blocks second dispatch | same | `D01/D02/D14: delete API invoked once then ambiguous outcome blocks second dispatch` | second dispatch blocked | pass | PASS |
| D03 | Failed reconciliation preserves unknown | same | `D03: failed reconciliation read preserves unknown outcome` | unresolved retained | pass | PASS |
| D04 | Inconclusive success read preserves unknown | same | `D04: successful reconciliation read does not clear unresolved unknown outcome` | unresolved retained | pass | PASS |
| D05 | Deferred reconciliation for A cannot affect B | same | `D05: deferred reconciliation for user A cannot affect user B when stale response arrives` | reconcile deferred `getUser`; switch B; release A response; B unaffected; reopen A protected | pass | PASS |
| D06 | Close/reopen retains unresolved protection | same | `D06: close/reopen same user retains unresolved protection` | protection survives | pass | PASS |
| D07 | Cross-user unresolved isolation | same | `D07: unresolved protection is isolated per user` | per-user gate | pass | PASS |
| D08 | Unrelated MFA cannot replay ambiguous deletion | `master-app-mfa-lifecycle.integration.test.ts` | `D08: production MFA success orchestration does not replay ambiguous deletion` | `deleteUser` ×1; unresolved store | pass | PASS |
| D09 | Generic ambiguous retry blocked for deletion | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `D09/T07-delete: user-delete ambiguous records unresolved and blocks ambiguous replay helper` | ambiguous replay false | pass | PASS |
| D10 | `USER_DELETION_BLOCKED` truthful UI | `seal-b1-harness-b-real-components.integration.test.tsx` | `D10: USER_DELETION_BLOCKED surfaces blocked copy in delete UI` | blocked copy rendered | pass | PASS |
| D11 | Successful delete not auto-replayed after refresh failure | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D11/R04: refresh failure after successful delete does not retain pending or auto-retry` | single API call | pass | PASS |
| D12 | Not-found ≠ proven physical deletion | `seal-b1-harness-b-real-components.integration.test.tsx` | `D12: not_found detail read shows not-found copy without delete success toast` | not-found copy; no success toast | pass | PASS |
| D13 | Step-up delete preserves action/target/reason | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D13/R04: STEP_UP then success dispatches PRIVACY_DATA_DELETION with same reason` | envelope preserved | pass | PASS |
| D14 | Direct redispatch denied while unresolved | `governed-deletion-unresolved-store.test.ts` + deletion tests | `D14/R04: unresolved blocks direct second runWithStepUp` | `USER_DELETION_OUTCOME_UNRESOLVED` | pass | PASS |

## Verdict totals (44 rows)

| T | I | O | D | Total | PASS | PARTIAL | FAIL | NOT_EXECUTED |
|---|---|---|---|-------|------|---------|------|--------------|
| 12 | 9 | 9 | 14 | **44** | **44** | **0** | **0** | **0** |

**R04 immutable retry envelope (Harness A):** `seal-b1-harness-a.executor.integration.test.ts` — substitution denied for target/payload/action/callback/retry policy; A01 repeated ambiguous before independent step-up; stale-origin ambiguous/STEP_UP retain.

**R05 shared dispatch lock (Harness A):** `R05: concurrent step-up retries execute at most one API dispatch`; `R05: concurrent ambiguous retries execute at most one in-flight API dispatch` — deferred API; competing retry → `IDENTITY_MUTATION_IN_FLIGHT`; exactly one in-flight API call.

**R06 stale step-up retirement (Harness A + B):** `R06: stale step-up continuation retires pending…`; `R06: ambiguous-to-STEP_UP lineage keeps protected outcome…`; `R06: late ambiguous failure after origin closure remains protected`; O03 mem-b confirmation after stale denial — `apiDispatchAttempted` / `ambiguousOutcomeProtected` lineage; retain only after actual API dispatch.

**R06 cancellation parity:** `clearPending` / `clearPendingIf` skip `ambiguousOutcomeProtected` lineages; production `handleMasterMfaDialogCancel` respects protection; Harness A `R06 cancellation parity: …`; Harness C `C-cancel: ambiguous→STEP_UP identity lineage survives production MFA cancel`.

**Harness summary**

| Harness | Evidence |
|---------|----------|
| A | `seal-b1-harness-a.executor.integration.test.ts` — real hook + `executeSecurityPrivilegedMutation` + API mocks (A01–A07, R04–R06) |
| B | `seal-b1-harness-b-real-components.integration.test.tsx` — real drawer/lifecycle/membership + API mocks (I08, O02/O03, D05 sequence) |
| C | `master-app-mfa-lifecycle.integration.test.ts` — production handlers from `master-app-mfa-lifecycle.ts` |

**Product repairs (bounded, micro-closeout):** membership harness in-tree identity hook; `flushPromises` after async confirm; frozen role-dialog admission origin at submit; STEP_UP retain on stale step-up retry (explicit cancel clears); assign dialog live origin on each open; immutable retry envelope (prior commits).
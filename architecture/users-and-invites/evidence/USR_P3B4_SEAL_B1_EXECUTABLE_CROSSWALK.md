# USR-P3B4 SEAL-B1 — Executable requirement crosswalk (44 rows)

**Frozen candidate branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Mandatory frontend command:**

```bash
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts
```

**Observed (2026-12-03, Europe/Berlin):** 37 files, **153 passed**, 0 failed, 0 skipped.

**Security & Access scope only:**

```bash
cd frontend && npx vitest run src/master/security-access
```

**Observed:** 34 files, **140 passed**, 0 failed.

| ID | Requirement | Test file | Test name | Key assertions | Command (above) | Result | Evidence | Verdict |
|----|-------------|-----------|-----------|----------------|-----------------|--------|----------|---------|
| T01 | Initial `STEP_UP_REQUIRED` retains pending STEP_UP | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T01/T02/T10: initial STEP_UP retains pending; second initial rejected` | `getPendingRetentionKind() === 'STEP_UP'` after first throw | mandatory | pass | this file | PASS |
| T02 | Initial ambiguous transport retains `AMBIGUOUS_TRANSPORT` without step-up owner | same | `T02: initial ambiguous transport retains AMBIGUOUS without step-up owner` | retention kind AMBIGUOUS; `claimMasterStepUpRetryOwner` not called | mandatory | pass | this file | PASS |
| T03 | Step-up retry then ambiguous updates retention | same | `T03: step-up retry then ambiguous updates retention to AMBIGUOUS_OUTCOME` | pending becomes AMBIGUOUS after step-up retry | mandatory | pass | this file | PASS |
| T04 | Ambiguous retry then `STEP_UP_REQUIRED` updates retention | same | `T04: ambiguous retry then STEP_UP_REQUIRED updates retention` | retention returns to STEP_UP | mandatory | pass | this file | PASS |
| T05 | Repeated ambiguous retry keeps same operation identity | same | `T05: repeated ambiguous retry retains same operation key` | same `operationKey` across ambiguous retries | mandatory | pass | this file | PASS |
| T06 | Step-up retry definitive failure clears pending | same | `T06: step-up retry definitive failure clears pending` | `hasPending() === false` after `USER_DELETION_BLOCKED` | mandatory | pass | this file | PASS |
| T07 | Ambiguous-retry definitive conflict clears pending | same | `T07: ambiguous-retry definitive conflict clears pending` | pending cleared after blocked ambiguous retry | mandatory | pass | this file | PASS |
| T08 | Mutation success clears pending even if refresh throws | same | `T08: success clears pending even if refresh callback throws` | `onSuccess` called; `hasPending() === false` | mandatory | pass | this file | PASS |
| T09 | Unrelated MFA step-up retry does not replay ambiguous pending | same | `T09: unrelated MFA step-up retry does not replay ambiguous pending` | `retryPendingAfterStepUp()` returns false; AMBIGUOUS retained | mandatory | pass | this file | PASS |
| T10 | Second initial dispatch rejected while pending | same | `T01/T02/T10: initial STEP_UP retains pending; second initial rejected` | throws `IDENTITY_MUTATION_PENDING_UNRESOLVED` | mandatory | pass | this file | PASS |
| T11 | Refused/failed identity step-up owner claim does not compete | `useMasterIdentityPrivilegedMutations.step-up-owner.test.ts` | `T11/F28: refused identity owner claim does not retain competing step-up pending` | throws `IDENTITY_STEP_UP_OWNER_CONFLICT`; org-iam owner preserved | mandatory | pass | this file | PASS |
| T12 | Auth dispatch identity change blocks stale ambiguous retry dispatch | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T12: auth dispatch identity change on ambiguous retry clears without second dispatch` | execute called once; pending cleared | mandatory | pass | this file | PASS |
| I01 | Rerender without new arm keeps stable identity API object | `useConfirmedOperationId.seal-b1-identity.test.ts` | `I01: rerender without new arm keeps stable identity and stable API object` | same object ref; `peek()` stable | mandatory | pass | this file | PASS |
| I02 | `requireArmed` without release keeps same id | same | `I02: repeated requireArmed without release keeps same id` | repeated `requireArmed` returns same id | mandatory | pass | this file | PASS |
| I03 | Step-up continuation preserves immutable payload/envelope | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D13/R04: STEP_UP then success dispatches PRIVACY_DATA_DELETION with same reason` | `deleteUser` last call same reason/target | mandatory | pass | this file | PASS |
| I04 | Ambiguous retry preserves operation identity | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `T05: repeated ambiguous retry retains same operation key` | same `operationKey` | mandatory | pass | this file | PASS |
| I05 | Two independent revoke-all operation ids | `seal-b1-identity-acceptance.test.ts` | `I05/I06: two independent revoke-all and MFA-reset arms yield distinct keys` | distinct revoke ids | mandatory | pass | this file | PASS |
| I06 | Two independent MFA-reset operation ids | same | `I05/I06: two independent revoke-all and MFA-reset arms yield distinct keys` | distinct mfa ids | mandatory | pass | this file | PASS |
| I07 | Fresh id after terminal release | `useConfirmedOperationId.seal-b1-identity.test.ts` | `I07: after release, a new arm yields a fresh operation id` | `first !== second` after release | mandatory | pass | this file | PASS |
| I08 | No id rotation while armed pending membership op | same | `I08: requireArmed does not rotate id while operation remains armed` | `requireArmed` stable | mandatory | pass | this file | PASS |
| I09 | Competing initial dispatches blocked while pending | `seal-b1-identity-acceptance.test.ts` | `I09: second initial dispatch rejected while first pending` | `IDENTITY_MUTATION_PENDING_UNRESOLVED` | mandatory | pass | this file | PASS |
| O01 | Dialog close invalidates continuation | `seal-b1-dialog-origin-acceptance.test.ts` | `O01: close invalidates continuation (isDialogOpen false)` | admission false when closed | mandatory | pass | this file | PASS |
| O02 | Loading/render without authority change keeps admission | same | `O02/O05: loading-style rerender keeps admission when authoritative state unchanged` | repeated `admit()` true | mandatory | pass | this file | PASS |
| O03 | Membership scope switch invalidates origin | same | `O03: membership target switch invalidates scope` | scope mismatch → false | mandatory | pass | this file | PASS |
| O04 | Drawer generation drift invalidates | same | `O04: drawer generation drift invalidates admission` | generation mismatch → false | mandatory | pass | this file | PASS |
| O05 | Stable authoritative getters keep admission valid | same | `O02/O05: loading-style rerender keeps admission when authoritative state unchanged` | admission remains true | mandatory | pass | this file | PASS |
| O06 | User switch invalidates dialog origin | same | `O06: user switch invalidates admission` | userId mismatch → false | mandatory | pass | this file | PASS |
| O07 | Null origin cannot admit | same | `O07: null origin rejects admission` | `origin: null` → false | mandatory | pass | this file | PASS |
| O08 | Reopen bumps generation; stale origin rejected | same | `O08: reopen bumps generation so stale origin rejected` | old gen false | mandatory | pass | this file | PASS |
| O09 | Stale dialog generation rejected | same | `O09: stale dialog generation rejects even if drawer/user match` | gen mismatch → false | mandatory | pass | this file | PASS |
| D01 | Initial delete reaches step-up guard (real router) | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D01/R04: initial delete dispatch rejected at step-up without API success` | one API call; STEP_UP pending | mandatory | pass | this file | PASS |
| D02 | Ambiguous delete blocks second dispatch | `UserDetailDrawer.deletion-seal-b1.ui.test.tsx` | `D01/D02/D14: delete API invoked once then ambiguous outcome blocks second dispatch` | API once; unresolved store set | mandatory | pass | this file | PASS |
| D03 | Failed reconciliation preserves unknown | same | `D03: failed reconciliation read preserves unknown outcome` | unresolved retained on failed read | mandatory | pass | this file | PASS |
| D04 | Inconclusive success read preserves unknown | same | `D04: successful reconciliation read does not clear unresolved unknown outcome` | unresolved retained | mandatory | pass | this file | PASS |
| D05 | Stale reconciliation cannot clear other target | same | `D05: stale reconciliation cannot release another target unresolved state` | user-a unresolved after B/A navigation | mandatory | pass | this file | PASS |
| D06 | Close/reopen retains unresolved protection | same | `D06: close/reopen same user retains unresolved protection` | protection survives close/reopen | mandatory | pass | this file | PASS |
| D07 | Cross-user unresolved isolation | same | `D07: unresolved protection is isolated per user` | user-b delete enabled; user-a blocked | mandatory | pass | this file | PASS |
| D08 | Unrelated MFA cannot replay ambiguous deletion | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D08/R04: unrelated MFA step-up retry does not replay ambiguous deletion` | `retryPendingAfterStepUp()` false; store intact | mandatory | pass | this file | PASS |
| D09 | Generic ambiguous retry blocked for deletion | `useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts` | `D09/T07-delete: user-delete ambiguous records unresolved and blocks ambiguous replay helper` | ambiguous replay false; store set | mandatory | pass | this file | PASS |
| D10 | Unresolved deletion blocker surfaced in UI | `UserDetailDrawer.deletion-seal-b1.ui.test.tsx` | `D10: unresolved governed deletion disables delete affordance` | delete button disabled | mandatory | pass | this file | PASS |
| D11 | Successful delete not auto-replayed after refresh failure | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D11/R04: refresh failure after successful delete does not retain pending or auto-retry` | pending false; retries false; single API call | mandatory | pass | this file | PASS |
| D12 | Missing target read ≠ proven physical deletion | `useSecurityAccess.stale-concurrency.test.ts` | `D12: not_found authoritative read is distinct from proven deletion` | `status === 'not_found'` | mandatory | pass | this file | PASS |
| D13 | Step-up delete preserves action/target/reason | `useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts` | `D13/R04: STEP_UP then success dispatches PRIVACY_DATA_DELETION with same reason` | PRIVACY envelope preserved | mandatory | pass | this file | PASS |
| D14 | Direct executor redispatch denied while unresolved | `governed-deletion-unresolved-store.test.ts` + deletion-step-up | `D14/R04: unresolved blocks direct second runWithStepUp` | `USER_DELETION_OUTCOME_UNRESOLVED` | mandatory | pass | both files | PASS |

## Supplemental integration evidence (not counted in 44)

| Package | Test file | Test name | Command | Result |
|---------|-----------|-----------|---------|--------|
| R01 token rotation | `useMasterIdentityPrivilegedMutations.r01-token-rotation.integration.test.ts` | `R01 sequence: MFA admit → step-up ambiguous → ambiguous retry → step-up → success` | mandatory | pass |
| R02 App origin | `seal-b1-app-orchestration.acceptance.test.ts` | `ambiguous identity pending survives origin invalidation (MFA admission cancel only)` | mandatory | pass |
| R02 owner isolation | same | `identity STEP_UP pending survives when org-iam owns retry channel` | mandatory | pass |
| F27 continuity | `auth-api-transport.continuity.test.ts` | (file suite) | mandatory | pass |
| F28 release | `useMasterIdentityPrivilegedMutations.step-up-owner.test.ts` | `F28: identity success releases only identity owner` | mandatory | pass |

## Verdict totals (from 44 rows above)

| T | I | O | D | Total | PASS | PARTIAL | FAIL | NOT_EXECUTED |
|---|---|---|---|-------|------|---------|------|--------------|
| 12 | 9 | 9 | 14 | **44** | **44** | 0 | 0 | 0 |

**Crosswalk path:** `architecture/users-and-invites/evidence/USR_P3B4_SEAL_B1_EXECUTABLE_CROSSWALK.md`  
**Unsupported PASS entries:** none (each row maps to executed test assertions).
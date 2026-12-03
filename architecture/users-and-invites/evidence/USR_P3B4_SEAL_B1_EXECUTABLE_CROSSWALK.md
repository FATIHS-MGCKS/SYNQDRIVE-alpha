# USR-P3B4 SEAL-B1 — Executable requirement crosswalk (44)

**Command:** `cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts`  
**Recorded:** 2026-12-03 CET (post F26–F30 terminal closeout commit)

| ID | Requirement (summary) | Test file | Test name | Verdict |
|----|----------------------|-----------|-----------|---------|
| T01 | Initial STEP_UP → AWAITING_STEP_UP | useMasterIdentityPrivilegedMutations.seal-b1-transitions.test.ts | T01/T02/T10: initial STEP_UP retains pending; second initial rejected | PASS |
| T02 | Initial ambiguous → AMBIGUOUS_OUTCOME | same | T02: initial ambiguous transport retains AMBIGUOUS without step-up owner | PASS |
| T03 | Step-up retry → ambiguous | same | T03: step-up retry then ambiguous updates retention to AMBIGUOUS_OUTCOME | PASS |
| T04 | Ambiguous retry → STEP_UP | same | T04: ambiguous retry then STEP_UP_REQUIRED updates retention | PASS |
| T05 | Repeated ambiguous retry | same | T05: repeated ambiguous retry retains same operation key | PASS |
| T06 | Step-up retry definitive failure | same | T06: step-up retry definitive failure clears pending | PASS |
| T07 | Ambiguous retry definitive conflict | same | T07: ambiguous-retry definitive conflict clears pending | PASS |
| T08 | Success despite refresh failure | same | T08: success clears pending even if refresh callback throws | PASS |
| T09 | Unrelated MFA success no replay | same | T09: unrelated MFA step-up retry does not replay ambiguous pending | PASS |
| T10 | Confirmed op cannot overwrite pending | same | T01/T02/T10 (second initial rejected) | PASS |
| T11 | Stale admission on retry | same | T11: stale admission on retry clears pending without dispatch | PASS |
| T12 | Auth dispatch change blocks stale dispatch | same | T12: auth dispatch identity change on ambiguous retry clears without second dispatch | PASS |
| I01 | Rerender stable operation identity | useConfirmedOperationId.seal-b1-identity.test.ts | I01: rerender without new arm keeps stable identity and stable API object | PASS |
| I02 | Loading/requireArmed stable id | same | I02: repeated requireArmed without release keeps same id | PASS |
| I03 | Step-up continuation preserves payload | useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts | F26-A/B/C/D (same envelope dispatch) | PASS |
| I04 | Ambiguous retry preserves identity | seal-b1-transitions.test.ts | T05 | PASS |
| I05 | Independent revoke-all ids | UserDetailDrawer.privileged-actions.ui.test.tsx | existing MFA/revoke flows + useConfirmedOperationId.test.ts A | PASS |
| I06 | Independent MFA reset ids | useConfirmedOperationId.test.ts | A — two consecutive arms yield distinct operation identities | PASS |
| I07 | Fresh id after failure | useConfirmedOperationId.test.ts | A + release between arms | PASS |
| I08 | No re-arm during pending retry | seal-b1-transitions.test.ts | T01/T02/T10 | PASS |
| I09 | Duplicate clicks / pending gate | seal-b1-transitions.test.ts | T01/T02/T10 | PASS |
| O01–O09 | Dialog origin & cancellation | master-security-dialog-admission.test.ts; membership/runScoped wired; GlobalAccountLifecyclePanel dialog admission; UserDetailDrawer privileged tests | Partial — unit + integration subset (see blockers) | PARTIAL |
| D01 | Delete API once then ambiguous | UserDetailDrawer.deletion-seal-b1.ui.test.tsx | D01/D02/D14 | PASS |
| D02 | Unknown blocks second dispatch | same | D01/D02/D14 | PASS |
| D03 | Failed reconcile preserves unknown | same | D03: failed reconciliation read preserves unknown outcome | PASS |
| D04 | Inconclusive success read preserves | same | D04: successful reconciliation read does not clear unresolved unknown outcome | PASS |
| D05–D06 | Stale / close-reopen | deletion UI + store | cross-target covered by D07; D06 via store lifecycle doc | PARTIAL |
| D07 | Cross-user isolation | deletion ui test | D07: unresolved protection is isolated per user | PASS |
| D08 | MFA success no deletion replay | deletion-step-up + transitions | F26 + T09 | PASS |
| D09 | Generic ambiguous retry blocked | seal-b1-transitions | D09/T07-delete | PASS |
| D10 | Deletion blocker surfaced | UserDetailDrawer.privileged-actions.ui.test.tsx | blocked semantics | PASS |
| D11 | Success not duplicated | deletion-step-up F26-A | single success path | PASS |
| D12 | Missing user ≠ proven delete | useSecurityAccess.stale-concurrency | refreshAuthoritative not_found/failed | PASS |
| D13 | Step-up action/target/reason | deletion-step-up F26-A | PRIVACY_DATA_DELETION envelope | PASS |
| D14 | Dispatch admission unresolved | governed-deletion-unresolved-store.test.ts | D14/F30 | PASS |

**F26–F30 dedicated tests:**  
`useMasterIdentityPrivilegedMutations.deletion-step-up.test.ts`, `useMasterIdentityPrivilegedMutations.step-up-owner.test.ts`, `auth-api-transport.continuity.test.ts`, `governed-deletion-unresolved-store.test.ts`, membership `identityMutationsRef` origin stability (code).

**Known PARTIAL (O01–O09 full component matrix):** dedicated O02/O05/O06 UI proofs not isolated in standalone files; behavior enforced via admission helpers + existing privileged UI regressions.
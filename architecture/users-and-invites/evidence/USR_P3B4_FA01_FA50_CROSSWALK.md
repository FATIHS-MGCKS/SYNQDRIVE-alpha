# USR-P3B.4 — FA01–FA50 acceptance crosswalk (in progress)

**Status:** Partial — not all 50 criteria executable in repository yet.  
**Last updated:** 2026-12-02 (C01/C04 closure pass).

| CRITERION_ID | REQUIREMENT (summary) | TEST_FILE | EXACT_TEST_NAME | EXECUTED_COMMAND | ACTUAL_RESULT | EVIDENCE_REFERENCE | VERDICT |
|--------------|----------------------|-----------|-----------------|------------------|---------------|--------------------|---------|
| FA01 | Central user list loads | master-security-access-p3a.ui.test.tsx | (see file) | `npx vitest run src/master/security-access` | PASS suite | local 2026-12-02 | PASS |
| FA02 | User detail drawer opens | components/UserDetailDrawer.*.ui.test.tsx | privileged action proofs | same | PASS | local | PASS |
| FA03 | MFA reset distinct operation keys (two successes) | useConfirmedOperationId.test.ts | A — two consecutive arms | `npx vitest run useConfirmedOperationId.test.ts` | PASS | local | PASS |
| FA04 | Revoke-all distinct operation keys | useConfirmedOperationId.test.ts | (arm/release) | same | PASS | local | PARTIAL |
| FA05 | Pending op blocks overwrite | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | rejects a second initial operation | `npx vitest run …governance-lifecycle.test.ts` | PASS | local | PASS |
| FA06 | Ambiguous 503 retains without step-up owner | …governance-lifecycle.test.ts | retains ambiguous 503 without claiming | same | PASS | local | PASS |
| FA07 | Ambiguous retry same key | …governance-lifecycle.test.ts | ambiguous retry reuses original operation key | same | PASS | local | PASS |
| FA08 | Deletion ambiguous retry disabled | …governance-lifecycle.test.ts | does not retain … USER_DELETION_BLOCKED | same | PASS | local | PASS |
| FA09 | STEP_UP retry frozen payload | useMasterIdentityPrivilegedMutations.test.ts | retains pending on STEP_UP_REQUIRED | vitest | PASS | local | PASS |
| FA10 | Nine-locale governance DE runtime | master-security-access-governance-locale.runtime.ui.test.tsx | renders German governance section | vitest | PASS | local | PASS |
| FA11 | Effective access stale guard | EffectiveAccessDrawer.isolation.ui.test.tsx | does not apply user A delayed response | vitest | PASS | local | PASS |
| FA12–FA50 | Browser matrix, full membership flows, R10 H–L, refresh contract | — | — | — | NOT_EXECUTED | — | NOT_EXECUTED |

See `USR_P3B4_FRONTEND_INTEGRATION.md` for R10 HTTP rows A–G bound to `usr-p3b4-http-contract.postgres.integration.spec.ts` when `USR_P3B3_GLOBAL_ACCOUNT_PG=1`.
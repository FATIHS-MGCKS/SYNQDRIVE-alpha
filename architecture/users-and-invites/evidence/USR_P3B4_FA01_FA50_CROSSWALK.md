# USR-P3B.4 — FA01–FA50 acceptance crosswalk (original requirements)

Restored binding requirement IDs exactly (A06). Verdicts reflect evidence as of SEAL-A repair pass.

| CRITERION_ID | ORIGINAL_REQUIREMENT | TEST_FILE | EXACT_TEST_NAME | EXECUTED_COMMAND | ACTUAL_RESULT | EVIDENCE_REFERENCE | VERDICT |
|--------------|---------------------|-----------|-----------------|------------------|---------------|--------------------|---------|
| FA01 | Canonical Security & Access route preserved | master-security-access-p3a2.ui.test.tsx | (see file) | cd frontend && npx vitest run master-security-access-p3a2.ui.test.tsx | NOT_EXECUTED_THIS_SEAL | - | NOT_EXECUTED |
| FA02 | User list, search, filters and pagination | master-security-access-p3a2.ui.test.tsx | (see file) | vitest security-access | NOT_EXECUTED_THIS_SEAL | - | NOT_EXECUTED |
| FA03 | Deep-linked user detail opens correct target | UserDetailDrawer.target-isolation.ui.test.tsx | target isolation | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA04 | User creation and initial invitation | master-security-access-p3a3b-f-matrix.ui.test.tsx | create user matrix | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA05 | Global profile edit + P3A step-up preserved | master-security-access-p3a3b-f-matrix.ui.test.tsx | profile flows | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA06 | ACTIVE account exposes authoritative actions | GlobalAccountLifecyclePanel.ui.test.tsx | renders organization access usability | cd frontend && npx vitest run GlobalAccountLifecyclePanel.ui.test.tsx | PASS | frontend | PARTIAL |
| FA07 | Global deactivate canonical endpoint | seal-b2-functional-harness.integration.test.tsx | B2: global deactivate submits through executor | vitest seal-b2 | PASS_RENDERED | frontend+PG_PRIOR | PARTIAL |
| FA08 | Global suspend canonical endpoint | same | HTTP suspend | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA09 | Global reactivate canonical endpoint | usr-p3b3-gl-http-acceptance.postgres.integration.spec.ts | reactivate route | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA10 | INACTIVE vs SUSPENDED distinct | GlobalAccountLifecyclePanel | - | browser | NOT_EXECUTED | - | NOT_EXECUTED |
| FA11 | Invalid lifecycle read model fails closed | GlobalAccountLifecyclePanel.ui.test.tsx | fails closed when lifecycle read model is missing | vitest GlobalAccountLifecyclePanel.ui.test.tsx | PASS | frontend | PARTIAL |
| FA12 | Privileged-target denial / lifecycle errors | usr-p3b3-gl-http-acceptance.postgres.integration.spec.ts | GL07 deny | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA13 | Global lifecycle does not fabricate membership changes | usr-p3b3-gl-preservation.postgres.integration.spec.ts | (membership preserved) | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA14 | Multiple memberships render distinct membership IDs | usr-p3b4-http-contract.postgres.integration.spec.ts (HTTP read only) | R10-B | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA15 | Direct organization assignment | seal-b2-functional-harness.integration.test.tsx | B2: direct assign dispatches canonical payload and refreshes | cd frontend && npx vitest run seal-b2-functional-harness | PASS_RENDERED | frontend | PARTIAL |
| FA16 | Existing-user membership invitation | usr-p3b1-m01-m30.postgres.integration.spec.ts | invite path | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA17 | Membership suspension targets membership | seal-b1-harness-b-real-components.integration.test.tsx | O02: cancel membership suspend dialog… | vitest harness-b | PASS_PRIOR_B1 | frontend | PARTIAL |
| FA18 | Membership reactivation targets membership | seal-b2-functional-harness.integration.test.tsx | B2: membership reactivate success dispatches canonical membership target | vitest seal-b2 | PASS_RENDERED | frontend | PARTIAL |
| FA19 | Membership removal targets membership | seal-b2-functional-harness.integration.test.tsx | B2: membership remove success dispatches governed reason payload | vitest seal-b2 | PASS_RENDERED | frontend | PARTIAL |
| FA20 | Org A mutation preserves org B presentation | EffectiveAccessDrawer.isolation.ui.test.tsx | generation guard | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA21 | Inactive organization rejection surfaced | usr-p3b1-m01-m30.postgres.integration.spec.ts | inactive org | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA22 | Last-effective-admin rejection surfaced | usr-p3b2-role-last-admin-races.postgres.integration.spec.ts | last admin | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA23 | Unsupported transition not successful | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA24 | REMOVED membership backend semantics | usr-p3b3-gl-preservation.postgres.integration.spec.ts | removed mem | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA25 | Organization-scoped role selection | security-access-org-roles.util.test.ts | paginates until all org role pages are loaded | vitest security-access-org-roles.util.test.ts | PASS | frontend | PARTIAL |
| FA26 | Membership role change exact targets | usr-p3b2-role-http-evidence.postgres.integration.spec.ts | role POST | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA27 | Effective-access read exact membership ID | usr-p3b4-http-contract.postgres.integration.spec.ts (HTTP read only) | R10-A | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA28 | Effective permissions from backend | seal-b2-functional-harness.integration.test.tsx | B2: effective access drawer renders authoritative and runtime projections | vitest seal-b2 | PASS_RENDERED_SUBSET | frontend | PARTIAL |
| FA29 | No platform-role / MA promotion paths exposed | UserDetailDrawer / governance UI | - | vitest | NOT_EXECUTED | - | NOT_EXECUTED |
| FA30 | Action-specific MFA/step-up continuation | useMasterIdentityPrivilegedMutations.test.ts | STEP_UP_REQUIRED retain | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA31 | Step-up cancellation does not mutate | useMasterIdentityPrivilegedMutations.test.ts | stale admission | vitest | PARTIAL | frontend | PARTIAL |
| FA32 | Immutable payload across step-up | useMasterIdentityPrivilegedMutations.test.ts | retains pending on STEP_UP | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA33 | Duplicate click suppression | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | pending unresolved | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA34 | Lost-ack retry reuses operation identity | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | ambiguous retry key; step-up does not ambiguous-retry | vitest governance-lifecycle | PASS | frontend | PARTIAL |
| FA35 | Definitive vs ambiguous failure distinct | master-security-privileged-retry.test.ts | classify | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA36 | Operation conflict no uncontrolled retry | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA37 | User/membership switch cannot retarget pending | UserDetailDrawer.target-isolation.ui.test.tsx | generation | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA38 | Stale responses cannot overwrite drawer | EffectiveAccessDrawer.isolation.ui.test.tsx | stale guard | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA39 | Refresh failure no mutation replay | useMasterIdentityPrivilegedMutations.ts | onSuccess catch | code review | IMPLEMENTED_C01 | frontend | PARTIAL |
| FA40 | Individual session revoke stable operation ID | usr-p3b4-http-contract.postgres.integration.spec.ts (no frontend vitest) | R10-E/F/H/K | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA41 | All-session revoke stable operation ID | usr-p3b4-http-contract.postgres.integration.spec.ts (no frontend vitest) | R10-F/I/J/K03 | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA42 | MFA reset reason + retry identity | UserDetailDrawer.privileged-actions.ui.test.tsx | mfa reset | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA43 | Deletion target/reason/PRIVACY_DATA_DELETION step-up | UserDetailDrawer.privileged-actions.ui.test.tsx | delete + unknown outcome 503 | vitest privileged-actions | PASS | frontend | PARTIAL |
| FA44 | Ambiguous deletion no automatic replay | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | USER_DELETION_BLOCKED | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA45 | Governed deletion blockers represented | UserDetailDrawer.privileged-actions.ui.test.tsx | blocked delete | vitest | PARTIAL | frontend | PARTIAL |
| FA46 | Audit navigation authoritative links | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA47 | Loading/empty/error/cancellation states | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA48 | Responsive layout, keyboard, focus, modals | - | Playwright | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA49 | Nine locale keys + runtime localization | master-security-access-i18n-keys.test.ts | structural key parity only | vitest security-access | NO_RUNTIME_PROVIDER_EXECUTED_SEAL_A | frontend | PARTIAL |
| FA50 | No parallel IAM surface / no Master Billing delegation UI | UserDetailDrawer.privileged-actions.ui.test.tsx | no billing grant UI | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |

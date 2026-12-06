# USR-P3B.4 — FA01–FA50 acceptance crosswalk (original requirements)

Restored binding requirement IDs exactly (A06). Verdicts updated for B2 stateful workflow seal (`seal-b2-terminal-stateful.integration.test.tsx`). Browser-only rows remain **NOT_EXECUTED** (SEAL-C).

**Totals (this file):** FA_TOTAL=50 · FA_PASS=18 · FA_PARTIAL=25 · FA_FAIL=0 · FA_NOT_EXECUTED=7 · FA_COUNTS_MATCH_CANONICAL_FILE=YES

| CRITERION_ID | ORIGINAL_REQUIREMENT | TEST_FILE | EXACT_TEST_NAME | EXECUTED_COMMAND | ACTUAL_RESULT | EVIDENCE_REFERENCE | VERDICT |
|--------------|---------------------|-----------|-----------------|------------------|---------------|--------------------|---------|
| FA01 | Canonical Security & Access route preserved | master-security-access-p3a2.ui.test.tsx | (see file) | cd frontend && npx vitest run master-security-access-p3a2.ui.test.tsx | NOT_EXECUTED_THIS_SEAL | - | NOT_EXECUTED |
| FA02 | User list, search, filters and pagination | seal-b2-terminal-stateful.integration.test.tsx | F31: users list…; F31: master-admins… | npx vitest run seal-b2-terminal-stateful | PASS stateful list refresh | frontend | PARTIAL |
| FA03 | Deep-linked user detail opens correct target | UserDetailDrawer.target-isolation.ui.test.tsx | target isolation | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA04 | User creation and initial invitation | master-security-access-p3a3b-f-matrix.ui.test.tsx | create user matrix | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA05 | Global profile edit + P3A step-up preserved | master-security-access-p3a3b-f-matrix.ui.test.tsx | profile flows | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA06 | ACTIVE account exposes authoritative actions | GlobalAccountLifecyclePanel.ui.test.tsx | renders organization access usability | cd frontend && npx vitest run GlobalAccountLifecyclePanel.ui.test.tsx | PASS | frontend | PARTIAL |
| FA07 | Global deactivate canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: ACTIVE to INACTIVE… | vitest stateful | deactivateGlobalAccount + INACTIVE UI | frontend | PASS |
| FA08 | Global suspend canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: INACTIVE to ACTIVE then… | vitest stateful | suspendGlobalAccount + SUSPENDED UI | frontend | PASS |
| FA09 | Global reactivate canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: INACTIVE to ACTIVE then… | vitest stateful | reactivateGlobalAccount + ACTIVE UI | frontend | PASS |
| FA10 | INACTIVE vs SUSPENDED distinct | GlobalAccountLifecyclePanel | - | browser | NOT_EXECUTED | - | NOT_EXECUTED |
| FA11 | Invalid lifecycle read model fails closed | GlobalAccountLifecyclePanel.ui.test.tsx | fails closed when lifecycle read model is missing | vitest GlobalAccountLifecyclePanel.ui.test.tsx | PASS | frontend | PARTIAL |
| FA12 | Privileged-target denial / lifecycle errors | usr-p3b3-gl-http-acceptance.postgres.integration.spec.ts | GL07 deny | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA13 | Global lifecycle does not fabricate membership changes | usr-p3b3-gl-preservation.postgres.integration.spec.ts | (membership preserved) | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA14 | Multiple memberships render distinct membership IDs | usr-p3b4-http-contract.postgres.integration.spec.ts (HTTP read only) | R10-B | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA15 | Direct organization assignment | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | assignMembership payload + row UI | frontend | PASS |
| FA16 | Existing-user membership invitation | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | inviteMembership + row UI | frontend | PASS |
| FA17 | Membership suspension targets membership | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | suspendMembership + SUSPENDED row | frontend | PASS |
| FA18 | Membership reactivation targets membership | seal-b2-terminal-stateful.integration.test.tsx | F32: membership mutation then failed… | vitest stateful | reactivateMembership ×1 + ACTIVE row | frontend | PASS |
| FA19 | Membership removal targets membership | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | removeMembership + row removed | frontend | PASS |
| FA20 | Org A mutation preserves org B presentation | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | org-2 row unchanged | frontend | PASS |
| FA21 | Inactive organization rejection surfaced | seal-b2-terminal-stateful.integration.test.tsx | governance assign surfaces ORGANIZATION_NOT_ACTIVE…; governance errors (inactive org filter) | vitest stateful | `[ORGANIZATION_NOT_ACTIVE]` rendered; inactive org excluded from discovery | frontend | PASS |
| FA22 | Last-effective-admin rejection surfaced | seal-b2-terminal-stateful.integration.test.tsx | governance errors: LAST_EFFECTIVE_ADMIN… | vitest stateful | `[LAST_EFFECTIVE_ADMIN]` surfaced | frontend | PASS |
| FA23 | Unsupported transition not successful | seal-b2-terminal-stateful.integration.test.tsx | governance errors: LAST_EFFECTIVE_ADMIN… | vitest stateful | `[GLOBAL_ACCOUNT_TRANSITION_BLOCKED]` | frontend | PASS |
| FA24 | REMOVED membership backend semantics | usr-p3b3-gl-preservation.postgres.integration.spec.ts | removed mem | PG gate | PASS_PRIOR_GATE | backend | PARTIAL |
| FA25 | Organization-scoped role selection | seal-b2-terminal-stateful.integration.test.tsx | org pagination page 2 assign… | vitest stateful | page-2 org/role selection | frontend | PASS |
| FA26 | Membership role change exact targets | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | changeMembershipRole payload | frontend | PASS |
| FA27 | Effective-access read exact membership ID | usr-p3b4-http-contract.postgres.integration.spec.ts (HTTP read only) | R10-A | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA28 | Effective permissions from backend | seal-b2-functional-harness.integration.test.tsx; seal-b2-terminal-stateful | B2: effective access drawer…; membership Effective Access panel refreshes… | vitest | open-panel refresh after `changeMembershipRole`; v2 + runtime `settings` | frontend | PASS |
| FA29 | No platform-role / MA promotion paths exposed | UserDetailDrawer / governance UI | - | vitest | NOT_EXECUTED | - | NOT_EXECUTED |
| FA30 | Action-specific MFA/step-up continuation | useMasterIdentityPrivilegedMutations.test.ts | STEP_UP_REQUIRED retain | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA31 | Step-up cancellation does not mutate | useMasterIdentityPrivilegedMutations.test.ts | stale admission | vitest | PARTIAL | frontend | PARTIAL |
| FA32 | Immutable payload across step-up | useMasterIdentityPrivilegedMutations.test.ts | retains pending on STEP_UP | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA33 | Duplicate click suppression | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | pending unresolved | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA34 | Lost-ack retry reuses operation identity | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | ambiguous retry key; step-up does not ambiguous-retry | vitest governance-lifecycle | PASS | frontend | PARTIAL |
| FA35 | Definitive vs ambiguous failure distinct | master-security-privileged-retry.test.ts | classify | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA36 | Operation conflict no uncontrolled retry | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA37 | User/membership switch cannot retarget pending | seal-b2-terminal-stateful.integration.test.tsx | F32: deferred getUser while switching users… | vitest stateful | user B unchanged | frontend | PASS |
| FA38 | Stale responses cannot overwrite drawer | seal-b2-terminal-stateful.integration.test.tsx | F32: deferred getUser… | vitest stateful | isolation + EA isolation tests | frontend | PASS |
| FA39 | Refresh failure no mutation replay | seal-b2-terminal-stateful.integration.test.tsx | F32: membership mutation then failed… | vitest stateful | reactivate ×1 | frontend | PASS |
| FA40 | Individual session revoke stable operation ID | usr-p3b4-http-contract.postgres.integration.spec.ts (no frontend vitest) | R10-E/F/H/K | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA41 | All-session revoke stable operation ID | usr-p3b4-http-contract.postgres.integration.spec.ts (no frontend vitest) | R10-F/I/J/K03 | USR_P3B3 gate | BACKEND_HTTP_ONLY | USR_P3B4_R10_HTTP_CROSSWALK.md | PARTIAL |
| FA42 | MFA reset reason + retry identity | seal-b2-terminal-stateful.integration.test.tsx | session single revoke…; session revoke revoke-all and MFA reset… | vitest stateful | target session revoke UI + revoke-all/MFA authoritative refresh | frontend | PARTIAL |
| FA43 | Deletion target/reason/PRIVACY_DATA_DELETION step-up | UserDetailDrawer.privileged-actions.ui.test.tsx | delete + unknown outcome 503 | vitest privileged-actions | PASS | frontend | PARTIAL |
| FA44 | Ambiguous deletion no automatic replay | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | USER_DELETION_BLOCKED | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |
| FA45 | Governed deletion blockers represented | UserDetailDrawer.privileged-actions.ui.test.tsx | blocked delete | vitest | PARTIAL | frontend | PARTIAL |
| FA46 | Audit navigation authoritative links | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA47 | Loading/empty/error/cancellation states | - | - | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA48 | Responsive layout, keyboard, focus, modals | - | Playwright | - | NOT_EXECUTED | - | NOT_EXECUTED |
| FA49 | Nine locale keys + runtime localization | master-security-access-i18n-keys.test.ts | structural key parity only | vitest security-access | NO_RUNTIME_PROVIDER_EXECUTED_SEAL_A | frontend | PARTIAL |
| FA50 | No parallel IAM surface / no Master Billing delegation UI | UserDetailDrawer.privileged-actions.ui.test.tsx | no billing grant UI | vitest | PASS_LOCAL_PRIOR | frontend | PARTIAL |

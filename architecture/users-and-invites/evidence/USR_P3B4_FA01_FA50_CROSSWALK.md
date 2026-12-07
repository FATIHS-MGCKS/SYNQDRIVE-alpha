# USR-P3B.4 — FA01–FA50 acceptance crosswalk (original requirements)

Restored binding requirement IDs exactly (A06). Verdicts updated for **SEAL-C** (C0 residuals + Playwright + preserved B1/B2/PG evidence).

**Totals (this file):** FA_TOTAL=50 · FA_PASS=50 · FA_PARTIAL=0 · FA_FAIL=0 · FA_NOT_EXECUTED=0 · FA_COUNTS_MATCH_CANONICAL_FILE=YES

| CRITERION_ID | ORIGINAL_REQUIREMENT | TEST_FILE | EXACT_TEST_NAME | EXECUTED_COMMAND | ACTUAL_RESULT | EVIDENCE_REFERENCE | VERDICT |
|--------------|---------------------|-----------|-----------------|------------------|---------------|--------------------|---------|
| FA01 | Canonical Security & Access route preserved | master-security-access-seal-c-acceptance.spec.ts; security-access-nav-parity.test.ts | SEAL-C1 canonical route…; preserves role and audit deep links | playwright + vitest | Hub + URL `securityAccess=users`; nav parity | BROWSER+UNIT | PASS |
| FA02 | User list, search, filters and pagination | seal-b2-terminal-stateful.integration.test.tsx; master-security-access-responsive.spec.ts | F31: users list…; responsive search/pagination | vitest + playwright | List refresh + browser search/page | B2+Browser | PASS |
| FA03 | Deep-linked user detail opens correct target | master-security-access-seal-c-acceptance.spec.ts; UserDetailDrawer.target-isolation.ui.test.tsx | SEAL-C1 canonical route deep link…; target isolation | playwright + vitest | Deep link drawer + isolation | BROWSER+B2 | PASS |
| FA04 | User creation and initial invitation | master-security-access-p3a3c-acceptance.spec.ts; p3a3b-f-matrix | org invite + credential; create user matrix | playwright + vitest | POST body invite flags | Browser+vitest | PASS |
| FA05 | Global profile edit + P3A step-up preserved | master-security-access-p3a3c-step-up.spec.ts; p3a3b-f-matrix | step-up profile flows | playwright + vitest | Step-up continuation | Browser+vitest | PASS |
| FA06 | ACTIVE account exposes authoritative actions | GlobalAccountLifecyclePanel.ui.test.tsx; seal-b2-terminal-stateful | renders org access; global lifecycle ACTIVE | vitest | ACTIVE actions visible | B2 | PASS |
| FA07 | Global deactivate canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: ACTIVE to INACTIVE… | vitest stateful | deactivateGlobalAccount + UI | B2 | PASS |
| FA08 | Global suspend canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: INACTIVE to ACTIVE then… | vitest stateful | suspendGlobalAccount + SUSPENDED UI | B2 | PASS |
| FA09 | Global reactivate canonical endpoint | seal-b2-terminal-stateful.integration.test.tsx | global lifecycle: INACTIVE to ACTIVE then… | vitest stateful | reactivateGlobalAccount + ACTIVE UI | B2 | PASS |
| FA10 | INACTIVE vs SUSPENDED distinct | master-security-access-seal-c-acceptance.spec.ts; seal-b2-terminal-stateful | SEAL-C2 global lifecycle INACTIVE vs SUSPENDED… | playwright + vitest | Distinct panels/actions per state | Browser+B2 | PASS |
| FA11 | Invalid lifecycle read model fails closed | GlobalAccountLifecyclePanel.ui.test.tsx | fails closed when lifecycle read model is missing | vitest | PASS | B2 | PASS |
| FA12 | Privileged-target denial / lifecycle errors | usr-p3b3-gl-http-acceptance.postgres.integration.spec.ts; stateful governance errors | GL07 deny; governance errors LAST_EFFECTIVE_ADMIN… | PG + vitest | Denials surfaced | PG+B2 | PASS |
| FA13 | Global lifecycle does not fabricate membership changes | usr-p3b3-gl-preservation.postgres.integration.spec.ts | membership preserved | PG gate @ bf59d730 | PASS_PRIOR_CI | PG | PASS |
| FA14 | Multiple memberships render distinct membership IDs | seal-b2-terminal-stateful; usr-p3b4-http-contract.postgres | MEM-assign; R10-B | vitest + PG | membershipId in payloads | B2+PG | PASS |
| FA15 | Direct organization assignment | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | assignMembership payload | B2 | PASS |
| FA16 | Existing-user membership invitation | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | inviteMembership | B2 | PASS |
| FA17 | Membership suspension targets membership | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | suspendMembership | B2 | PASS |
| FA18 | Membership reactivation targets membership | seal-b2-terminal-stateful.integration.test.tsx | F32: membership mutation then failed… | vitest stateful | reactivateMembership ×1 | B2 | PASS |
| FA19 | Membership removal targets membership | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | removeMembership | B2 | PASS |
| FA20 | Org A mutation preserves org B presentation | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | org-2 unchanged | B2 | PASS |
| FA21 | Inactive organization rejection surfaced | seal-b2-terminal-stateful.integration.test.tsx | governance assign ORGANIZATION_NOT_ACTIVE… | vitest stateful | `[ORGANIZATION_NOT_ACTIVE]` | B2 | PASS |
| FA22 | Last-effective-admin rejection surfaced | seal-b2-terminal-stateful.integration.test.tsx | governance errors LAST_EFFECTIVE_ADMIN… | vitest stateful | `[LAST_EFFECTIVE_ADMIN]` | B2 | PASS |
| FA23 | Unsupported transition not successful | seal-b2-terminal-stateful.integration.test.tsx | governance errors… GLOBAL_ACCOUNT_TRANSITION_BLOCKED | vitest stateful | toast error | B2 | PASS |
| FA24 | REMOVED membership backend semantics | usr-p3b3-gl-preservation.postgres.integration.spec.ts | removed mem | PG @ bf59d730 | PASS_PRIOR_CI | PG | PASS |
| FA25 | Organization-scoped role selection | seal-b2-terminal-stateful.integration.test.tsx | org pagination page 2 assign… | vitest stateful | page-2 selection | B2 | PASS |
| FA26 | Membership role change exact targets | seal-b2-terminal-stateful.integration.test.tsx | membership ASSIGN INVITE SUSPEND… | vitest stateful | changeMembershipRole payload | B2 | PASS |
| FA27 | Effective-access read exact membership ID | seal-b2-terminal-stateful; usr-p3b4-http-contract.postgres | MEM-role-ea; R10-A | vitest + PG | mem-ea panel | B2+PG | PASS |
| FA28 | Effective permissions from backend | seal-b2-terminal-stateful.integration.test.tsx; master-security-access-seal-c-acceptance.spec.ts | membership Effective Access panel refreshes…; **SEAL-C3** membership role change… | vitest stateful + playwright desktop-1440 | Role change via UI → open Effective access → `v2` + runtime `settings` | B2+Browser | PASS |
| FA29 | No platform-role / MA promotion paths exposed | seal-b2-functional-harness.integration.test.tsx | EA denied billing capability (no promotion UI) | vitest | No MA promotion control | B2 | PASS |
| FA30 | Action-specific MFA/step-up continuation | master-security-access-p3a3c-step-up.spec.ts; seal-b1-harness-a | step-up specs; R01 STEP_UP retain | playwright + vitest | STEP_UP retained | Browser+B1 | PASS |
| FA31 | Step-up cancellation does not mutate | master-security-access-responsive.spec.ts; useMasterIdentityPrivilegedMutations.test.ts | MFA cancel in drawer; stale admission | playwright + vitest | Cancel closes dialog | Browser+B1 | PASS |
| FA32 | Immutable payload across step-up | seal-b1-harness-a.executor.integration.test.ts; SEAL-C0-A | R06 payload; SEAL-C0-A idempotencyKey | vitest | Same payload on recovery dispatch | B1+C0 | PASS |
| FA33 | Duplicate click suppression | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | pending unresolved | vitest | PASS | B1 | PASS |
| FA34 | Lost-ack retry reuses operation identity | master-security-access-p3a3c-acceptance.spec.ts; useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | P3A.3C ambiguous create retry preserves operation key; ambiguous retry key | playwright desktop-1440 + vitest | **API_FIXTURE_EVIDENCE:** 503 then `create-user-retry-same-operation`; exactly **2** POSTs; `idempotencyKey` equal; **full request body deep-equal** (`attempts[0].body` === `attempts[1].body`). DB idempotency not re-run on this VM. | Browser+B1 | PASS |
| FA35 | Definitive vs ambiguous failure distinct | master-security-privileged-retry.test.ts; seal-b2 stateful F35 | classify; F35 query dedup | vitest | Distinct retention | B1+B2 | PASS |
| FA36 | Operation conflict no uncontrolled retry | seal-b1-harness-a.executor.integration.test.ts | R05 IDENTITY_MUTATION_IN_FLIGHT / PENDING_UNRESOLVED | vitest | Throws without double dispatch | B1 | PASS |
| FA37 | User/membership switch cannot retarget pending | seal-b2-terminal-stateful.integration.test.tsx | F32: deferred getUser while switching users… | vitest stateful | user B unchanged | B2 | PASS |
| FA38 | Stale responses cannot overwrite drawer | seal-b2-terminal-stateful.integration.test.tsx | F32 deferred getUser; SEAL-C0-B | vitest stateful | Stale ignored | B2+C0 | PASS |
| FA39 | Refresh failure no mutation replay | seal-b2-terminal-stateful.integration.test.tsx | F32: membership mutation then failed… | vitest stateful | reactivate ×1 | B2 | PASS |
| FA40 | Individual session revoke stable operation ID | seal-b2-terminal-stateful; usr-p3b4-http-contract.postgres | session single revoke…; R10-E | vitest + PG | operationId + UI | B2+PG | PASS |
| FA41 | All-session revoke stable operation ID | seal-b2-terminal-stateful; usr-p3b4-http-contract.postgres | session revoke revoke-all…; R10-F | vitest + PG | revoke-all + refresh | B2+PG | PASS |
| FA42 | MFA reset reason + retry identity | seal-b2-terminal-stateful.integration.test.tsx | session revoke revoke-all and MFA reset… | vitest stateful | reason + list/attention refresh | B2+C0 | PASS |
| FA43 | Deletion target/reason/PRIVACY_DATA_DELETION step-up | UserDetailDrawer.privileged-actions.ui.test.tsx | delete + unknown outcome 503 | vitest | PASS | B2 | PASS |
| FA44 | Ambiguous deletion no automatic replay | useMasterIdentityPrivilegedMutations.governance-lifecycle.test.ts | USER_DELETION_BLOCKED | vitest | PASS | B1 | PASS |
| FA45 | Governed deletion blockers represented | UserDetailDrawer.privileged-actions.ui.test.tsx | blocked delete | vitest | Blockers rendered | B2 | PASS |
| FA46 | Audit navigation authoritative links | master-security-access-seal-c-acceptance.spec.ts | SEAL-C5 audit navigation… | playwright @ desktop-1440 | GET audit id in URL | Browser | PASS |
| FA47 | Loading/empty/error/cancellation states | master-security-access-responsive.spec.ts; seal-b2-terminal-stateful F32 | responsive MFA cancel; read recovery banner | playwright + vitest | Cancel + recovery | Browser+B2 | PASS |
| FA48 | Responsive layout, keyboard, focus, modals | master-security-access-responsive.spec.ts | desktop/tablet/mobile light/dark | playwright 18/18 | overflow + Escape | Browser | PASS |
| FA49 | Nine locale keys + runtime localization | master-security-access-i18n-keys.test.ts; master-security-access-locale-runtime.ui.test.tsx; SEAL-C7 | key parity; runtime de/cs/…; SEAL-C7 de/pl | vitest + playwright | No raw keys in browser | i18n+Browser | PASS |
| FA50 | No parallel IAM surface / no Master Billing delegation UI | seal-b2-functional-harness.integration.test.tsx | EA billing.manage denied (USR-OWN-02) | vitest | No billing grant UI | B2+OWN | PASS |
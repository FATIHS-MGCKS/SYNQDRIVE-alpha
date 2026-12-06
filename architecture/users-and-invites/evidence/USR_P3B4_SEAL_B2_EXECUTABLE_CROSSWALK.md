# USR-P3B4 SEAL-B2 — Executable product crosswalk (stateful workflow seal)

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**B1 accepted:** `83c71e8f5056775175ed00bbc4d84f72b92d7df3` (44/44 — unchanged)  
**Main integrated:** `19121e7c8e5135961dddba9de811e62b7ee9e6d7` (P2B5 permanent CI preserved)

**Commands (observed this seal):**

```bash
cd frontend && npx vitest run src/master/security-access
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
```

**Observed:** security-access **199 / 38** files; expanded bundle **218 / 42** files; `npm run build` PASS; `i18n:check:ci` PASS; users graph PASS; registry validator PASS (DSRG js-yaml optional skip documented).

| Requirement ID | Test file | Exact test name | API / mutation assertion | Authoritative UI / read assertion | Verdict |
|----------------|-----------|-----------------|--------------------------|----------------------------------|---------|
| F31-search | seal-b2-terminal-stateful.integration.test.tsx | F31: users list refresh preserves search query without remounting tab | `listUsers` with `search: needle` before/after refresh | Search input preserved | PASS |
| F31-mfa-page | same | F31: master-admins variant refresh preserves mfaState filter page 2 parallel refresh dedup and stale query ignored | `mfaState`, `page`, `platformRole`; deduped parallel refresh; stale response ignored | Page 2 + MFA filter preserved | PASS |
| F31-master-admins | same | (master-admins variant test above) | `platformRole: MASTER_ADMIN` in query | Authoritative refresh without remount | PASS |
| F31-dedup | same | (master-admins variant test above) | Single in-flight `listUsers` for logical refresh | No duplicate identical dispatch | PASS |
| F32-recovery | same | F32: membership mutation then failed authoritative GET shows recovery and read-only retry updates UI once | `reactivateMembership` ×1 | Recovery banner + ACTIVE row after retry | PASS |
| F32-target-switch | same | F32: target switch while read recovery pending does not contaminate user B | No B-side mutation | B detail; no recovery banner | PASS |
| F32-deferred | same | F32: deferred getUser while switching users leaves user B unchanged when user A resolves late | Pending A read | B text unchanged | PASS |
| F32-stale-mutation-deny | same | F32: stale detail blocks second membership mutation after failed authoritative read | `reactivateMembership` remains ×1 | Stale banner; second action blocked | PASS |
| F32-recovery-dedup | same | F32: double recovery click does not duplicate getUser beyond one retry read | `getUser` count bounded on retry | Recovery completes once | PASS |
| F32-read-only-retry | same | (F32 recovery test) | No second `reactivateMembership` on retry | Read-only retry updates UI | PASS |
| GL-deactivate | same | global lifecycle: ACTIVE to INACTIVE updates authoritative status chip in drawer | `deactivateGlobalAccount` | INACTIVE chip; org access usability | PASS |
| GL-suspend-reactivate | same | global lifecycle: INACTIVE to ACTIVE then ACTIVE to SUSPENDED then SUSPENDED to ACTIVE | `reactivateGlobalAccount`, `suspendGlobalAccount` | Status chips + eligibility | PASS |
| MEM-assign | same | membership ASSIGN INVITE SUSPEND REMOVE ROLE_CHANGE with two org rows updates authoritative UI | Canonical payloads per op | Row statuses; org-2 unchanged | PASS |
| MEM-reactivate | same | (reactivation in F32 + membership suite) | `reactivateMembership` | ACTIVE row | PASS |
| MEM-role-ea | same | (ROLE_CHANGE in membership suite) | `changeMembershipRole` + `getMembershipRoleAccess` | Effective access panel updates | PASS |
| MEM-remove-ea | same | (REMOVE in membership suite) | `removeMembership` | Removed row absent; access cleared | PASS |
| DENY-last-admin | same | governance errors: LAST_EFFECTIVE_ADMIN remove inactive org assign filter GLOBAL_ACCOUNT_TRANSITION_BLOCKED deactivate | `removeMembership` reject `[LAST_EFFECTIVE_ADMIN]` | No false success | PASS |
| DENY-inactive-org | same | (same test) | Inactive org not selectable / assign blocked | Prior state preserved | PASS |
| DENY-unsupported-transition | same | (same test) | `deactivateGlobalAccount` → `[GLOBAL_ACCOUNT_TRANSITION_BLOCKED]` | Governed error surfaced | PASS |
| DISC-org-page | same | org pagination page 2 assign selection and role pagination page 2 in role-change dialog | `listOperational` page 2 | Org/role from page 2 selected | PASS |
| DISC-role-retry | same | role discovery retry uses assign-invite-roles-retry after initial listOrgRoles failure | `listOrgRoles` retry | Confirm enabled after retry | PASS |
| DISC-role-fail | seal-b2-functional-harness.integration.test.tsx | B2: failed organization role discovery disables assign confirmation | No `assignMembership` | Confirm disabled | PASS |
| EA-malformed | seal-b2-functional-harness.integration.test.tsx | B2: malformed effective access response fails closed | Partial DTO | `MALFORMED_RESPONSE`; no panel | PASS |
| EA-projections | seal-b2-functional-harness.integration.test.tsx | B2: effective access drawer renders authoritative and runtime projections | Full DTO | Authoritative/runtime testids | PASS |
| SEC-revoke-mfa | seal-b2-terminal-stateful.integration.test.tsx | session revoke revoke-all and MFA reset refresh sessions and user detail authoritatively | `revokeSession`, `revokeAllSessions`, `resetUserMfa` | `listUserSessions` / `getUser` refreshed | PASS |
| B1-deletion-D03 | UserDetailDrawer.deletion-seal-b1.ui.test.tsx | D03: failed reconciliation read preserves unknown outcome | Reconcile `getUser` fail | Unresolved deletion preserved | PASS |
| B1-executor | useMasterIdentityPrivilegedMutations.ts | — | **No diff** on branch | B1 harness preserved | PASS |

**PARTIAL / SEAL-C browser (unchanged obligation, not blocking product wiring):**

| Requirement | Reason | Verdict |
|-------------|--------|---------|
| FA01/FA02 full list browser matrix | Browser-only list UX | NOT_EXECUTED (SEAL-C) |
| FA10 INACTIVE vs SUSPENDED visual distinction | Browser polish | NOT_EXECUTED (SEAL-C) |
| FA46 audit deep-link navigation | Not in B2 scope | NOT_EXECUTED (SEAL-C) |
| FA47/FA48 loading/keyboard/responsive | Browser | NOT_EXECUTED (SEAL-C) |

**Unsupported predecessor claims corrected:** remount list refresh; recovery without visible detail.

**B2 summary counts (this file):** PASS **27**; PARTIAL/NOT_EXECUTED browser **4** grouped; FAIL **0**.
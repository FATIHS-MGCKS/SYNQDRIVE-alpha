# USR-P3B4 SEAL-B2 — Executable product crosswalk (bounded functional UI)

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Predecessor (SEAL-B1 accepted):** `83c71e8f5056775175ed00bbc4d84f72b92d7df3`  
**Mode:** Rendered production components + existing B1 executor; no new IAM architecture.

**Mandatory frontend commands (post-B2):**

```bash
cd frontend && npx vitest run src/master/security-access
```

**Observed security-access scope:** 37 files, **182 passed**, 0 failed, 0 skipped.

```bash
cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
```

**Observed expanded regression:** 41 files, **201 passed**, 0 failed, 0 skipped.  
**B1 floor preserved:** 44/44 executable rows in `USR_P3B4_SEAL_B1_EXECUTABLE_CROSSWALK.md` unchanged.

| B2 area | Test file | Test name | Key assertions | Verdict |
|---------|-----------|-----------|------------------|---------|
| B2.1 Global deactivate | `seal-b2-functional-harness.integration.test.tsx` | `B2: global deactivate submits through executor` | `deactivateGlobalAccount('user-a', …)`; op `global-lifecycle` / `deactivate`; `onChanged` after success | PASS |
| B2.2 Role discovery failure blocks assign | same | `B2: failed organization role discovery disables assign confirmation` | `assign-invite-roles-error`; confirm disabled; `assignMembership` not called | PASS |
| B2.2 Direct assign | same | `B2: direct assign dispatches canonical payload and refreshes` | `organizationId: org-1`, `membershipRole: WORKER`; `onChanged` | PASS |
| B2.2 Reactivate membership | same | `B2: membership reactivate success dispatches canonical membership target` | `reactivateMembership('user-a','mem-s',…)`; refresh callback | PASS |
| B2.2 Remove membership | same | `B2: membership remove success dispatches governed reason payload` | `removeMembership` with reason ≥10 chars | PASS |
| B2.3 Effective access presentation | same | `B2: effective access drawer renders authoritative and runtime projections` | Separate `authoritative-effective-list` vs `runtime-effective-list`; decision reasons; override limitation banner | PASS |
| B2.3 Stale read isolation | `EffectiveAccessDrawer.isolation.ui.test.tsx` | `does not apply user A delayed response after user B is selected` | Prior harness (unchanged) | PASS |
| B2.1 Lifecycle fail-closed | `GlobalAccountLifecyclePanel.ui.test.tsx` | `fails closed when lifecycle read model is missing` | Prior harness | PASS |

**Not in SEAL-B2 (SEAL-C / browser):** FA01–FA02 list UX, FA10 browser distinction, FA23 unsupported-transition matrix, FA46 audit navigation, FA47–FA48 full loading/keyboard/browser acceptance.

**Infrastructure supersession (B1 predecessor):** Owner rerun validated Vehicle Detail + Legal Documents typecheck on HEAD `83c71e8f5`; PostgreSQL job `47258938792` — see PR comment `7400603515`.
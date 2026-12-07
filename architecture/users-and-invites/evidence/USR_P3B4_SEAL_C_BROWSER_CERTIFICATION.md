# USR-P3B4 SEAL-C — Full functional browser acceptance

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Predecessor certified HEAD:** `bf59d73060743d1cc08651b905049cda77a46ad0` (SEAL-B2 assertion)  
**Main:** `19121e7c8e5135961dddba9de811e62b7ee9e6d7`

## C0 mandatory entry (Vitest stateful harness)

| Check | Evidence | Result |
|-------|----------|--------|
| C0-A production drawer MFA step-up + authoritative read failure + MFA UI continuation | `seal-b2-terminal-stateful.integration.test.tsx` → `SEAL-C0-A: STEP_UP stored then detail read fails then MFA UI continues without extra mutations` | PASS — **same mounted drawer**: `resetUserMfa` checkpoints **1 → 1 → 1 → 2**; stale footer **Refresh** → `detail-authoritative-stale-banner` + recovery banner; privileged mutation count frozen through read fail + MFA grant; **no** MFA-reset success toasts after MFA grant or read recovery; **exactly one** success toast after deliberate second reset; second payload **non-empty** `idempotencyKey` **≠** first. STEP_UP retry while privileged surface stale uses existing `IDENTITY_ADMISSION_STALE` path (**no** `onSuccess` / success toast). |
| C0-C hub search + MFA filter + row/overview attention vs mocks | same file → `SEAL-C0-C: hub search and MFA filter preserved; row + hub attention match mocks after session/MFA actions` | PASS — `master-admins` hub: search `a@test` + MFA filter `ENABLED`; overview **MetricCard** value `metricAttentionTotal` **2 → 1** (not `body.textContent` slice); revoke-all + MFA reset auto-refreshes list — **no manual users refresh** before row-under-ENABLED assertion; `security-users-tab` row absent while filter/search preserved. |
| C0-B registered list refresh promise ownership (A→B→A) | same file → `SEAL-C0-B: registered A→B→A refresh shares current promise; obsolete A1 cannot release ownership` | PASS — deferred `listUsers` for broad query; second registered refresh shares in-flight A2; obsolete A1 completion cannot apply stale broad row |

**Product (minimal):**

- `UserDetailDrawer.tsx` — `detailAuthoritativeStaleRef`; footer refresh preserves detail when identity `STEP_UP` pending; MFA reset privileged admission only (no stale bypass).
- `useMasterIdentityPrivilegedMutations.ts` — STEP_UP retry on stale privileged admission: clear pending via existing stale path without `onSuccess` (ambiguous-outcome protection unchanged).
- `SecurityUsersTab.tsx` — in-flight refresh cleared only when `promise` identity matches (C0-B); `data-testid="security-users-tab"` for harness row scoping.

## `main` integration (#2559 OD-CI-01) — dashboard typecheck

Merged `origin/main` into PR #2554. **`GATE_TYPECHECK`** in `master-dashboard-p2b5-gate-suite-manifest.json` matches **#2559** (`bounded-typecheck.mjs --ci` + frontend `tsc -b`) — **no** remaining PR deviation for dashboard gate typecheck vs `main`.

**Shell-wide `NODE_OPTIONS=--max-old-space-size=12288` export:** **not** present on this branch after merge/revert. PR branch vs `main` diff for CI packaging: **no** workflow YAML delta (Vehicle/Legal typecheck restored to `main` caps). Prior branch-only 12288 shell manifest entry **superseded** by bounded backend partitions from #2559.

## Browser harness (API-boundary fixtures — labelled)

**Fixture module:** `frontend/e2e/security-access-fixtures.ts` (extended lifecycle, master-admins list, activity-log detail).

**Commands:**

```bash
cd frontend && npx playwright install chromium
cd frontend/e2e && npx playwright test master-security-access-seal-c-acceptance.spec.ts --project=desktop-1440
cd frontend/e2e && npx playwright test master-security-access-responsive.spec.ts --project=desktop-1440 --project=tablet-768 --project=mobile-390
```

**Screenshot visual review (agent attestation):** C1/C2/C5/C7 and P3A.3C (`p3a3c-create-form-before-submit.png`, `p3a3c-org-invite-result.png`) reviewed for expected hub/drawer hierarchy, lifecycle action visibility, audit deep-link URL, and localized copy (no raw i18n keys). **SEAL-C3** `seal-c3-effective-access-after-role-change.png` shows Effective access `v2` after Change role.

**SEAL-C spec (6 tests, desktop-1440):**

| Test | Assertions | Screenshots |
|------|------------|-------------|
| SEAL-C1 canonical route deep link drawer and history | Hub, users tab URL, deep-linked drawer, back/forward, Escape close | `seal-c-users-list-deep-link-drawer.png` |
| SEAL-C1 master-admins tab variant | `platformRole=MASTER_ADMIN` GET, row visible | `seal-c-master-admins-list.png` |
| SEAL-C2 global lifecycle INACTIVE vs SUSPENDED | `global-account-lifecycle-panel`; reactivate visible; deactivate/suspend hidden per state | `seal-c-lifecycle-inactive.png`, `seal-c-lifecycle-suspended.png` |
| SEAL-C5 audit navigation | Privileged activity button → GET `/admin/activity-log/{SA_AUDIT_FIXTURE_ID}`; URL contains audit id | `seal-c-audit-drawer.png` |
| SEAL-C7 localization de + pl | No raw `master.securityAccess.*` keys in hub | `seal-c-locale-de-mobile.png`, `seal-c-locale-pl-mobile.png` |
| SEAL-C3 membership → effective access | Change role → Effective access panel `v2` + runtime settings | `seal-c3-effective-access-after-role-change.png` |

**Responsive (18 tests):** internal viewports **1280×800**, **768×1024**, **375×812** (Playwright projects desktop-1440 / tablet-768 / mobile-390 label runners only). Screenshots under `frontend/e2e/test-results/seal-c-evidence/` (override: `SEAL_C_EVIDENCE_DIR`).

**Closeout browser execution (SEAL-C final):** `p3a2-provisioning`, `p3a3c-acceptance`, `p3a3c-step-up` + SEAL-C + responsive. **P3A.3C ambiguous create retry** (`master-security-access-p3a3c-acceptance.spec.ts`): **API_FIXTURE_EVIDENCE** — exactly **2** POSTs; **non-empty** equal `idempotencyKey`; deep-equal bodies; **11/11** Playwright projects PASS on 2026-12-07 agent rerun (`-c e2e/playwright.config.ts`). Full regression JSON: `/opt/cursor/artifacts/seal-c-playwright-report.json` (post full-suite run).

**SEAL_C_FINAL_VERDICT=PASS** — C0-A/C0-C accepted; `origin/main` merged including **#2560** (merge `1c2338b8a`); exact-head GitHub CI green on **`6154d3521`** (same tree; CI retrigger commit).

| Gate | Run | Critical jobs |
|------|-----|----------------|
| Vehicle Detail | [47904782125](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904782125) | [Typecheck](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904782125/job/146930712361), [CI gate](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904782125/job/146954640634) **success** |
| Legal Documents | [47904781556](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781556) | [Typecheck](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781556/job/146930095966), [CI gate](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781556/job/146943678119) **success** |
| Master Dashboard P2B.5 | [47904781874](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781874) | [Typecheck](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781874/job/146930790150), [CI gate](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781874/job/146959595073) **success** |
| USR-P3A PostgreSQL | [47904781597](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781597) | [Disposable PG certification](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/47904781597/job/146926759510) **success** |

**Portable evidence:** `frontend/e2e/seal-c-evidence.ts`; machine-readable JSON: `SEAL_C_EVIDENCE_DIR` + `MASTER_DASHBOARD_P2B5_PLAYWRIGHT_JSON_REPORT=/opt/cursor/artifacts/seal-c-playwright-report.json` when set.

## Vitest regression floors (observed this seal)

```bash
cd frontend && npx vitest run src/master/security-access
# 206 tests / 38 files (21 stateful including C0)

cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
# 225 tests / 42 files (floor 224 preserved)
```

`npx tsc -b` + `vite build` PASS; `npm run i18n:check:ci` PASS; users graph PASS; registry validator PASS (DSRG js-yaml optional skip documented).

## PostgreSQL exact-HEAD

Local disposable loopback PG **blocked** on this agent VM (no Docker daemon / no Postgres listener). Exact-head certification deferred to GitHub Actions run on post-push HEAD (same gate as assertion seal).
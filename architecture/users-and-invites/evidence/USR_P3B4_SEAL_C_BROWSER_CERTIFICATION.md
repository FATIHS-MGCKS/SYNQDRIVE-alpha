# USR-P3B4 SEAL-C — Full functional browser acceptance

**Branch:** `cursor/usr-p3b4-frontend-implementation-44c2` (PR #2554)  
**Predecessor certified HEAD:** `bf59d73060743d1cc08651b905049cda77a46ad0` (SEAL-B2 assertion)  
**Main:** `19121e7c8e5135961dddba9de811e62b7ee9e6d7`

## C0 mandatory entry (Vitest stateful harness)

| Check | Evidence | Result |
|-------|----------|--------|
| C0-A live freshness on stored step-up continuation | `seal-b2-terminal-stateful.integration.test.tsx` → `SEAL-C0-A: live stale ref blocks stored step-up continuation then recovery allows dispatch` | PASS — stale `retryPendingAfterStepUp` throws `IDENTITY_ADMISSION_STALE`, clears pending; fresh `runWithStepUp` dispatches with same payload |
| C0-B list refresh promise ownership (A→B→A) | same file → `SEAL-C0-B: obsolete same-query refresh completion cannot apply after A→B→A sequence` | PASS — obsolete broad refresh cannot overwrite needle query UI |
| C0-C security mutation list + attention refresh | same file → `session revoke revoke-all and MFA reset refresh sessions and user detail authoritatively` | PASS — `onUsersListRefresh` / `onAttentionRefresh` counters increase after revoke-all and MFA reset |

**Product (minimal):**

- `UserDetailDrawer.tsx` — `detailAuthoritativeStaleRef` for live admission on privileged mutations.
- `SecurityUsersTab.tsx` — in-flight refresh cleared only when `promise` identity matches (C0-B).

## Browser harness (API-boundary fixtures — labelled)

**Fixture module:** `frontend/e2e/security-access-fixtures.ts` (extended lifecycle, master-admins list, activity-log detail).

**Commands:**

```bash
cd frontend && npx playwright install chromium
cd frontend/e2e && npx playwright test master-security-access-seal-c-acceptance.spec.ts --project=desktop-1440
cd frontend/e2e && npx playwright test master-security-access-responsive.spec.ts --project=desktop-1440 --project=tablet-768 --project=mobile-390
```

**SEAL-C spec (5 tests, desktop-1440):**

| Test | Assertions | Screenshots |
|------|------------|-------------|
| SEAL-C1 canonical route deep link drawer and history | Hub, users tab URL, deep-linked drawer, back/forward, Escape close | `seal-c-users-list-deep-link-drawer.png` |
| SEAL-C1 master-admins tab variant | `platformRole=MASTER_ADMIN` GET, row visible | `seal-c-master-admins-list.png` |
| SEAL-C2 global lifecycle INACTIVE vs SUSPENDED | `global-account-lifecycle-panel`; reactivate visible; deactivate/suspend hidden per state | `seal-c-lifecycle-inactive.png`, `seal-c-lifecycle-suspended.png` |
| SEAL-C5 audit navigation | Privileged activity button → GET `/admin/activity-log/{SA_AUDIT_FIXTURE_ID}`; URL contains audit id | `seal-c-audit-drawer.png` |
| SEAL-C7 localization de + pl | No raw `master.securityAccess.*` keys in hub | `seal-c-locale-de-mobile.png`, `seal-c-locale-pl-mobile.png` |

**Responsive (18 tests, 3 projects × 6 theme/viewport combos):** search, pagination, drawer MFA cancel, Escape, overflow check — screenshots `master-security-access-*` under `/opt/cursor/artifacts/`.

**Complementary Playwright (pre-existing, not re-run this seal unless CI):** `master-security-access-p3a2-provisioning.spec.ts`, `master-security-access-p3a3c-acceptance.spec.ts`, `master-security-access-p3a3c-step-up.spec.ts`.

## Vitest regression floors (observed this seal)

```bash
cd frontend && npx vitest run src/master/security-access
# 205 tests / 38 files (20 stateful including C0)

cd frontend && npx vitest run src/master/security-access src/lib/auth-api-transport.continuity.test.ts src/master/master-mfa-step-up-orchestration.test.ts src/master/master-step-up-retry-scope.test.ts src/master/master-app-mfa-lifecycle.integration.test.ts
# 224 tests / 42 files
```

`npx tsc -b` + `vite build` PASS; `npm run i18n:check:ci` PASS; users graph PASS; registry validator PASS (DSRG js-yaml optional skip documented).

## PostgreSQL exact-HEAD

Local disposable loopback PG **blocked** on this agent VM (no Docker daemon / no Postgres listener). Exact-head certification deferred to GitHub Actions run on post-push HEAD (same gate as assertion seal).
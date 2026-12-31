# PRS-U-P6-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-008 |
| Branch | `cursor/prs-u-p6-008-activities-tasks-1ad7` |
| Base (dispatch) | `main` @ `415d2ae2a1a1a57e2a5e7a7e63bd6bba101c737f` (#2956 merge) |
| Owner OD | PRS-OD-016 |
| PR | [#2957](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2957) |
| Status | **MERGED** ([#2957](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2957) merge `37f43079dc8ae4a284e8f9b064b7c63cc4a9cc24`; certified substance HEAD `fa9278d010ebd016c0cf8d97cbc40261292c0a51`) |
| Scope tier | **50 paths** vs `main@415d2ae2` — **T0** (22) + **T1** (9) + **T2** (19); path-complete inventory below |

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20261230150000_prs_p6_u008_activities_tasks/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `architecture/prospects/fixtures/prospect-activity-types.v1.json` |
| **T0** | 4 | `backend/src/modules/prospects/activities-tasks/prospect-crm-activities-tasks.service.ts` |
| **T0** | 5 | `backend/src/modules/prospects/activities-tasks/prospect-crm-activities-tasks.service.spec.ts` |
| **T0** | 6 | `backend/src/modules/prospects/dto/create-prospect-activity.dto.ts` |
| **T0** | 7 | `backend/src/modules/prospects/dto/list-prospect-activities-query.dto.ts` |
| **T0** | 8 | `backend/src/modules/prospects/dto/prospect-activity-response.dto.ts` |
| **T0** | 9 | `backend/src/modules/prospects/dto/create-prospect-task.dto.ts` |
| **T0** | 10 | `backend/src/modules/prospects/dto/update-prospect-task.dto.ts` |
| **T0** | 11 | `backend/src/modules/prospects/dto/list-prospect-tasks-query.dto.ts` |
| **T0** | 12 | `backend/src/modules/prospects/dto/prospect-task-response.dto.ts` |
| **T0** | 13 | `backend/src/modules/prospects/dto/index.ts` |
| **T0** | 14 | `backend/src/modules/prospects/prospects.controller.ts` |
| **T0** | 15 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 16 | `backend/src/modules/users/platform-permissions/master-prospects-platform-permission.catalog.ts` |
| **T0** | 17 | `backend/src/modules/users/platform-permissions/platform-permission.constants.ts` |
| **T0** | 18 | `backend/src/modules/prospects/lead-score/prospect-lead-score.service.ts` |
| **T0** | 19 | `backend/src/modules/prospects/lead-score/prospect-lead-score.service.spec.ts` |
| **T0** | 20 | `backend/src/modules/prospects/prospects-activities-tasks.http-security.spec.ts` |
| **T0** | 21 | `backend/src/modules/prospects/prospects-activities-tasks.postgres.integration.spec.ts` |
| **T0** | 22 | `architecture/prospects/API_CONTRACT.md` |
| **T1** | 23 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a7b8c9d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d.json` |
| **T1** | 24 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e.json` |
| **T1** | 25 | `architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/c9d0e1f2-a3b4-4c5d-0e6f-7a8b9c0d1e2f.json` |
| **T1** | 26 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 27 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 28 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 29 | `architecture/prospects/evidence/P6_U007_IMPLEMENTATION_EVIDENCE.md` |
| **T1** | 30 | `architecture/prospects/evidence/P6_U008_IMPLEMENTATION_EVIDENCE.md` |
| **T1** | 31 | `architecture/platform-reorientation/PROGRESS_LEDGER.md` |
| **T2 (t56u)** | 32 | `backend/src/modules/prospects/activities-tasks/prospect-crm-activities-tasks.service.testing.stub.ts` |
| **T2 (t56u)** | 33 | `backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts` |
| **T2 (t56u)** | 34 | `backend/src/modules/prospects/prospects-activity-log.http-security.spec.ts` |
| **T2 (t56u)** | 35 | `backend/src/modules/prospects/prospects-ai-research-apply.http-security.spec.ts` |
| **T2 (t56u)** | 36 | `backend/src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts` |
| **T2 (t56u)** | 37 | `backend/src/modules/prospects/prospects-csv-template.http-security.spec.ts` |
| **T2 (t56u)** | 38 | `backend/src/modules/prospects/prospects-delete-admin.http-security.spec.ts` |
| **T2 (t56u)** | 39 | `backend/src/modules/prospects/prospects-export-research.http-security.spec.ts` |
| **T2 (t56u)** | 40 | `backend/src/modules/prospects/prospects-import-batches.http-security.spec.ts` |
| **T2 (t56u)** | 41 | `backend/src/modules/prospects/prospects-import-confirm.http-security.spec.ts` |
| **T2 (t56u)** | 42 | `backend/src/modules/prospects/prospects-import-preview.http-security.spec.ts` |
| **T2 (t56u)** | 43 | `backend/src/modules/prospects/prospects-lifecycle.http-security.spec.ts` |
| **T2 (t56u)** | 44 | `backend/src/modules/prospects/prospects-platform-permission.http-security.spec.ts` |
| **T2 (t56u)** | 45 | `backend/src/modules/prospects/prospects-research-snapshots.http-security.spec.ts` |
| **T2 (t56u)** | 46 | `backend/src/modules/prospects/prospects-subresources.http-security.spec.ts` |
| **T2 (t56u)** | 47 | `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` |
| **T2 (t56u)** | 48 | `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` |
| **T2 (Owner-acked t56s2268)** | 49 | `backend/package.json` — `NODE_OPTIONS='--max-old-space-size=8192'` on `test:di:s4p9b:backlog-quarantine:postgres` only (S4A `s4p9b` CI heap; Path A; #2957 @ `4e96b93dd` base) |
| **T2 (Owner-acked t56s2285)** | 50 | `backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256` — single-line `backend/package.json` hash pin after t56s2268 |

**T0** = 22 · **T1** = 9 · **T2** = 19 · **Total** = 50

**T0 (this unit):** Prisma models + admin APIs + platform permission wiring + lead-score engagement from `ProspectActivity` + functional Jest/PG specs (rows 1–22).

**T1:** Part A U007-MERGED / U008 IN_PROGRESS fold — MOI layer-a events, MCE reconcile admission, module authority ledgers (rows 23–30).

**t56u companions (T2 only):** `ProspectCrmActivitiesTasksService` DI stub + shared ProspectsController HTTP-security harness ripple (rows 32–48).

**Owner-acked CI infra (T2, not t56u):** row 49 — **t56s2268** (2025-12-31 14:50 CET); row 50 — **t56s2285** (2026-12-31 18:20 CET) guard manifest hash; PR #2957 only.

## Scope delivered

| Item | Detail |
|------|--------|
| Persistence | `ProspectActivity` + `ProspectTask` tables (platform-global prospect FK) |
| API | `GET/POST …/activities` · `GET/POST …/tasks` · `PATCH …/tasks/:taskId` |
| Permissions | `MASTER_PROSPECTS_ACTIVITY_WRITE`, `MASTER_PROSPECTS_TASK_WRITE`, `MASTER_PROSPECTS_TASK_ASSIGN` |
| Queries | Cursor lists; `?overdue=true` for OPEN tasks with `dueAt < now()` |
| Lead score | `activityCountLast90Days` / `lastActivityAt` from DB; `crm_activity` recalc on create |
| Distinction | Catalog audit timeline remains `GET …/:id/activity` (P3-007) |

## Folded reconciliation (#2956 post-merge)

| Item | Detail |
|------|--------|
| Local ledger | `PRS-P6-U007` → **PRS-P6-U007-MERGED**; **PRS-P6-U008** **IN_PROGRESS** |
| MOI layer-a | [`a7b8c9d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a7b8c9d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d.json) · [`b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e.json) |
| MCE reconcile admission | [`c9d0e1f2-a3b4-4c5d-0e6f-7a8b9c0d1e2f.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/c9d0e1f2-a3b4-4c5d-0e6f-7a8b9c0d1e2f.json) (`ledger_base_sha` = `415d2ae2a1a1a57e2a5e7a7e63bd6bba101c737f`) |

## Hard bans attestation

| Ban | Status |
|-----|--------|
| Live LLM / outbound | **None** |
| Secrets / deploy / infra spend | **None** |
| Geocode / Mapbox enablement | **Untouched** |
| `hardcoded-copy-inventory.json` | **Untouched** (byte-identical to `main@415d2ae2`) |

## Validation (local)

```bash
cd backend && npx prisma generate
npm test -- --testPathPatterns=prospect-crm-activities-tasks|prospects-activities-tasks|prospect-lead-score.service
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
```

## Remediation (Grok rr1)

| id | Action |
|----|--------|
| `IR-P6008-AUTHZ-001` | `assertTaskAssignPermission` honors `MASTER_ADMIN` + empty JWT grants (aligned with `MasterProspectsPermissionGuard`); controller passes `platformRole`; T0 unit + PG specs cover MA assign |

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

**No new user-visible product strings** (backend CRM persistence + governance only).
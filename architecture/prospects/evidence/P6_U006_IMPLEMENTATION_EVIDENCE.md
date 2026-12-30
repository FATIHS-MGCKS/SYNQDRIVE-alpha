# PRS-U-P6-006 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-006 |
| Branch | `cursor/prs-u-p6-006-lead-score-calc-9071` |
| Base (dispatch) | `main` @ `868812eacefe7ba3e65a3266df8ce27a30b7f7b7` (#2954 merge) |
| Owner OD | PRS-OD-015 |
| PR | [#2955](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2955) |
| Status | **MERGED** ([#2955](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2955) merge `acc12bf586122b991f0f5acdb1e334465cc0b410`; certified substance HEAD `a9a8b72d7c1486817ef37eb0d3dd4869ef9ec831`) |
| Scope tier | **53 paths** vs `main@868812ea` — **T0** (17) + **T1** (9) + **T2** (27); path-complete inventory below |

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20261230120000_prs_p6_u006_lead_score/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `architecture/prospects/fixtures/lead-score-v1-example-inputs.json` |
| **T0** | 4 | `architecture/prospects/fixtures/lead-score-v1-examples.json` |
| **T0** | 5 | `backend/src/modules/prospects/dto/prospect-response.dto.ts` |
| **T0** | 6 | `backend/src/modules/prospects/lead-score/lead-score-v1.calculator.spec.ts` |
| **T0** | 7 | `backend/src/modules/prospects/lead-score/lead-score-v1.calculator.ts` |
| **T0** | 8 | `backend/src/modules/prospects/lead-score/lead-score-v1.constants.ts` |
| **T0** | 9 | `backend/src/modules/prospects/lead-score/lead-score-v1.input-mapper.ts` |
| **T0** | 10 | `backend/src/modules/prospects/lead-score/lead-score-v1.types.ts` |
| **T0** | 11 | `backend/src/modules/prospects/lead-score/prospect-lead-score.service.spec.ts` |
| **T0** | 12 | `backend/src/modules/prospects/lead-score/prospect-lead-score.service.testing.stub.ts` |
| **T0** | 13 | `backend/src/modules/prospects/lead-score/prospect-lead-score.service.ts` |
| **T0** | 14 | `backend/src/modules/prospects/prospects-research-csv-import-confirm.service.ts` |
| **T0** | 15 | `backend/src/modules/prospects/prospects.controller.ts` |
| **T0** | 16 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 17 | `backend/src/modules/prospects/prospects.service.ts` |
| **T1** | 18 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a5b6c7d8-e9f0-4a1b-8c3d-5e6f7a8b9c0d.json` |
| **T1** | 19 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/b6c7d8e9-f0a1-4b2c-8d4e-6f7a8b9c0d1e.json` |
| **T1** | 20 | `architecture/platform-reorientation/PROGRESS_LEDGER.md` |
| **T1** | 21 | `architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/c7d8e9f0-a1b2-4c3d-4e5f-6a7b8c9d0e1f.json` |
| **T1** | 22 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 23 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 24 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 25 | `architecture/prospects/evidence/P6_U005_IMPLEMENTATION_EVIDENCE.md` |
| **T1** | 26 | `architecture/prospects/evidence/P6_U006_IMPLEMENTATION_EVIDENCE.md` |
| **T2 (t56u)** | 27 | `backend/src/modules/prospects/prospects-activity-log.http-security.spec.ts` |
| **T2 (t56u)** | 28 | `backend/src/modules/prospects/prospects-admin-crud.postgres.integration.spec.ts` |
| **T2 (t56u)** | 29 | `backend/src/modules/prospects/prospects-admin-crud.service.spec.ts` |
| **T2 (t56u)** | 30 | `backend/src/modules/prospects/prospects-ai-research-apply.http-security.spec.ts` |
| **T2 (t56u)** | 31 | `backend/src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts` |
| **T2 (t56u)** | 32 | `backend/src/modules/prospects/prospects-convert-deferred.spec.ts` |
| **T2 (t56u)** | 33 | `backend/src/modules/prospects/prospects-csv-template.http-security.spec.ts` |
| **T2 (t56u)** | 34 | `backend/src/modules/prospects/prospects-delete-admin.http-security.spec.ts` |
| **T2 (t56u)** | 35 | `backend/src/modules/prospects/prospects-delete-admin.postgres.integration.spec.ts` |
| **T2 (t56u)** | 36 | `backend/src/modules/prospects/prospects-export-research.http-security.spec.ts` |
| **T2 (t56u)** | 37 | `backend/src/modules/prospects/prospects-import-batch.postgres.integration.spec.ts` |
| **T2 (t56u)** | 38 | `backend/src/modules/prospects/prospects-import-batches.http-security.spec.ts` |
| **T2 (t56u)** | 39 | `backend/src/modules/prospects/prospects-import-confirm.http-security.spec.ts` |
| **T2 (t56u)** | 40 | `backend/src/modules/prospects/prospects-import-preview.http-security.spec.ts` |
| **T2 (t56u)** | 41 | `backend/src/modules/prospects/prospects-legacy-backfill.spec.ts` |
| **T2 (t56u)** | 42 | `backend/src/modules/prospects/prospects-platform-permission.http-security.spec.ts` |
| **T2 (t56u)** | 43 | `backend/src/modules/prospects/prospects-research-csv-import-confirm.service.spec.ts` |
| **T2 (t56u)** | 44 | `backend/src/modules/prospects/prospects-research-csv-roundtrip.postgres.integration.spec.ts` |
| **T2 (t56u)** | 45 | `backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts` |
| **T2 (t56u)** | 46 | `backend/src/modules/prospects/prospects-research-snapshots.http-security.spec.ts` |
| **T2 (t56u)** | 47 | `backend/src/modules/prospects/prospects-research-snapshots.postgres.integration.spec.ts` |
| **T2 (t56u)** | 48 | `backend/src/modules/prospects/prospects-research-snapshots.service.spec.ts` |
| **T2 (t56u)** | 49 | `backend/src/modules/prospects/prospects-subresources.http-security.spec.ts` |
| **T2 (t56u)** | 50 | `backend/src/modules/prospects/prospects-subresources.postgres.integration.spec.ts` |
| **T2 (t56u)** | 51 | `backend/src/modules/prospects/prospects-subresources.service.spec.ts` |
| **T2 (t56u)** | 52 | `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` |
| **T2 (t56u)** | 53 | `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` |

**T0** = 17 · **T1** = 9 · **T2** = 27 · **Total** = 53

**t56u companions:** T2 rows 27–53 — Nest `ProspectLeadScoreService` DI / HTTP-security test stubs only (no product runtime behavior).

### rr1 remediation (Grok 4.7 `f8222dbe`)

| Finding | Remediation |
|---------|-------------|
| `IR-P6006-SCOPE-001` | Path-complete T0/T1/T2 table in this evidence file + PR body (no globs); HEAD pin updated on push |
| `IR-P6006-ADMIT-001` | `admitResearchSnapshotAdmin` calls `scheduleRecalculateForProspectIds` (same best-effort swallow as import confirm) after committed admit |

## Scope delivered

| Item | Detail |
|------|--------|
| Calculator | `lead-score-v1.calculator.ts` — deterministic `lead_score_v1.1.0`, no LLM |
| Persistence | Prisma `ProspectLeadScore` versioned rows + explainability JSON |
| API | `POST /admin/prospects/:id/lead-score/recalculate`; latest score on `GET …/:id` detail |
| Hooks | Import confirm + snapshot admission → `scheduleRecalculateForProspectIds` (best-effort; errors swallowed) |
| Fixtures | `lead-score-v1-example-inputs.json` paired with `lead-score-v1-examples.json` |
| Tests | Jest calculator fixture parity + `ProspectLeadScoreService` unit spec |

## Folded reconciliation (#2954 post-merge)

| Item | Detail |
|------|--------|
| Local ledger | `PRS-P6-U005` → **PRS-P6-U005-MERGED**; **PRS-P6-U006** **IN_PROGRESS** |
| MOI layer-a | [`a5b6c7d8-e9f0-4a1b-8c3d-5e6f7a8b9c0d.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a5b6c7d8-e9f0-4a1b-8c3d-5e6f7a8b9c0d.json) · [`b6c7d8e9-f0a1-4b2c-8d4e-6f7a8b9c0d1e.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/b6c7d8e9-f0a1-4b2c-8d4e-6f7a8b9c0d1e.json) |
| MCE reconcile admission | [`c7d8e9f0-a1b2-4c3d-4e5f-6a7b8c9d0e1f.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/c7d8e9f0-a1b2-4c3d-4e5f-6a7b8c9d0e1f.json) (`ledger_base_sha` = `868812eacefe7ba3e65a3266df8ce27a30b7f7b7`, `target_pull_request` = #2955) |

## Hard bans attestation

| Ban | Status |
|-----|--------|
| Live LLM / Mistral | **None** |
| Secrets / deploy / infra spend | **None** |
| Geocode / Mapbox product enablement | **Untouched** |
| `hardcoded-copy-inventory.json` | **Untouched** (byte-identical to `main@868812ea`) |

## Validation (local)

```bash
cd backend && npx prisma generate
npm test -- --testPathPatterns=lead-score-v1.calculator|prospect-lead-score
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

**No new user-visible product strings** (backend scoring + governance only).
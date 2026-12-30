# PRS-U-P6-004 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-004 |
| Branch | `cursor/prs-u-p6-004-human-review-apply-1517` |
| Base (dispatch) | `main` @ `7f47eef96d5770227e85042736c8d936948d5458` (#2952 merge) |
| Owner OD | PRS-OD-004, PRS-OD-010 |
| PR | [#2953](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2953) |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | **57 paths** vs `origin/main` @ PR HEAD — **T0** (48) + **T1** (9) + **T2** (0); path-complete inventory below |

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20261229220000_prs_p6_u004_ai_research_apply_idempotency/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `backend/src/config/prs-ai-research.config.ts` |
| **T0** | 4 | `backend/src/modules/prospects/ai-research/prospect-ai-research.constants.ts` |
| **T0** | 5 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply.types.ts` |
| **T0** | 6 | `backend/src/modules/prospects/ai-research/prospect-ai-research-proposal.util.ts` |
| **T0** | 7 | `backend/src/modules/prospects/ai-research/prospect-ai-research-proposal.util.spec.ts` |
| **T0** | 8 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply-field-policy.ts` |
| **T0** | 9 | `backend/src/modules/prospects/ai-research/prospect-ai-research-prospect-field-values.util.ts` |
| **T0** | 10 | `backend/src/modules/prospects/ai-research/prospect-ai-research-review.service.ts` |
| **T0** | 11 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply-preview.service.ts` |
| **T0** | 12 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply-preview.service.spec.ts` |
| **T0** | 13 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply-confirm.service.ts` |
| **T0** | 14 | `backend/src/modules/prospects/ai-research/prospect-ai-research-apply-confirm.service.spec.ts` |
| **T0** | 15 | `backend/src/modules/prospects/dto/confirm-prospect-ai-research-apply.dto.ts` |
| **T0** | 16 | `backend/src/modules/prospects/dto/preview-prospect-ai-research-apply.dto.ts` |
| **T0** | 17 | `backend/src/modules/prospects/dto/index.ts` |
| **T0** | 18 | `backend/src/modules/prospects/prospects.controller.ts` |
| **T0** | 19 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 20 | `backend/src/modules/prospects/prospects-ai-research-apply.http-security.spec.ts` |
| **T0** | 21 | `backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts` |
| **T0** | 22 | `backend/src/modules/prospects/prospects-activity-log.http-security.spec.ts` |
| **T0** | 23 | `backend/src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts` |
| **T0** | 24 | `backend/src/modules/prospects/prospects-csv-template.http-security.spec.ts` |
| **T0** | 25 | `backend/src/modules/prospects/prospects-delete-admin.http-security.spec.ts` |
| **T0** | 26 | `backend/src/modules/prospects/prospects-export-research.http-security.spec.ts` |
| **T0** | 27 | `backend/src/modules/prospects/prospects-import-batches.http-security.spec.ts` |
| **T0** | 28 | `backend/src/modules/prospects/prospects-import-preview.http-security.spec.ts` |
| **T0** | 29 | `backend/src/modules/prospects/prospects-platform-permission.http-security.spec.ts` |
| **T0** | 30 | `backend/src/modules/prospects/prospects-research-snapshots.http-security.spec.ts` |
| **T0** | 31 | `backend/src/modules/prospects/prospects-subresources.http-security.spec.ts` |
| **T0** | 32 | `backend/src/workers/processors/prospect-ai-research.processor.spec.ts` |
| **T0** | 33 | `backend/src/workers/processors/prospect-ai-research.bullmq.redis.integration.spec.ts` |
| **T0** | 34 | `frontend/src/lib/prospects.types.ts` |
| **T0** | 35 | `frontend/src/lib/api.ts` |
| **T0** | 36 | `frontend/src/master/components/ProspectAiResearchReviewPanel.tsx` |
| **T0** | 37 | `frontend/src/master/components/ProspectDetailView.tsx` |
| **T0** | 38 | `frontend/src/master/components/ProspectsView.tsx` |
| **T0** | 39 | `frontend/src/master/components/ChangesView.tsx` |
| **T0** | 40 | `frontend/src/i18n/translations/master.prospects.cs.ts` |
| **T0** | 41 | `frontend/src/i18n/translations/master.prospects.de.ts` |
| **T0** | 42 | `frontend/src/i18n/translations/master.prospects.en.ts` |
| **T0** | 43 | `frontend/src/i18n/translations/master.prospects.es.ts` |
| **T0** | 44 | `frontend/src/i18n/translations/master.prospects.fr.ts` |
| **T0** | 45 | `frontend/src/i18n/translations/master.prospects.it.ts` |
| **T0** | 46 | `frontend/src/i18n/translations/master.prospects.nl.ts` |
| **T0** | 47 | `frontend/src/i18n/translations/master.prospects.pl.ts` |
| **T0** | 48 | `frontend/src/i18n/translations/master.prospects.tr.ts` |
| **T1** | 49 | `architecture/prospects/evidence/P6_U004_IMPLEMENTATION_EVIDENCE.md` |
| **T1** | 50 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a9b8c7d6-e5f4-4a23-b901-23456789abcd.json` |
| **T1** | 51 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/f2a3b4c5-d6e7-4f89-a012-3456789abcde.json` |
| **T1** | 52 | `architecture/platform-reorientation/PROGRESS_LEDGER.md` |
| **T1** | 53 | `architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/8d9e0f1a-2b3c-4d5e-6f70-8192a3b4c5d6.json` |
| **T1** | 54 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 55 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 56 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 57 | `architecture/prospects/evidence/P6_U003_IMPLEMENTATION_EVIDENCE.md` |
| **T2** | — | *(none)* |

**T0** = 48 · **T1** = 9 · **T2** = 0 · **Total** = 57

**Supervisor t56u (scope):** `frontend/src/i18n/hardcoded-copy-inventory.json` is **byte-identical** to `main@7f47eef96d5770227e85042736c8d936948d5458` — **excluded** from live diff / path inventory (not regenerated).

**IR-P6004-SCOPE-001 remediation:** Backend HTTP-security companions + testing stub + worker processor specs classified **T0**; inventory matches GitHub live diff file count (57).

## Folded reconciliation (#2952 post-merge)

| Item | Detail |
|------|--------|
| Local ledger | `PRS-P6-U003` → **PRS-P6-U003-MERGED**; **PRS-P6-U004** **IN_PROGRESS** |
| MOI layer-a | [`a9b8c7d6-e5f4-4a23-b901-23456789abcd.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/a9b8c7d6-e5f4-4a23-b901-23456789abcd.json) · [`f2a3b4c5-d6e7-4f89-a012-3456789abcde.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/f2a3b4c5-d6e7-4f89-a012-3456789abcde.json) |
| MCE reconcile admission | [`8d9e0f1a-2b3c-4d5e-6f70-8192a3b4c5d6.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/8d9e0f1a-2b3c-4d5e-6f70-8192a3b4c5d6.json) (`ledger_base_sha` = `7f47eef96d5770227e85042736c8d936948d5458`) |

## Apply behavior

| Concern | Choice |
|---------|--------|
| Apply gate | `PRS_AI_RESEARCH_APPLY_ENABLED` explicit `true` only — default **false** |
| Admission | Preview → confirm with `Idempotency-Key`; CRM-protected fields blocked in preview |
| Reject | `CANCELLED` / `PROPOSAL_DISMISSED` — no prospect mutation |
| Tests | Jest mocks Prisma; no live LLM / network |

## Validation

```bash
cd backend && npx prisma generate && npm test -- --testPathPatterns=prospect-ai-research-apply|prospect-ai-research-proposal
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
cd frontend && npm run i18n:check
```
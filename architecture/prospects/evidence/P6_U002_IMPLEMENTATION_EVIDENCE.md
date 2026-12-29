# PRS-U-P6-002 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-002 |
| Branch | `cursor/prs-u-p6-002-ai-research-processor-9af7` |
| Base (dispatch) | `main` @ `566ca69261580c6055c6a9eccf3d5c227b85ebf6` (#2950 merge) |
| Owner OD | PRS-OD-012, PRS-OD-020 |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | **26 paths** vs `main@566ca692` @ HEAD — **T0** (18) + **T1** (8) + **T2** (0); path-complete inventory below |

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20261229180000_prs_p6_u002_ai_research_job/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `backend/src/config/prs-ai-research.config.ts` |
| **T0** | 4 | `backend/src/modules/prospects/ai-research/prospect-ai-research.constants.ts` |
| **T0** | 5 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.types.ts` |
| **T0** | 6 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job-id.util.ts` |
| **T0** | 7 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job-id.util.spec.ts` |
| **T0** | 8 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.service.ts` |
| **T0** | 9 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.service.spec.ts` |
| **T0** | 10 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.producer.service.ts` |
| **T0** | 11 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.producer.service.spec.ts` |
| **T0** | 12 | `backend/src/modules/prospects/ai-research/prospect-ai-research-job.producer.testing.stub.ts` |
| **T0** | 13 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 14 | `backend/src/workers/queues/queue-names.ts` |
| **T0** | 15 | `backend/src/workers/workers.module.ts` |
| **T0** | 16 | `backend/src/workers/processors/prospect-ai-research.processor.ts` |
| **T0** | 17 | `backend/src/workers/processors/prospect-ai-research.processor.spec.ts` |
| **T0** | 18 | `backend/src/workers/processors/prospect-ai-research.bullmq.redis.integration.spec.ts` |
| **T1** | 19 | `architecture/merge-orchestration-infrastructure/ledger/events/PRS/2026-12/ce307ab7-aa0e-446d-92c2-96d80166891b.json` |
| **T1** | 20 | `architecture/platform-reorientation/PROGRESS_LEDGER.md` |
| **T1** | 21 | `architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/fcdc6349-8e36-46cc-8eeb-7ff0a145a3f5.json` |
| **T1** | 22 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 23 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 24 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 25 | `architecture/prospects/evidence/P6_U001_IMPLEMENTATION_EVIDENCE.md` |
| **T1** | 26 | `architecture/prospects/evidence/P6_U002_IMPLEMENTATION_EVIDENCE.md` |
| **T2** | — | *(none)* |

## Folded reconciliation (#2950 post-merge)

| Item | Detail |
|------|--------|
| Local ledger | `PRS-P6-U001` → **PRS-P6-U001-MERGED**; **PRS-P6-U002** **IN_PROGRESS** |
| Owner T2 `#2950` correction | `backend/.env.example` path approval cited as **t57u only** — [`PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/owner_decisions/PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md) (supersedes false t418u/t39u ack wording in pre-merge evidence rows; frozen artifacts not rewritten in place) |
| MOI layer-a | [`ce307ab7-aa0e-446d-92c2-96d80166891b.json`](../../merge-orchestration-infrastructure/ledger/events/PRS/2026-12/ce307ab7-aa0e-446d-92c2-96d80166891b.json) |
| MCE reconcile admission | [`fcdc6349-8e36-46cc-8eeb-7ff0a145a3f5.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/fcdc6349-8e36-46cc-8eeb-7ff0a145a3f5.json) (`ledger_base_sha` = `566ca69261580c6055c6a9eccf3d5c227b85ebf6`, `target_pull_request` = [#2951](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2951)) |

## Processor behavior (skeleton)

| Concern | Choice |
|---------|--------|
| Worker gate | `PRS_AI_RESEARCH_WORKER_ENABLED` explicit `true` only — default **false** (no queue processing) |
| Dedupe | BullMQ `jobId = sha256(prospectId:flow:inputRevision)` via `buildProspectAiResearchBullJobId` |
| Durable lifecycle | `ProspectAiResearchJob` row: `QUEUED` → `RUNNING` → terminal **`FAILED`** |
| Terminal outcome | `failureCode=PROVIDER_NOT_WIRED`, `failureDetail=DEFERRED_TO_U_P6_003` — **no** `LlmGatewayService` / Mistral HTTP |
| Budget stub | When `PRS_AI_BUDGET_LEDGER_ENABLED` operational: reserve **1 micro-EUR** stub then **release** on terminal (no provider reconcile) |
| Prospect guards | Missing/archived prospect → `FAILED` with `PROSPECT_NOT_FOUND` / `PROSPECT_ARCHIVED` |

## Validation (local)

```bash
cd backend && npx prisma generate
npm test -- --testPathPatterns=prospect-ai-research
# Optional BullMQ + Redis (no secrets):
# RUN_BULLMQ_PRS_AI_RESEARCH_INTEGRATION=1 npm test -- --testPathPatterns=prospect-ai-research.bullmq
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
```

## Hard bans attestation

| Ban | Status |
|-----|--------|
| Live LLM / Mistral HTTP | **Not invoked** |
| New infra / provider secrets | **None** |
| Production deploy / P9 | **Not in scope** |

## i18n

**No new user-visible product strings** (backend worker plumbing only).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## Remediation (Grok 4.7 rr1 FAIL @ `f84e0c514` — IR-P6002-SCOPE-001)

| Finding | Fix |
|---------|-----|
| PR body glob/prose T0/T1 vs live **26** paths | Path-complete T0 (18) + T1 (8) + T2 (0) tables in PR #2951 body; evidence scope section aligned (precedent #2950 P6-001 rr1→rr2) |

No substance change to processor implementation.
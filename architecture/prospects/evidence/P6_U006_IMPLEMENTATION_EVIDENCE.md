# PRS-U-P6-006 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-006 |
| Branch | `cursor/prs-u-p6-006-lead-score-calc-9071` |
| Base (dispatch) | `main` @ `868812eacefe7ba3e65a3266df8ce27a30b7f7b7` (#2954 merge) |
| Owner OD | PRS-OD-015 |
| PR | [#2955](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2955) |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | Path-complete inventory recorded after first push (CG-V1.5) |

## Scope delivered

| Item | Detail |
|------|--------|
| Calculator | `lead-score-v1.calculator.ts` — deterministic `lead_score_v1.1.0`, no LLM |
| Persistence | Prisma `ProspectLeadScore` versioned rows + explainability JSON |
| API | `POST /admin/prospects/:id/lead-score/recalculate`; latest score on `GET …/:id` detail |
| Hooks | Import confirm + manual snapshot admission → best-effort recalculate |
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
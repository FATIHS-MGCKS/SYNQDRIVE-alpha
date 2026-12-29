# PRS-U-P6-001 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P6-001 |
| Branch | `cursor/prs-u-p6-001-budget-ledger-1e7a` |
| Base (dispatch) | `main` @ `b02a3981b8b39c2c3e7f1ad0d456cecb93955abb` (#2949 merge) |
| Owner OD | PRS-OD-004, PRS-OD-018 |
| Owner OP | PRS-OP-004 (EUR 30/mo dedicated PRS budget — ledger/accounting only) |
| Status | **MERGED** ([#2950](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2950) merge `566ca69261580c6055c6a9eccf3d5c227b85ebf6`; certified HEAD `0c87604d085e0b3720df97607b608560201d4b3e`) |
| Scope tier | **21 paths** vs `main@b02a3981` — **T0** (11): ledger service/config/Prisma/tests/module; **T1** (9): prospects + platform ledger/MOI/MCE + evidence; **T2** (1): `backend/.env.example` (non-secret `PRS_AI_*` documentation; Owner **t57u** ack only — see [`PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/owner_decisions/PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md)) |

## OP-004 mapping

| Requirement | Implementation |
|-------------|----------------|
| `PRS_AI_MONTHLY_BUDGET_EUR` = 30.00 | `prs-ai-budget.config.ts` → `monthlyBudgetEurMicros` (default 30_000_000 micro-EUR) |
| 80% warning / 100% admission | `warningThresholdEurMicros`, `admissionLimitEurMicros`; exposed on `getPeriodStatus()` |
| Namespace `prs_acquisition` | Config `namespace` constant; period rows scoped by namespace + UTC calendar month |
| Reserve → reconcile / release | `reserveEstimatedCost`, `reconcileActual`, `releaseReservation` (idempotent reservation token) |
| Multi-replica safety | Redis NX lock per month + Prisma optimistic `version` on period row |
| Fail-closed default | `PRS_AI_BUDGET_LEDGER_ENABLED` default **false** → `AI_BUDGET_DISABLED` |
| Exhaustion | `PRS_BUDGET_EXHAUSTED` when estimate exceeds headroom |
| No live Mistral / spend | **No** `LlmGatewayService` callers; no BullMQ processor in this unit |

## Schema summary

| Table | Purpose |
|-------|---------|
| `prs_ai_budget_periods` | Monthly consumed + reserved EUR micros per namespace |
| `prs_ai_budget_reservations` | Idempotent token, estimated/consumed micros, `ACTIVE` / `RECONCILED` / `RELEASED` |

## Folded reconciliation (#2949 post-merge)

Local prospects ledger: `PRS-P5-U009` frozen → `PRS-P5-U009-MERGED`; **PRS-P5 complete (9/9)**; `PRS-P6-U001` **IN_PROGRESS**. MOI layer-a fragments + MCE reconcile admission: [`4aa1fdbc-c566-4363-b8da-0ccb2fdb50bd.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/4aa1fdbc-c566-4363-b8da-0ccb2fdb50bd.json) (`ledger_base_sha` = `b02a3981b8b39c2c3e7f1ad0d456cecb93955abb`, `target_pull_request` = [#2950](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2950)).

## Validation (local)

```bash
cd backend && npx prisma generate
npm test -- --testPathPatterns=prs-ai-budget
# Optional disposable PG:
# PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 npm test -- --testPathPatterns=prs-ai-budget.postgres
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
```

## Hard bans attestation

| Ban | Status |
|-----|--------|
| Live LLM HTTP | **Not invoked** |
| BullMQ `prospects.ai.research` | **Not added** |
| New infra / secrets | **None** |
| Production deploy / P9 | **Not in scope** |

## i18n

**No new user-visible product strings** (backend service + config only).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## Remediation (Grok 4.7 rr1 FAIL @ `2e6c217da` — IR-P6001-T2-001)

| Finding | Fix |
|---------|-----|
| PR body T2 “None declared” vs live `backend/.env.example` (21 ≠ 20 paths) | PR #2950 body: path-complete T0/T1/T2 table (11+9+1); T2 + Owner t418u/t39u ack for bounded ops-doc env keys only |

No substance change to ledger implementation.

## Post-merge attestation (folded in PRS-U-P6-002)

| Field | Value |
|-------|-------|
| Merge on `main` | `566ca69261580c6055c6a9eccf3d5c227b85ebf6` |
| Certified PR HEAD | `0c87604d085e0b3720df97607b608560201d4b3e` |
| Owner T2 `#2950` `backend/.env.example` | **t57u** only — [`PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/owner_decisions/PRS_U_P6_001_2950_OWNER_APPROVAL_ENV_EXAMPLE_t57u.md); **do not** cite t418u or t39u as path approval for that T2 row |
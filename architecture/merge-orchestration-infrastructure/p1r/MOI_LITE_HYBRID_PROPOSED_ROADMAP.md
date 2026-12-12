# MOI Lite Hybrid — proposed implementation roadmap (not authorized)

**STATUS:** **OWNER_APPROVED** (MOI Lite Hybrid A+C). **Full-MOI P2 planning suspended.** Implementation **not** admitted.

## Phase structure

| Phase | Scope | Depends on | Owner checkpoint |
|-------|-------|------------|------------------|
| **LITE-01** | Event ledger fragments + render CI + validators; CI supersede improvements; `allow_update_branch` (admin) | — | Ledger validator green on `main` |
| **LITE-02** | Intent schema; `workflow_dispatch` admission; merge workflow with `concurrency queue: max`; dual attestation using existing CI | LITE-01 | Shadow mode (no exclusive ruleset) |
| **LITE-03** | MOI App install; ruleset profile Normal; kill switch; Legacy profile; minimal `schedule` reconciliation | LITE-02 | Negative merge tests |
| **LITE-04** | Shadow → exclusive Normal; **≥10 WS** certification load; overflow/fairness tests; cost guard; **Governance V1.2 integration**; migration closeout | LITE-03 | Owner activates Normal Mode (V1.2 binding integration required before exclusive enforcement) |

## Shadow mode (mandatory)

Between LITE-02 and LITE-04:

- Merge workflow runs **without** enforcing App-only ruleset.
- Compare dry-run certification vs live Coordinator merges.
- No blocking of Legacy autonomous merges.

## Deliverables per phase (minimal)

| Phase | Workflows (new/changed) | Scripts | Docs |
|-------|---------------------------|---------|------|
| LITE-01 | `moi-ledger-render.yml`, validator hook | `moi:ledger:render`, validate | Authority fragments dir |
| LITE-02 | `moi-merge-integration.yml`, admission | intent writer, idempotency | Runbook |
| LITE-03 | schedule reconcile | issue template | Owner setup subset |
| LITE-04 | — | load test harness | Certification evidence |

## Explicitly deferred (full P1)

- `controller.json` lease/fencing reaper
- Multi-state controller SM as separate runtime
- Native GitHub Merge Queue adoption

**Governance V1.2:** deferred during LITE-01–03; **required** before Normal Mode activation in LITE-04 (not activated in P1R documentation).

## P2 admission replacement

Canonical plan: [`../MOI_LITE_MASTER_IMPLEMENTATION_PLAN.md`](../MOI_LITE_MASTER_IMPLEMENTATION_PLAN.md). Next Owner gate: **`SYNQDRIVE_MOI_LITE_MASTER_PLAN_OWNER_ADMISSION`** (pin plan SHA) — must cite this P1R package and resolved amendments.
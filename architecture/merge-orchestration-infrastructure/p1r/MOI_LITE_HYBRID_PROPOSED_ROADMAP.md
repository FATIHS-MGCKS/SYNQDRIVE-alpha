# MOI Lite Hybrid — proposed implementation roadmap (not authorized)

**Precondition:** Owner accepts Lite Hybrid over full P1 MOI master plan. **Full MOI-P2 planning suspended.**

## Phase structure

| Phase | Scope | Depends on | Owner checkpoint |
|-------|-------|------------|------------------|
| **LITE-01** | Event ledger fragments + render CI + validators; CI supersede improvements; `allow_update_branch` (admin) | — | Ledger validator green on `main` |
| **LITE-02** | Intent schema; `workflow_dispatch` admission; merge workflow with `concurrency queue: max`; dual attestation using existing CI | LITE-01 | Shadow mode (no exclusive ruleset) |
| **LITE-03** | MOI App install; ruleset profile Normal; kill switch; Legacy profile; minimal `schedule` reconciliation | LITE-02 | Negative merge tests |
| **LITE-04** | Shadow → exclusive Normal; 10-WS load test; cost guard; migration closeout; suspend full P1 implementation paths | LITE-03 | Owner activates Normal Mode |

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
- Gov V1.2 activation
- Native GitHub Merge Queue adoption

## P2 admission replacement

Next authorized planning operation (Owner-gated): **MOI Lite Master Implementation Plan admission** — must cite this P1R package and resolved amendments.
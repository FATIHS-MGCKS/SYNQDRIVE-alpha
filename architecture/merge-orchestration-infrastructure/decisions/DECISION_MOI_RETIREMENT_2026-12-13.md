# DECISION — MOI custom merge runtime retirement

| Field | Value |
|-------|-------|
| **Status** | **OWNER_APPROVED** · **ACTIVE** on `main` after merge of retirement PR |
| **Operation** | `SYNQDRIVE_MOI_RETIREMENT_AND_COORDINATOR_GOVERNANCE_OPTIMIZATION` |
| **Predecessor** | Terminal audit **VERDICT_B** · #2683 @ `2e95c9e7b` |
| **Terminal state** | **MOI Normal Mode `RETIRED_NOT_ACTIVATED`** — never entered production enforcement |

## Supersedes (runtime only)

The following **cease to be operational** on `main` after this decision merges. **Historical evidence and admitted plan documents are preserved unchanged** (no edits to `MOI_LITE_MASTER_IMPLEMENTATION_PLAN.md` body @ pin `cfc7875d6`).

| Capability | Prior package | Retirement action |
|------------|---------------|-----------------|
| Privileged / App merge execution | LITE-04 | Scripts fail-closed; workflows blocked |
| GitHub App runtime / JWT smoke | LITE-03 | Workflows removed; Owner credential retirement |
| Merge admission / integration queue | LITE-02–04 | `workflow_dispatch` jobs exit 1; no `contents: write` |
| Shadow integration tabletop | LITE-02 | Disabled |
| Durable intent `main` pushes | GAP-B | Disabled |
| Integration candidate certification infra | GAP-A | Disabled |
| Live queue certification | GAP-C | Disabled |
| Watchdog reconcile writes | LITE-03 | Disabled |
| Normal Mode / exclusive ruleset activation | LITE-04 | **DENIED** — no export apply |
| MOI kill-switch runtime drills in CI | LITE-03 | Removed from mandatory CI |

## Retained (authoritative)

| Pillar | Scope |
|--------|--------|
| **(A) Coordinator Governance** | [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) **V1.1 ACTIVE** |
| **(B) CI resource efficiency** | Concurrency / supersede policy validators (no MOI merge controller) |
| **(C) Decentralized ledger fragments** | `ledger/events/**` + deterministic `PROGRESS_LEDGER` generated tail |

## Binding constraints

- **`CUSTOM_MERGE_CONTROLLER=DENIED`** — Cursor Projects + GitHub native merge remain the only merge paths.
- **`UNCERTIFIED_MAIN_WRITES=DENIED`** — no MOI workflow may push to `main`.
- **Agents:** no GitHub admin, ruleset, App install, or secret provisioning.

## Owner-only follow-up

See [`p1/MOI_OWNER_CREDENTIAL_RETIREMENT_INSTRUCTIONS.md`](../p1/MOI_OWNER_CREDENTIAL_RETIREMENT_INSTRUCTIONS.md).

## Coordinator V1.2

MOI admission hooks in [`p1/GOVERNANCE_V1_2_PROPOSAL.md`](../p1/GOVERNANCE_V1_2_PROPOSAL.md) are **superseded** for activation purposes by [`COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md`](../../platform-reorientation/COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md) (**PROPOSED**, Owner activation only).
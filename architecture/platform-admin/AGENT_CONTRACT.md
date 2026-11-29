# Platform Admin — agent contract

## Mandatory read-first sequence

1. Root [`AGENTS.md`](../../AGENTS.md)
2. [`architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../SYNQDRIVE_RENTAL_ARCHITECTURE.md) — Platform Admin row
3. This authority [README.md](README.md) + [CURRENT_STATE.md](CURRENT_STATE.md)
4. [operations/STATUS_CONTRACT.md](operations/STATUS_CONTRACT.md)
5. [Scaling Process](../scaling-process/CURRENT_STATE.md) when touching replicas/workers/scheduler
6. [Master Admin UI/UX](../frontend-ui-ux/products/master-admin/README.md) when touching dashboard/sidebar presentation

## Substantive change definition

Substantive for Platform Admin includes: operational status semantics, DTO contracts, queue observation behaviour, cross-module status evaluation, new `/admin` routes affecting platform health, or moving evaluation between dashboard and ops.

## Same-workstream duties

Update this authority (relevant artifacts only), append [`PROGRESS_LEDGER.md`](../platform-reorientation/PROGRESS_LEDGER.md) when platform-scoped, run validators below.

## Registry synchronization

- Re-read Platform Admin overview + detail section after each substantive PR
- Report `REGISTRY_REVIEWED: UPDATED|UNCHANGED` with before/after coverage status
- Run `bash architecture/scripts/validate-module-registry.sh`

## Ownership boundaries

- **Owns (target):** operational status evaluation contract, Platform Ops presentation APIs, dashboard **composition** DTO
- **Does not own:** IAM security governance logic, battery admin, R9 evaluator internals, billing workflows, vehicle fleet CRUD
- **Must not** introduce dashboard-specific imports into domain modules (vehicles should consume neutral contract port)

## Prohibited without owner decision

- Promoting registry to `AUTHORITY_ACTIVE` without §6 gate
- Adopting generic TTL thresholds without OD3/OD4 approval
- Merging PR #2547 status changes without R1 prerequisites documented in P2A evidence

## Validation commands

```bash
bash architecture/platform-admin/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
```

## Completion report

Include `ARCHITECTURE_GOVERNANCE` block per `.cursor/rules/Architectur-Updates.mdc`.
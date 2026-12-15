# SUB-P2 — STI dependency and handoff register

**Peer plan:** STI-P2 on [`PR #2730`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2730) branch `cursor/sti-p2-master-implementation-plan-76b8`.  
**Joint gate:** `JOINT_SUB_STI_PLAN_READINESS` must be **PASS** before Owner Plan Admission.

## Cross-workstream PR dependencies

| STI PR | SUB consumer | Handoff artifact |
|--------|--------------|------------------|
| STI-P2-PR-001 | SUB-P2-PR-001 | Shared contract review sign-off |
| STI-P2-PR-002 | SUB-P2-PR-002 | Lifecycle ingress OpenAPI / internal port |
| STI-P2-PR-003 | SUB-P2-PR-005 | Adapter wired; CAT-04 evidence |
| STI-P2-PR-010 | SUB-P2-PR-029 | Discount projection command contract + emission (milestone before execution) |
| STI-P2-PR-010 | SUB-P2-PR-030 | Commercial discount admin lifecycle (acceptance; not contract prerequisite) |
| STI-P2-PR-012 | SUB-P2-PR-043 | Portal / SetupIntent routes |
| STI-P2-PR-014 | SUB-P2-PR-044 | Invoice mirror ingest |
| STI-P2-PR-022 | SUB-P2-PR-033 | Catalog projection (OPD-04 prod arm gated) |

## SUB provides to STI

- Sealed lifecycle command schemas and ingress endpoint contract (post PR-002).
- `subscription-changed` outbox payload (post PR-004).
- `DiscountProjectionCommand` emission (post **PR-029** milestone `MILESTONE-SUB-DISCOUNT-COMMAND`).

## STI provides to SUB

- Webhook-normalized lifecycle commands (no subscription Prisma writes).
- Mirror tables for invoices/PM (read APIs in SUB UX PRs).
- Stripe sync listener consuming outbox only.

## Reconciliation checklist (pre–Plan Admission)

1. STI-P2 master plan merged to `main` or rebase-conflict-free pointer recorded.
2. No duplicate implementation rows vs `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`.
3. SF1 producer ordering matches both dependency graphs.
4. OPD-03/04/05 preserved in both plans without contradiction.

**Current status:** PENDING — #2730 open; SUB-P2 certified internally.
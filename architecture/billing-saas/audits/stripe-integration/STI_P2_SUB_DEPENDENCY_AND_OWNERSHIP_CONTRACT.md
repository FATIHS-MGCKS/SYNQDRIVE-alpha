# STI-P2 — SUB dependency and ownership contract

**Authority:** `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`, `CBE_P3_STI_MASTER_PLAN_HANDOFF.md`, `CBE_P3_SUB_MASTER_PLAN_HANDOFF.md`

## Exclusive ownership (summary)

| Component | Owner | STI role |
|-----------|-------|----------|
| Lifecycle commands SSOT + ingress | SUB | Adapter consumer |
| Shared schemas / generated types | SUB | Review + conform |
| Entitlement Bridge / product activation | SUB | Event evidence only |
| Commercial discount intent | SUB | Projection |
| Grace / free license | SUB / IAM | Provider evidence |
| WebhookLifecycleAdapter | STI | Implement |
| Outbound sync listener | STI | Implement |
| Stripe SDK policy, webhooks, mirrors | STI | Implement |
| Master Admin billing UI | SUB | N/A |

STI **may review** SUB-owned modules for integration; **must not** implement them.

## Peer dependencies

| STI artifact | SUB prerequisite | Acceptance |
|--------------|------------------|------------|
| PR-003 adapter | Lifecycle ingress endpoint + handler | Integration test |
| PR-010 discount | Discount command + revision semantics | CAT-03 peer |
| PR-016 dunning | Grace evidence ingress | Joint scenario payment_failed |
| SF1 certification | Outbox aggregateId migration | SF1-4 evidence |

## Joint findings (do not absorb SUB findings)

Shared CBE findings reference both workstreams in `CBE_P3_FINDINGS_ARCHITECTURE_TRACEABILITY.json`. STI plan maps **28 STI-F*** only.

## Coordination cadence

- Contract changes: PR review with both CODEOWNERS paths
- SUB-P2 master plan reconciliation before Owner Plan Admission
- Ledger: append STI/SUB milestone rows per Coordinator V1.2 (implementation phase)

## Escalation to Owner

- OPD-04 production catalog activation
- Stripe Test Mode write authorization
- Production deploy / live Stripe mutation
- Mapping gaps under OPD-03 unsupported combinations
# SUB-P2 — Shared foundation execution plan (`CBE-GATE-SF1`)

Normative gate criteria: `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`.

## Non-circular rule (binding)

| Role | PRs | Admission precondition |
|------|-----|----------------------|
| **SF1 producer (SUB)** | SUB-P2-PR-001 … PR-004 | Owner Plan Admission |
| **SF1 producer (STI)** | STI-P2-PR-001 … PR-003 | STI plan admission + SUB ingress milestone for PR-003 |
| **SF1 certification** | SUB-P2-PR-005 | PR-004 + STI-P2-PR-003 merged; CAT-01/02 green |
| **SF1 consumers** | SUB-P2-PR-010+ (financial/access) | **CBE-GATE-SF1** certified |

**PR-003 (STI adapter) and SUB-P2-PR-002 ingress must not list “SF1 certified” as their own merge prerequisite.** Certification is an **outcome** of producer PRs, not a circular input to them.

Production deploy is **not** required for repository-level SF1 when SF1-4 documented migration/flag path is satisfied.

## SF1 criteria mapping

| Criterion | SUB deliverable | STI deliverable | Evidence |
|-----------|-----------------|-----------------|----------|
| SF1-1 | Sealed `contracts/cbe/*`; type exports in PR-001 | Schema review | CAT-01/02 |
| SF1-2 | This plan + STI master plan ownership tables | STI pack | Handoff checklist |
| SF1-3 | Lifecycle ingress (PR-002) | WebhookLifecycleAdapter (STI-P2-PR-003) | Integration review — no direct subscription Prisma writes from STI |
| SF1-4 | Outbox UUID `aggregateId` (PR-004) | Sync listener origin gate | Migration/flag doc in SUB_P2_MIGRATION_AND_ROLLBACK_PLAN.md |

## Producer detail

### SUB-P2-PR-001 — Contracts

- Implement / seal: `cbe.lifecycle-command.v1`, `cbe.lifecycle-command-result.v1`, `cbe.outbox.subscription-changed.v1`, `cbe.discount-projection.v1`, mirror DTO references, catalog manifest boundary.
- Single export path: `architecture/billing-saas/contracts/cbe/` + generated types consumed by backend.
- **Excluded:** runtime Stripe calls; STI adapter code.

### SUB-P2-PR-002 — Lifecycle ingress

- Wire `SubscriptionLifecycleService` as sole subscription write authority (OD-CBE-P2-005).
- Schema validation, idempotency keys, correlation IDs, tenant/org checks, stale command rejection, structured rejection codes.
- Redirect STI webhook adapter to ingress (contract); block legacy `applyStripeSubscription` paths (with STI PR-003).

### SUB-P2-PR-004 — Outbox

- Atomic `subscription-changed` emission in lifecycle transaction; `aggregateId = billingSubscriptionId` UUID; monotonic sequence; webhook echo-loop prevention fields.

### SUB-P2-PR-005 — Joint certification

- Execute CAT-01/02; record SF1 attestation in progress ledger append-only row; unblock PR-010+.

## Dependency graph

Machine-readable: `SUB_P2_IMPLEMENTATION_DEPENDENCY_GRAPH.json`.
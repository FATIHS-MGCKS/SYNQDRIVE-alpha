# SUB-P2 — Test and acceptance matrix

## Tier model

| Tier | Environment | Purpose |
|------|-------------|---------|
| T0 | CI unit | Contracts, validators, pure domain |
| T1 | CI integration | Prisma test DB; lifecycle + outbox |
| T2 | Test Mode Stripe | STI-owned; SUB consumes mirrored state |
| T3 | Staging / preview | Joint SUB+STI E2E |
| T4 | Production read-only | Evidence gap closure (F-030) |
| T5 | Production write | Owner deploy + OPD-04 separate gates |

## SC-01–SC-20 (SUB-P1 matrix)

| ID | Primary PRs | Closure evidence |
|----|-------------|------------------|
| SC-01 | PR-010, PR-011 | Guard + bridge E2E |
| SC-02 | PR-010, PR-011 | Ops vs billing split test |
| SC-03 | PR-012 | Guard deny case |
| SC-04 | PR-030, STI-P2-PR-010 | Discount + projection |
| SC-05 | PR-030 | Expiry resolver |
| SC-06 | STI-P2 + PR-020 | Dunning UX |
| SC-07–08 | STI-P2-PR-012, PR-043 | Portal return handling |
| SC-09–11 | PR-002 | Lifecycle commands |
| SC-12 | PR-042 | Multi-surface refresh |
| SC-13 | PR-044, STI-P2-PR-014 | Invoice mirror read |
| SC-14 | PR-015 | IAM 403 |
| SC-15 | All controllers | Cross-org tests |
| SC-16 | PR-002 | Inbox idempotency |
| SC-17 | PR-043 | Degraded UI |
| SC-18 | STI-P2 | Webhook dedup |
| SC-19 | PR-033 | Pricebook consume |
| SC-20 | PR-033 | Snapshot preservation |

## Contract acceptance (CAT)

| ID | Owner | Description |
|----|-------|-------------|
| CAT-01 | SUB+STI | Lifecycle command schema round-trip |
| CAT-02 | SUB | Command result + rejection codes |
| CAT-03 | SUB | Bridge read model invariants |
| CAT-04 | STI | Webhook → ingress no Prisma sub write |
| CAT-05 | SUB+STI | Discount projection command flow |

## Unverified risks (UR)

UR-001–UR-008 from SUB-P1 carried to PR-052 (acceptance phase); F-030 requires T4/T5 evidence before PRODUCTION_VERIFIED.
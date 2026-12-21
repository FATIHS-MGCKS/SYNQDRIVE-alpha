# STI-P2-PR-018 — Reconciliation tier→flat, DLQ replay, admin push workflow

**Date:** 2026-12-21  
**Phase:** PH-6-RECON  
**Predicates:** CBE-GATE-SF1 certified @ `1d96213087b8563201bfdf8141c47f8f0cc2e227`

## Findings

| Finding | Implementation |
|---------|----------------|
| STI-F017 | `buildTierFlatReconciliationAcceptableStripePriceIds` + WRONG_PRICE_ID parity in `domain/billing-reconciliation.ts`; service loads legacy price-book flat mappings |
| STI-F018 | `POST admin/billing/domain-event-outbox/deliveries/:deliveryId/replay` (Master Billing + reason); `claimPrimaryDeadLetterDeliveryForReplay` then synchronous process (avoids worker double-claim) |
| STI-F020 | `POST admin/billing/organizations/:orgId/push-stripe` via subscription orchestrator push; pull `sync-stripe` documents `direction: pull` |
| STI-F027 (closure with PR-020 scaffold) | Batch/subscription reconciliation histogram hooks exercised; `BILLING_RECONCILIATION_BATCH_P95_TARGET_MS` documented |

## Acceptance

- ACC-F017-TIER-FLAT — `billing-reconciliation-tier-flat.spec.ts`
- ACC-F018-DLQ-REPLAY — `billing-domain-event-outbox-replay.spec.ts`
- ACC-F020-PUSH-WORKFLOW — `billing-stripe-push-workflow.spec.ts`
- ACC-F027-PERF-P95 — observability + metrics registry (with PR-020 scaffold)

## Security

- Master Billing guard + MFA stack on replay/push mutations
- Replay requires explicit `reason`; audit log on push and outbox replay
- No Stripe writes without configured runtime key (same as existing admin mutations)

## Rollback

Disable push/replay routes via deploy revert; pause reconciliation scheduler per runbook.
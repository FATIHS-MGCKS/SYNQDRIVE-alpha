# CHANGE_RECORD — SUB-P2-PR-002 lifecycle command ingress

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-002 |
| Phase | PH-A-LIFE |
| Date | 2026-12-21 |
| Type | Runtime implementation (feature-flagged, default off) |
| Findings | SUB-F-005, SUB-F-006, SUB-F-011, SUB-F-012 (ingress foundation; legacy bypass retirement remains PR-003) |

## Change

- Added canonical `cbe.lifecycle-command.v1` ingress on `SubscriptionLifecycleService.ingestLifecycleCommand`.
- HTTP entry: `POST billing/lifecycle/commands` (Master Admin) on `BillingController`.
- Domain helpers: `LifecycleCommandRejectCode`, ingress mode flags (`BILLING_LIFECYCLE_INGRESS_ENABLED`, `BILLING_LIFECYCLE_INGRESS_SHADOW`), tenant/stale validation, CAT-02 `DUPLICATE` semantics via `BillingCommand` inbox rows (`cbe.lifecycle_command.ingest`).
- Command dispatch maps sealed `commandName` values to lifecycle service methods (no Stripe API writes).

## Why

OD-CBE-P2-005: subscription lifecycle service becomes sole write authority for provider-projected commands; STI adapter (PR-003 peer) routes through this ingress.

## Validation

- `npm test -- subscription-lifecycle.service.spec.ts` (ingress positive/negative cases)
- `bash architecture/scripts/validate-module-registry.sh`
- MOI: `ledger/events/SUB/2026-12/30649b91-28ae-4eb1-aeb7-fc6708650704.json` (no direct `PROGRESS_LEDGER.md` edit on feature PR)

## Non-effects

- Legacy `POST billing/subscriptions` bypass unchanged until SUB-P2-PR-003.
- Direct `applyStripeSubscription` webhook path unchanged until STI-P2-PR-003 peer.
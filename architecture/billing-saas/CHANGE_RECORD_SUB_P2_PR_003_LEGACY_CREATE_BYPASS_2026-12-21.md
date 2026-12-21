# CHANGE_RECORD — SUB-P2-PR-003 legacy subscription create bypass retirement

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-003 |
| Phase | PH-A-LIFE |
| Date | 2026-12-21 |
| Type | Runtime behavior gate (feature-flagged cutover) |
| Findings | SUB-F-005 (partial closure — lifecycle ingress path required for creates) |

## Change

- Guarded `BillingService.createSubscription` with `assertLegacySubscriptionCreateAllowed`.
- Legacy `POST billing/subscriptions` returns HTTP **410 Gone** with `BILLING_LEGACY_SUBSCRIPTION_CREATE_BLOCKED` when:
  - `BILLING_LEGACY_CREATE_BLOCKED=true`, or
  - `BILLING_LIFECYCLE_INGRESS_ENABLED=true` (ingress **active** mode).
- Response includes redirect metadata to `POST /api/v1/billing/lifecycle/commands`.
- Read paths unchanged; no Stripe API writes.

## Why

OD-CBE-P2-005: retire HF-011 bypass that created ACTIVE subscriptions without command inbox or lifecycle authority (depends on SUB-P2-PR-002 ingress).

## Validation

- `npm test -- billing.service.spec.ts`
- `npm test -- billing.controller.security.characterization.spec.ts`
- `bash architecture/scripts/validate-module-registry.sh`

## Non-effects

- Shadow ingress mode does not block legacy create (explicit cutover flag or active ingress required).
- STI `applyStripeSubscription` direct path unchanged until STI-P2-PR-003 peer.

## Rollback

Unset `BILLING_LEGACY_CREATE_BLOCKED` and disable active ingress (`BILLING_LIFECYCLE_INGRESS_ENABLED` not `true`).
# Production risk assessment protocol (P1-J design only)

**No production access in P1.** Execute only under separate owner authorization.

## Objectives

Quantify exposure from P0 defects before P2–P5 rollout.

## Read-only queries (representative)

| ID | Query purpose |
|----|----------------|
| PR-1 | Subscriptions / items with `price_version_id` pointing to `DRAFT` |
| PR-2 | Published versions with any tier `unit_price_cents IS NULL` |
| PR-3 | ACTIVE versions with `effective_from > now()` vs subscriptions using them |
| PR-4 | Stripe mappings `SYNCED` where local hash ≠ last verified (if column added) |
| PR-5 | Subscriptions with `stripe_subscription_id` set but `stripe_sync_status` failed |
| PR-6 | Orphan `price_version_id` after ARCHIVED supersede |

## Outputs

- CSV evidence in `architecture/billing-saas/evidence/PRODUCTION_RISK_YYYY-MM-DD.md`
- Containment recommendation: `NONE` | `BLOCK_PUBLISH_UI` | `MANUAL_DATA_FIX` | `FREEZE_STRIPE_SYNC`

## Forbidden during assessment

- Mutations, feature flags, Stripe API writes, IAM changes

## Containment triggers (examples)

| Finding | Suggested containment |
|---------|----------------------|
| PR-1 count > 0 | block DRAFT assignment hotfix priority P4 before wide publish |
| PR-2 count > 0 | no new publishes until tiers corrected via new version |
| Stripe armed + multi-tier books + flat mappings | freeze orchestrator until P5 parity deployed |
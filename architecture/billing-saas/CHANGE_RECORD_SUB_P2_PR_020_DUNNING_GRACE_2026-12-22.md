# CHANGE_RECORD — SUB-P2-PR-020 Grace period and dunning state (OPD-01)

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-020 |
| Phase | PH-B-DUN |
| Date | 2026-12-22 |
| Type | Persisted grace anchor + OPD-01 dunning state machine ingress |
| Owner decisions | OPD-01 |
| Depends | SUB-P2-PR-010, SUB-P2-PR-002 @ `d03bbcf7445f36a537d2b8490b4a9c79df4a15aa` |

## Change

- Prisma: `BillingSubscriptionDunningState`, `BillingDunningReminderMilestone`, `BillingDunningPhase`.
- `dunning/grace-state.service.ts`: calendar-day grace anchor (14d), idempotent reminder milestone claims (0/3/7/12/14), settlement clear; flag `OPD01_DUNNING_ACTIVE` (default off).
- `subscription-lifecycle.service.ts`: hooks `markPastDue` / `reactivate` + lifecycle command ingress keys.
- Excludes STI Smart Retry configuration (provider boundary unchanged).

## Why

OPD-01 requires auditable grace anchor, no reset on repeated failures within an episode, independent productive suspension at day 14, and idempotent reminder scheduling hooks for PR-021.

## Validation

- `npm test -- --testPathPatterns='dunning/opd01-dunning.pure.spec' --testPathPatterns='dunning/grace-state.service.spec' --testPathPatterns='subscription-lifecycle.service.spec'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe LIVE / production deploy; notifications delivery deferred to SUB-P2-PR-021.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI fragment only).
- Entitlement resolver still uses legacy 7-day past-due window until bridge consumes persisted OPD-01 snapshot (follow-on).

## Rollback

Unset `OPD01_DUNNING_ACTIVE`; freeze reminder claims; anchors remain read-only for audit.
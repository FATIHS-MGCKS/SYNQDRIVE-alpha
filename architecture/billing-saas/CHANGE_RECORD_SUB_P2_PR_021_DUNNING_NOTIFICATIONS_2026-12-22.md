# CHANGE_RECORD — SUB-P2-PR-021 Idempotent dunning notifications schedule (PH-B-DUN)

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-021 |
| Phase | PH-B-DUN |
| Date | 2026-12-22 |
| Type | OPD-01 scheduled dunning notification delivery (email) |
| Owner decisions | OPD-01 |
| Depends | SUB-P2-PR-020 @ `ebadce91d9a405a9f5e08532827e37c0d178770b` |

## Change

- `backend/src/modules/billing/email/`: OPD-01 dunning notification processor + interval worker; milestone-day email templates (de/en); send idempotency via `outbound_emails.send_idempotency_key` keyed from PR-020 milestone claim keys.
- Feature flag `OPD01_NOTIFICATIONS` (default off; requires `OPD01_DUNNING_ACTIVE`).
- `billing.module.ts`: Nest providers for processor/worker (DI wiring only).

## Why

OPD-01 requires calendar-day reminders on days 0/3/7/12/14 with missed-job recovery and no duplicate tenant spam; PR-020 persists milestone claims — PR-021 delivers notifications without resetting grace anchors.

## Validation

- `npm test -- --testPathPatterns='email/opd01-dunning-notification' --testPathPatterns='email/billing-dunning-notification'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No new Prisma migration (notification send idempotency uses existing `outbound_emails` unique org + `send_idempotency_key`).
- No Stripe LIVE / production deploy.

## Rollback

Unset `OPD01_NOTIFICATIONS`; stop scheduler; milestone claim history and outbound audit retained.
# Change record — P3-PR3 scheduled cancellation

## BEFORE

Future scheduled `ACTIVE` versions could not be cancelled with an immutable marker; `billing_guard_effective_windows_v3` treated cancelled history like active window participants.

## CHANGE

- Migration `20261209140000_billing_pricebook_p3_scheduled_cancellation`: `cancelled_at`, immutability trigger, `billing_guard_effective_windows_v4`, `billing_guard_published_price_version_v4`.
- `PricebookMutationAuthorityService.cancelScheduledPriceVersion` with predecessor `effective_to` restoration and `SCHEDULED_PRICE_CANCELLATION_UNSAFE`.
- HTTP `POST .../cancel-scheduled` (`MASTER_ADMIN` + `MASTER_BILLING` MFA; delegate denied).
- Disposable PG suite `pricebook-p3-scheduled-cancel.postgres.integration` (WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES regression).

## Expected effect

Operators can cancel the sole future published version; cancelled rows remain immutable history and are excluded from effective-window overlap/future-slot invariants (OD-SCHED-01).

## Non-effects

No HTTP draft DELETE (P3-PR4), no Stripe mapping deactivation, no production cutover.
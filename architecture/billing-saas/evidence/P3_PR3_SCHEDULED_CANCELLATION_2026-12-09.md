# P3-PR3 scheduled cancellation — evidence

| Item | Value |
|------|--------|
| Base `main` | `7d22e19dd29733bfeabced937f9135e99ea7e416` (post #2576 P3-PR2) |
| Branch | `cursor/billing-p3-scheduled-cancel-42a5` |
| Authority | `EFFECTIVE_WINDOW_AND_SCHEDULING.md` · OD-SCHED-01 |
| Matrix | WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES |

## Verification

- `npm run test:billing:pricebook-publish:postgres` (disposable PostgreSQL CI gate)
- `production-database-guard` when `package.json` manifest changes

## Out of scope

- `DeleteDraftPriceVersion` service (P3-PR4)
- Production OD-P3-CUTOVER
# P3-PR4 draft delete admission — evidence

| Item | Value |
|------|--------|
| Base branch | `cursor/billing-p3-scheduled-cancel-42a5` (includes P3-PR3) |
| Branch | `cursor/billing-p3-delete-admission-42a5` |
| Matrix | OWN-01 (service + SQL leg) |

## Verification

- `pricebook-p3-delete-admission.postgres.integration`
- `pricebook-p3-delete-admission.contract` (no HTTP/job path)

## Out of scope

- HTTP `DeleteDraftPriceVersion` route (P4-PR3)
# Organizations — createWithAdmin identity fields (P7 Option A producer)

| Field | Value |
|-------|-------|
| Date | 2027-01-01 |
| PR | *(producer PR — unblocks PRS-U-P7-001 #2962 Step 2)* |
| Owner | S-P7-004 Option A (t58u) |

## Change

`OrganizationsService.buildOrganizationCreateInput` now persists optional `legalCompanyName`, `vatId`, and `zip` when present on the service input record (same transaction as `createWithAdmin` org row create).

## Why

Prospect conversion field-mapping already supplies these fields; AF-004 / conversion PENDING supplement need them on the org row at insert time. PRS interim `applyConversionOrganizationIdentityPatch` is out of consumer boundary — remove after this producer change merges.

## Validation

`npm test -- organizations-onboarding-atomic`
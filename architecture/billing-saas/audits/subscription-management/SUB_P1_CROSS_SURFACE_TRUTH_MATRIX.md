# SUB P1 — Cross-surface truth matrix (SUB-A11)

| Field | Org detail billing tab | Products tab | MA subscription detail | Contract drawer | Tenant overview | Authoritative for productive Rental access |
|-------|------------------------|--------------|------------------------|-----------------|-----------------|--------------------------------------------|
| Subscription status | list row `status` | N/A | `domainStatus` + label | `contractState` | overview contract | **Neither alone** — guard uses org product |
| Product access | N/A | `OrganizationProduct` | operational products list | overview merge | overview products | **OrganizationProduct** |
| Contract entitlements | N/A | N/A | resolver snapshot | resolver/overview | resolver | **BillingEntitlementResolver** (billing only) |
| Next invoice / PM | snippet | N/A | detail fields | overview merge | overview | Stripe mirror + billing services |
| Discounts | N/A | N/A | limited | drawer form | overview | `BillingDiscount` rows |

`CROSS_SURFACE_STATE_CONSISTENCY_VERDICT`: **FAIL** — no single reconciled read model in UI; invalidation does not propagate across surfaces (SUB-F-007, SUB-F-008).
# SUB P1 — Domain and authority map

Synthesized from SUB-A01. The commercial **contract** is the aggregate `BillingSubscription` + `BillingSubscriptionItem` + `BillingDiscount` (+ optional `BillingOrganizationPriceOverride` legacy), not a separate `CommercialContract` table.

## Layered status vocabulary

| Layer | Authority | Values | Notes |
|-------|-----------|--------|-------|
| Domain | `billing-domain.types.ts` | 9 `SubscriptionStatus` values | SSOT for lifecycle logic |
| Prisma header | `BillingSubscription.status` | 4 `BillingStatus` | Collapses pause/scheduled cancel/draft |
| Line item | `BillingSubscriptionItem.status` | Item roles BASE_PLAN/ADDON | Pause/trial often item-level |
| Operational license | `OrganizationProduct.status` | OrgProductStatus | **Independent plane** |
| Discount | `BillingDiscount.status` | ACTIVE/CANCELLED/EXPIRED enum | EXPIRED unused in writers |

## Mutation authority

| Concern | Owner |
|---------|-------|
| Master subscription mutations | `MasterSubscriptionController` → `BillingCommandService` → `SubscriptionLifecycleService` |
| Operational product assign | `ProductsController` → `ProductsService` |
| Stripe mirror ingress | `StripeWebhookController` → `StripeBillingService.applyStripeSubscription` (**STI**; bypasses lifecycle matrix) |
| Legacy subscription create | `BillingController.createSubscription` (**HF-011**) |
| Pricebook version assign | `SubscriptionPriceAssignmentService` + pricebook assignability |
| Entitlement read (contract) | `BillingEntitlementResolver` |
| Entitlement read (operational) | `ProductLicenseGuard`, `core/entitlements/v1` |
| Discount CRUD (commercial) | `BillingSubscriptionAdminService` via command inbox |

## Distinct lifecycles (do not merge)

1. **Organization lifecycle** — IAM/org status (out of scope except guards).
2. **Commercial contract lifecycle** — subscription domain FSM + Stripe mirror.
3. **Operational licensing** — `OrganizationProduct` assign/remove.
4. **Payment standing** — invoices, PM, past_due (Stripe + local mirror).
5. **Productive entitlement (Rental)** — **operational plane today**, not billing resolver.

See `SUB_P1_DUAL_ENTITLEMENT_PLANE_AUDIT.md` for plane interaction.

`DOMAIN_AUTHORITY_VERDICT`: **DOCUMENTED_WITH_CONFLICTS** (dual plane + legacy paths compete with canonical command authority).
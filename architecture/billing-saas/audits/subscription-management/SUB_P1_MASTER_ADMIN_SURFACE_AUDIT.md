# SUB P1 — Master Admin organization detail audit (SUB-A06)

## Surfaces traced

| Surface | Route / tab | Primary API | Data issues |
|---------|-------------|-------------|---------------|
| Org billing tab | `?orgTab=billing` | `GET admin/billing/organizations` row | Raw `subscription.status`; stale vs drawer |
| Products tab | `orgTab=products` | `admin/products/*` | Independent of billing (OBS-002) |
| Billing Control Center | `?view=billing` | operational overview/list/detail | Coherent within CC |
| Subscription detail | `subscriptionId` param | `subscriptionOperationalDetail` | Best domain labels |
| Contract drawer | From detail | contract + overview + history | Merged DTOs (OBS-006) |

`MASTER_ADMIN_ORG_DETAIL_VERDICT`: **INCONSISTENT_CROSS_TAB**
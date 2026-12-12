# EMI — Master Admin UI Contract (target)

Per **EMI-OD-008**, **EMI-OD-009**.

## Canonical navigation

**Path:** Master Admin → **Integrations** → **Email** (`platform-integrations?tab=integrations&integrationId=email` or equivalent stable query).  
**Prohibited:** Separate top-level sidebar entry for email infrastructure.

## Component model

| Tab / section | Primary components (target) | Data ownership |
|---------------|------------------------------|----------------|
| Overview & health | Extend `IntegrationDetailEmailSection` | Resend API health, queue depth aggregates |
| Platform config | `PlatformEmailSettingsSection` (existing) | `PlatformEmailSettings` |
| Domains (platform) | Section in EMC | `PlatformEmailSettings`, DNS instructions |
| Organization email | Tenant list + drill-down | `OrgEmailSettings`, domains, entitlement read |
| Templates & branding | New section; Master defaults | Platform templates registry (P2) |
| Delivery & queue | Mount patterns from `BillingResendTab` / tests | `OutboundEmail`, queue diagnostics |
| Usage & quotas | Read-only dashboard | Quota service + internal metrics |
| Add-on / billing | **Deep-links only** to Product Catalog / Billing | No duplicate SKU edits |
| Reputation & suppression | Master suppression tools | Suppression authority |
| Webhooks & events | Webhook status + event stream | Webhook endpoints, events |
| Audit | Admin activity from platform audit | Audit service |

**Retire as orphans:** orphan `BillingResendTab` / unused `PlatformEmailSettingsPanel` only after content absorbed into EMC tabs.

## UX rules

- Master FEUX design system tabs  
- 9-locale i18n (`platform-integrations.emailSection.*`)  
- Loading / empty / error / degraded states  
- **No** API key fields, masked or not  
- **No** fabricated metrics

## Routes / URL

Reuse `emailSection` query param registry: extend `platform-integrations.emailSection.*` keys for new tabs without breaking existing bookmarks where possible.
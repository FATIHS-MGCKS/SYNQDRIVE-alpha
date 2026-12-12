# EMI — P2 implementation parameters (readiness, not plan)

Classification for **EMI-P2_MASTER_IMPLEMENTATION_PLAN** preparation. **No binding commercial values invented.**

| Parameter | Class | Notes |
|-----------|-------|-------|
| Add-on product SKU / Stripe product id | **B** | Owner + Billing workstream; OD-005 EUR 0.00 initial price via Pricebook |
| Product feature / license slug for org custom email | **B** | Product Catalog + OD-005; must align with `ProductLicenseGuard` |
| Future paid price transitions | **B** | Owner approval per OD-005; no auto-conversion |
| Resend plan upgrade | **B** | Owner approval only (OD-003, OD-006) |
| Global daily email quota (team) | **A** | Technical default; reconcile to Resend Free **100/day** (OD-006) — `RESEND_PROVIDER_CONTRACT` / provider matrix |
| Global monthly quota | **A** | Default from provider **3000/month** documented tier |
| Per-organization daily/monthly quotas | **A** | Configurable ops parameters; initial defaults Coordinator proposes in P2 plan |
| Platform + IAM reserved send pool | **A** | Sizing in P2; must not throttle security mail (OD-006) |
| Feature flag `ORG_EMAIL_CC_CANONICAL` | **A** | Named in `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` |
| Feature flags for fail-closed policy / entitlement gate | **A** | Names TBD in P2 plan |
| Communication Center route | **C** | `view=communication-center`; channel via `communicationChannel=email` (see `communication-center-navigation.ts` params) |
| Legacy settings redirect | **C** | `rental-app-navigation.ts` tab `email-versand` → target CC deep link (P2) |
| `RESEND_API_KEY` single credential | **C** | OD-009; existing env pattern |
| Entitlement enforcement on `POST .../email/domains` | **C** | OD-005 contract |

**Legend:** **A** Coordinator technical default in P2 plan · **B** Owner or Billing/Catalog commercial decision · **C** Discoverable from code/contracts today
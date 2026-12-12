# EMI — Entitlement & Billing Contract (target)

Per **EMI-OD-005**.

## Product shape

- **Add-on:** Organization Email (custom domain + org-branded transactional rental mail).  
- **Initial price:** EUR 0.00 via Pricebook.  
- **Future:** configurable price and included sends without new parallel Stripe integration.

## Authorities (no duplication)

| Concern | Owner |
|---------|--------|
| Product feature slug | Product Catalog |
| SKU / price version | Pricebook / Billing |
| Subscription state | Billing SaaS |
| Enforcement guard | `ProductLicenseGuard` or documented entitlement port at domain register + `CUSTOM_DOMAIN` activation |

## Gated operations

- `POST .../email/domains`  
- `POST .../domains/:id/activate`  
- `mode=CUSTOM_DOMAIN` persistence  
- Rental invoice/payment sends using org domain (OD-002)

**Not gated:** platform-backed `SYNQDRIVE_DEFAULT` sends (booking docs on default sender) — policy TBD in P2 implementation plan; add-on required at minimum for **custom domain** features per Owner.

## Zero-price lifecycle

Document in Billing workstream:

- Activation on org subscribe to add-on  
- Suspension on billing hold / cancel  
- No auto-upgrade to paid SKU  
- Usage still recorded from first send (OD-005 + OD-006)

## Master / Org UX

- Org CC Email: entitlement status panel  
- Master EMC: add-on adoption metrics **read-only** — delegate price edits to Billing authority (deep-link only)
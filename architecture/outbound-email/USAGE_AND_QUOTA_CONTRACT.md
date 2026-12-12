# EMI — Usage & Quota Contract (target)

Per **EMI-OD-006**.

## Measurement layers

| Layer | Source | Use |
|-------|--------|-----|
| **Internal** | Count `outbound_emails` / recipient units per org per period | Billing, org UX, throttling |
| **Provider** | Resend usage API when available | Reconciliation, hard stops |
| **Unavailable** | Explicit `UNKNOWN` — never fabricate |

## Quota dimensions

- Global daily/monthly (team)  
- Per-organization daily/monthly (configurable)  
- **Reserved capacity** for platform + IAM (never throttled by org consumption)

## Admission

Atomic **reserve → send → commit/release** (or saga) to prevent concurrent over-send under Free tier limits.

## UX

- Org CC Email: usage + remaining quota  
- Master EMC: team usage + top consumers  
- Warnings before throttle; controlled throttle not silent drop

## Billing

Usage records feed future metered pricing; no automatic charges without Owner-approved pricebook change.
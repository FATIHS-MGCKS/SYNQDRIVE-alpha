# EMI — Email Dispatch Contract (target)

## Single dispatch authority

**Owner:** `OutboundEmailService` + provider registry.  
**Prohibited:** Parallel `TransactionalMailService` send path after implementation (OD-001).

## Operation: `dispatchTransactionalEmail`

| Input | Rules |
|-------|-------|
| `sourceType` | Registered producer enum; must pass EMI-OD-010 classification |
| `organizationId` | Required for org-class; null/platform for pure platform class |
| `identityClass` | `PLATFORM` \| `ORGANIZATION` — drives resolver |
| `to` / `cc` / `bcc` | Validated; suppression-checked |
| `templateKey` or `content` | Versioned template registry (future) or composed HTML |
| `idempotencyKey` | Required; unique per `(organizationId, key)` |
| `correlation` | bookingId, invoiceId, inviteId, etc. |

## Pre-send gates (ordered)

1. Entitlement (org custom domain / add-on)  
2. Quota reservation (OD-006) — platform/IAM reserved pool first  
3. Suppression lookup (OD-007)  
4. Identity resolution (fail-closed CUSTOM_DOMAIN)  
5. Provider registry `sendEmail`

## Post-send

- Persist `OutboundEmail` + events  
- Release or commit quota reservation  
- Activity audit where applicable  
- Webhook updates status; no fabricated delivery

## IAM-specific (OD-001)

- Invites/password reset use **platform** identity  
- Tokens never logged; outbox links to `outboundEmailId`  
- Delivery state **truthful** — no `fallback` success

## Idempotency

Resend `Idempotency-Key` aligned with DB `sendIdempotencyKey`; 24h provider window documented in `RESEND_PROVIDER_CONTRACT.md`.
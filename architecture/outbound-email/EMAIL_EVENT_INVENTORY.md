# Email Event / Producer Inventory (P0)

All known **email producers** in SYNQDRIVE-alpha repository. Consumer = recipient inbox; **ledger** = persistence.

## Platform-scoped (intended Platform email authority)

| Producer | Trigger | Template / content | Transport | Ledger | Org-scoped? |
|----------|---------|-------------------|-----------|--------|-------------|
| Platform test email | Master `POST /admin/email/test` | Test copy | Resend | `OutboundEmail` TEST | Uses target org context for policy in some paths — verify callers |
| SaaS billing notifications | Stripe/billing domain outbox → `billing.email` | `billing-email-templates.util.ts` | Resend | `OutboundEmail` BILLING_EMAIL | Yes (tenant org) |
| Billing replay/resend | Master billing email delivery API | Same | Resend | New outbound row | Filter by org |
| Notification engine EMAIL | Notification v2 delivery | i18n key + params (not rendered HTML) | Resend | `OutboundEmail` NOTIFICATION | Yes |
| Org invite | Invite accept flow | Hardcoded DE subject in transactional mail | **Log stub** | `invite_email_outbox` | Yes |
| Password reset | Auth + team admin | Hardcoded DE subject | **Log stub** | N/A (tokens only) | User-scoped |
| Password reset completed | Auth | Log stub | **Log stub** | N/A | User-scoped |
| Alertmanager ops alerts | VPS monitoring | SMTP templates | Resend SMTP | External | N/A |

## Organization-scoped (intended Organization email authority)

| Producer | Trigger | Content | Transport | Ledger | Custom domain? |
|----------|---------|---------|-----------|--------|----------------|
| Booking documents PDF | Manual send, auto on confirm, voice tool | PDF attachments + body | Resend | BOOKING_DOCUMENTS | Via policy |
| Legal booking documents | Wizard/booking flows | Legal PDFs | Resend | + legal evidence | Via policy |
| Invoice PDF email | Invoice UI / API | Invoice PDF | Resend | INVOICE_SINGLE | Via policy |
| Org test email | `POST .../email/test` | Test | Resend | TEST | Via policy |
| Payment request email | Checkout / wizard | `payment-email-templates` | Resend | PAYMENT_* enums | Via policy |
| Payment confirmation | Reconciliation | Templates | Resend | PAYMENT_CONFIRMATION | Via policy |
| Payment dispute | Reconciliation | Templates | Resend | PAYMENT_DISPUTE | Via policy |
| Payment resend | Rental UI | Same | Resend | Re-enqueue outbox | Via policy |

## Declared but no producer found (P0)

`OutboundEmailSourceType` / `PaymentEmailType` values without enqueue implementation:

- `PAYMENT_FAILED`, `PAYMENT_EXPIRED`, `PAYMENT_REFUND` (migration enums only)

## Non-product / stub

| Producer | Behavior |
|----------|----------|
| Insurance email channel adapter | Log-only synthetic reference |
| `TransactionalMailService` | Never sends |

## Webhook consumers (inbound)

| Source | Handler | Effect |
|--------|---------|--------|
| Resend | `ResendWebhookService` | Update `OutboundEmail` status/events; billing suppression; legal delivery evidence |

## Feature flags / gates

| Flag | Effect |
|------|--------|
| `EMAIL_SIMULATE_ENABLED` / missing API key | Dev simulate |
| `PAYMENT_EMAIL_ENABLED` | Payment outbox |
| `BILLING_EMAIL_ENABLED` | Billing email consumer |
| `NOTIFICATIONS_V2` + `NOTIFICATIONS_DELIVERY_ENABLED` | Notification email channel |
| `WORKERS_ENABLED` | BullMQ processors |
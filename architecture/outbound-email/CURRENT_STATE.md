# Outbound Email / EMI — Current State (P0)

**Epistemic:** Repository-confirmed unless marked UNKNOWN or UNVERIFIED.  
**Last updated:** 2026-12-11 (EMI P0).

## Purpose

SynqDrive sends **transactional** email through a **single shared Resend team account** (platform credential). Two intended communication authorities:

| Authority | Intent | Repository reality (P0) |
|-----------|--------|-------------------------|
| **Platform email** | SYNQDRIVE-owned sender; auth, invites, billing, admin | **PARTIAL** — platform sender + billing/notifications use Resend; **invites/password reset do not** (log fallback) |
| **Organization email** | Org-verified domains; rental/booking/invoice/payment customer mail | **PARTIAL** — domain CRUD, policy, outbound ledger implemented; **no entitlement gate** for add-on |

## Dual dispatch architecture (critical)

### A. Resend product path (`EmailProviderRegistry`)

- **Module:** `backend/src/modules/outbound-email/`
- **Provider:** `ResendEmailProvider` → `https://api.resend.com`
- **Ledger:** `OutboundEmail` + events + attachments (`outbound_emails`)
- **Config:** `backend/src/config/email.config.ts`, `backend/.env.example` (partial)
- **Simulate:** `DevEmailProvider` when `EMAIL_SIMULATE_ENABLED`, `EMAIL_PROVIDER=dev`, or missing `RESEND_API_KEY`

**Consumers (non-exhaustive):**

| Source | Module path | `OutboundEmailSourceType` |
|--------|-------------|---------------------------|
| Booking / legal PDFs | `outbound-email/booking-*` | `BOOKING_DOCUMENTS`, legal evidence linkage |
| Invoice PDF | `outbound-email/invoice-document-email.service.ts` | `INVOICE_SINGLE` |
| Test sends | org + platform controllers | `TEST` |
| Rental payments | `payments/email/*` | `BOOKING_PAYMENT_REQUEST`, `PAYMENT_CONFIRMATION`, `PAYMENT_DISPUTE`, (+ enum values without producers) |
| SaaS billing | `billing/email/*` | `BILLING_EMAIL` |
| Notifications v2 | `notifications/delivery/notification-delivery-channels.service.ts` | `NOTIFICATION` |

### B. IAM transactional path (`TransactionalMailService`)

- **Path:** `backend/src/modules/users/transactional-mail.service.ts`
- **Behavior:** Logs metadata; **`sent: false`, `fallback: true` always** — no Resend, no `outbound_emails`
- **Outbox:** `invite_email_outbox` via `InviteEmailDeliveryService` / `InviteEmailSchedulerService`
- **Impact:** Invite outbox marks **COMPLETED** when `result.fallback` (```110:115:backend/src/modules/users/invite-email-delivery.service.ts```)

Password reset: `password-reset.service.ts` → same transactional mail.

## Identity resolution

`OutboundEmailPolicyService.resolveIdentity(orgId)`:

1. **From:** platform `EMAIL_DEFAULT_FROM` / DB `PlatformEmailSettings` unless `CUSTOM_DOMAIN` + active verified domain → `{fromLocalPart}@{domain}`
2. **Silent fallback:** `CUSTOM_DOMAIN` without active verified domain **logs warning and uses platform sender** (```50:59:backend/src/modules/outbound-email/outbound-email-policy.service.ts```)
3. **Reply-To chain:** org email settings → `invoiceEmail` → `email` → `managerEmail` → platform default

**Billing emails** use platform sender only (`billing-email-sender.service.ts`) — not org custom domain.

## Organization domain model

- **Prisma:** `OrgEmailSettings`, `OrgEmailDomain`, enums `OrgEmailMode`, `OrgEmailDomainStatus`
- **Uniqueness:** `@@unique([organizationId, domain])` — **not** global domain uniqueness in DB
- **Provider:** `registerDomain` / `verifyDomain` on shared Resend API key (`outbound-email-domain.service.ts`)
- **Deletion:** DB row delete only — provider domain cleanup **not verified** in P0

## Platform settings

- **DB:** `PlatformEmailSettings` + env fallbacks via `PlatformEmailSettingsService`
- **API:** `PlatformEmailController` — `MASTER_ADMIN`, MFA step-up on mutations (per existing billing/platform patterns)
- **Master integrations:** `platform-integrations.service.ts` `buildEmailEntry()` — health from `RESEND_API_KEY` + billing failed email count

## Webhooks

- **Route:** `POST /api/v1/webhooks/resend/outbound-email`
- **Verification:** Svix (`RESEND_WEBHOOK_SECRET`); production **fails closed** if missing (```31:40:backend/src/modules/outbound-email/resend-webhook.service.ts```)
- **Billing suppression:** bounce/complaint → `BillingEmailSuppression` for `BILLING_EMAIL` only

## Async processing

| Worker | Leader key | Transport |
|--------|------------|-----------|
| Payment email | `payment_email` | BullMQ `payment.email` |
| Notification delivery | `notification_delivery` | BullMQ `notification.delivery` |
| Invite email | `invite_email` | DB poll cron 30s |
| Billing domain events | `billing_domain_event_email` | DB outbox consumer `billing.email` |

## Ops (non-Nest)

- Alertmanager → Resend SMTP (`backend/monitoring/alertmanager/*.example`, VPS scripts)
- `backend/scripts/ops/sync-resend-dns-to-hostinger.sh` — DNS helper
- `backend/scripts/ops/sync-resend-env-to-vps.sh` — credential sync

## Frontend surfaces (summary)

See `UX_COVERAGE_AUDIT.md`. Rental **E-Mail & Versand** (`EmailVersandTab.tsx`) is the primary org admin UX. Master **Platform Integrations** hub hosts platform sender + Resend directory row; **BillingResendTab** exists but is **unwired**.

## Billing add-on readiness

**MISSING** — no `ProductFeature`, pricebook row, Stripe add-on, or entitlement check on `CUSTOM_DOMAIN` / domain registration in code reviewed. Owner intent: EUR 0.00 initial add-on via canonical billing — **not implemented**.

## Tests

Characterization and unit coverage under `outbound-email/*.spec.ts`, `billing/email/*.spec.ts`, `payment-email*.spec.ts`, HTTP security spec for billing email delivery MFA.

## Historical note

Flat doc `architecture/OUTBOUND_EMAIL_2026-07-10.md` remains valid operational guidance; this authority supersedes it for registry routing and P0+ EMI workstreams.
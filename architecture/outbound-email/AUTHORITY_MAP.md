# EMI — Authority Map (P0)

Maps **concerns** to **canonical owners** in SYNQDRIVE-alpha. **Conflicts** listed where multiple writers exist.

| Concern | Canonical authority | Path / symbols | Persistence | Read path | Write path | Status |
|---------|---------------------|----------------|-------------|-----------|------------|--------|
| Email provider configuration | Outbound Email module + env | `email.config.ts`, `EmailProviderRegistry`, `ResendEmailProvider` | Env + `PlatformEmailSettings` | ConfigService, platform admin | Deploy env, `PlatformEmailSettingsService` | IMPLEMENTED (Resend); IAM path NOT on Resend |
| Platform sender identity | Outbound Email | `PlatformEmailSettingsService`, `PlatformEmailController` | `platform_email_settings` | Admin API, policy resolver | Master admin PUT | IMPLEMENTED |
| Organization sender identity | Outbound Email | `OutboundEmailPolicyService`, `OrgEmailSettings` | `org_email_settings`, `org_email_domains` | Org API | Org admin PUT / activate domain | IMPLEMENTED |
| Organization ownership | Organizations & Tenancy | `Organization` model, org guards | `organizations` | Prisma | Org onboarding | **External** to EMI |
| Domain ownership & verification | Outbound Email (+ Resend provider) | `OutboundEmailDomainService`, `ResendEmailProvider.registerDomain` | `org_email_domains` | Org API | Org admin POST domains | IMPLEMENTED; global claim at Resend layer UNVERIFIED per account |
| Credential management | DSRG / deploy + Master env | `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` in env | VPS `backend.env`, Cursor secrets | Process env only | Ops scripts, dashboard | IMPLEMENTED; no per-org API keys |
| Template ownership | **Distributed** | Billing: `billing-email-templates.util.ts`; Payment: `payment-email-templates.util.ts`; Booking: inline in booking services; Notifications: i18n keys | Code + outbox rows | Per processor | Code change | PARTIAL — no central template registry |
| Event → template mapping | **Distributed** | Billing outbox types; `PaymentEmailType`; notification categories | Per-module enums | Module services | Module services | PARTIAL |
| Email dispatch (product) | Outbound Email service layer | `*EmailSenderService`, `BookingDocumentEmailService` | `outbound_emails` | — | Create row → provider send | IMPLEMENTED |
| Email dispatch (IAM) | Users & Invites | `TransactionalMailService` | `invite_email_outbox` | Scheduler | Invite flow | **CONFLICTING** stub vs Resend path |
| Queue / retry | Per pipeline | BullMQ payment/notification; invite cron; billing outbox | Outbox tables | Workers | Enqueue services | IMPLEMENTED |
| Delivery status | Outbound Email | `OutboundEmailService.applyWebhookEvent`, events table | `outbound_email_events` | Webhook + APIs | Resend webhook | PARTIAL (billing suppression only for bounces) |
| Usage accounting | **MISSING** | — | — | — | — | MISSING — no per-org Resend quota attribution |
| Entitlements | Platform product catalog | `ProductLicenseGuard`, entitlements APIs | Product assignments | Guards | Master admin | **No email add-on feature** |
| Subscription add-ons | Billing SaaS | Stripe orchestration, pricebook | Billing schema | Billing module | Billing admin | **NOT wired** to org custom email |
| Pricebook | Billing SaaS | Price versions, Stripe products | Billing tables | Billing APIs | Master billing | UNKNOWN detail in P0 |
| Stripe | Billing SaaS | `stripe-billing.service.ts`, webhooks | Stripe + local | Billing | Webhooks | Used for SaaS billing emails trigger only |
| Permissions | IAM | `RolesGuard`, org permissions, `MASTER_ADMIN` | IAM | Guards on controllers | IAM module | IMPLEMENTED on outbound controllers |
| Audit events | Activity log | `ActivityAction.SEND` + `OUTBOUND_EMAIL` per flat doc | Activity tables | Activity APIs | Send paths | UNVERIFIED in P0 code path |
| Data retention | IAM Data Retention | **NOT_STARTED** registry | — | — | — | UNKNOWN for outbound_emails |

## Conflicting / duplicate authorities

1. **Dispatch:** `EmailProviderRegistry` vs `TransactionalMailService` — two stacks for “platform transactional” mail.
2. **Sender policy:** `OutboundEmailPolicyService` (org-aware) vs billing sender (platform-only).
3. **Signature:** `OrgEmailSettings.signatureHtml` vs `Organization.emailSignature` (company settings UI).
4. **Master UX:** `PlatformEmailSettingsSection` vs orphan `PlatformEmailSettingsPanel`.
5. **Registry:** Module **Outbound Email** was `NOT_STARTED` while substantial implementation exists in `backend/src/modules/outbound-email/` — reconciled in P0.

## Missing authorities (explicit)

- Central **EMI / email infrastructure** entitlement and metering
- **Organization email** subscription add-on (Pricebook + Stripe + guard)
- **Global domain claim** policy (multi-tenant Resend account)
- **Unified suppression list** (non-billing recipients)
- **Production-verified** send evidence ledger (owner test email)

---

## P1 target authority (Owner decisions 10/10 — not implemented)

| Concern | Target owner | Resolves |
|---------|--------------|----------|
| IAM transactional dispatch | Outbound Email module (`EMAIL_DISPATCH_CONTRACT`) | RC-IAM-DUAL-STACK / OD-001 |
| CUSTOM_DOMAIN send policy | `OutboundEmailPolicyService` fail-closed | RC-SENDER-POLICY / OD-004 |
| Global domain claim | Outbound Email + new claim model | RC-DOMAIN-NAMESPACE / OD-003 |
| Org email add-on | Billing + Catalog guards | RC-PRODUCT-GATE / OD-005 |
| Usage / quotas | EMI quota authority (logical child of outbound-email) | OD-006 |
| Suppression | Canonical suppression store + webhooks | RC-SUPPRESSION-PARTIAL / OD-007 |
| Master EMC UX | `platform-integrations` email integration only | RC-MASTER-UX-FRAGMENT / OD-008 |
| Org email UX | Communication Center → Channels → Email only | OD-008 amendment |
| Credentials | Env `RESEND_API_KEY` backend-only | OD-009 |
| Message classes | Transactional producer registry | OD-010 |

**Registry status:** remains **`AUDIT_IN_PROGRESS`** — target docs do **not** promote to `AUTHORITY_ACTIVE`.

Contract detail: `TARGET_ARCHITECTURE.md`, `DECISION_REGISTER.md`.
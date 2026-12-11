# EMI — Cross-Workstream Dependencies (P0)

## Upstream (EMI consumes — do not duplicate)

| Workstream | Dependency | Evidence |
|------------|------------|----------|
| Organizations & Tenancy | `Organization`, org scoping, contact emails for Reply-To | `OutboundEmailPolicyService` |
| Users & IAM | Roles, invites, password reset | `OrgEmailController` guards; invite outbox |
| Billing SaaS | Domain events, Stripe, billing email consumer | `billing/email/*`, outbox `billing.email` |
| Platform Admin | Integrations hub aggregation | `platform-integrations.service.ts` |
| Notifications | V2 delivery EMAIL channel | `notification-delivery-channels.service.ts` |
| Bookings / Rental | Document send, auto-send flags | `booking-*-email.service.ts` |
| Payments (Rental) | Payment email outbox | `payments/email/*` |
| Invoices / Documents | PDF storage, send endpoints | invoice + booking controllers |
| Internationalization | 9-locale contract | Frontend email keys gap |
| FEUX Master Admin | Integrations hub UX | Blueprint §7.2 |

## Downstream (consumers of EMI)

- Rental UI: `EmailVersandTab`, send modals, payment resend
- Master UI: platform integrations, billing KPI failed emails
- Voice MCP: booking document send tool

## Active overlapping write scopes (open PRs — snapshot 2026-12-11)

Coordinator fetched open PRs on `SYNQDRIVE-alpha`; **no PR exclusively reserved for EMI** at audit start. Concurrent workstreams with **potential doc/code overlap**:

| Area | Risk |
|------|------|
| Master Dashboard / Platform Admin P3 | Integrations hub, ops views — coordinate before EMI P1 UI |
| Prospects PRS-P0 | Documentation-only — low conflict |
| Billing P4+ | Billing email delivery — touch `billing/email` only with billing workstream admission |

**P0 reserved no implementation scope** — documentation branch isolated under `architecture/outbound-email/`.

## Parallel authority prohibition

EMI must **not** introduce:

- Parallel Stripe product catalog for email
- New organization registry
- Separate permission system

**Required P1 path:** Entitlement via **platform product catalog** + **billing pricebook** + guards on domain features.
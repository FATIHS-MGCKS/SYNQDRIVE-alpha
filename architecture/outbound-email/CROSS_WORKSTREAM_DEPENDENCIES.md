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

## P1 reconciliation (Owner OD 10/10 — coordination unchanged, gates clarified)

| OD | Workstream admission required before implementation |
|----|------------------------------------------------------|
| OD-001 | Users & IAM (+ EMI dispatch PR) |
| OD-005 | Billing SaaS + Product Catalog (SKU slug, EUR 0 price) |
| OD-008 Master | Platform Admin / Master FEUX (EMC tabs) |
| OD-008 Org | Communication Center / Rental FEUX (CC Email channel) |
| OD-006 | Billing (usage records) + EMI quota service |
| OD-007 | Notifications optional alignment; EMI owns suppression store |

**Active write-scope conflicts:** None reserved for EMI implementation in P1. **MA-DASH-P3** and **EMI** both touch `platform-integrations` in future — coordinate via OD-008 before concurrent EMC edits.

**PRS / marketing:** OD-010 forbids prospect/newsletter paths through EMI without separate PRS operation.

## Future EMI-P1+ write-scope overlaps (coordination gates)

| Overlap ID | Affected authority | Paths (anticipated) | Responsible workstream | EMI depends on | Coordination gate | Safe sequence |
|------------|-------------------|---------------------|------------------------|----------------|-------------------|---------------|
| EMI-WS-001 | Billing SaaS / Pricebook | `backend/src/modules/billing/*`, pricebook seeds, Stripe products | Billing | EMI → Billing | Owner **EMI-OD-005** + billing admission | Billing defines SKU → EMI adds guards |
| EMI-WS-002 | Platform product catalog | entitlements, `ProductLicenseGuard` | Products catalog | EMI → Catalog | OD-005 feature slug agreement | Catalog row before `addDomain` gate |
| EMI-WS-003 | Users & Invites | `transactional-mail.service.ts`, invite outbox | Users & IAM | EMI ↔ IAM | Owner **EMI-OD-001** | OD-001 before IAM PR merges |
| EMI-WS-004 | Platform Admin / Master FEUX | `platform-integrations/*`, `BillingResendTab.tsx` | Platform Admin + Master UI | EMI → Platform Admin | Owner **EMI-OD-008** | After billing delivery APIs stable |
| EMI-WS-005 | Master Dashboard P3 | `platform-admin` ops views | Master Dashboard | Parallel risk | MA-DASH admission | Avoid concurrent edits to integrations hub |
| EMI-WS-006 | Rental payments email | `payments/email/*` | Payments (Rental) | EMI extends templates | Payments admission for new types | After OD-007 suppression |
| EMI-WS-007 | Notifications v2 | `notification-delivery-channels` | Notifications | EMI template policy | OD-010 scope | Transactional boundary first |
| EMI-WS-008 | Organizations | org contact fields for Reply-To | Organizations | Read-only consume | None for P1 IAM | — |
| EMI-WS-009 | PRS Acquisition | prospect comms (if email added) | Prospects | Future | PRS-P1 scope | Do not add prospect send in EMI without PRS |
| EMI-WS-010 | PDI / High Mobility | **none identified** | — | — | — | No overlap in P0 |

**Active workstream snapshot (2026-12-11, registry / ledger):**

| Workstream | Registry / ledger status | EMI overlap |
|------------|-------------------------|-------------|
| Billing SaaS | `AUDIT_IN_PROGRESS` | EMI-WS-001, billing email consumer exists |
| Master Dashboard / Platform Admin | `AUDIT_IN_PROGRESS`, P3 PRs merged/open | EMI-WS-004, EMI-WS-005 |
| Users & Invites | `AUDIT_IN_PROGRESS` | EMI-WS-003 |
| Prospects (PRS) | `AUDIT_IN_PROGRESS`, PR #2606 open | EMI-WS-009 |
| Physical Device Inventory (PDI) | `AUDIT_IN_PROGRESS` | None |
| High Mobility | `AUDIT_IN_PROGRESS` | None |
| Organizations | `AUDIT_IN_PROGRESS` | EMI-WS-008 |
| Payments (Rental) | `NOT_STARTED` inventory | EMI-WS-006 (code exists) |

## Parallel authority prohibition

EMI must **not** introduce:

- Parallel Stripe product catalog for email
- New organization registry
- Separate permission system

**Required P1 path:** Entitlement via **platform product catalog** + **billing pricebook** + guards on domain features.
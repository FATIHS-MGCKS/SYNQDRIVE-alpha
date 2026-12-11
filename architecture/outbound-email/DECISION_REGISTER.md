# EMI — Owner Decision Register (P1 candidates)

**Not approved in P0.** Recommended options are engineering recommendations only.

## EMI-OD-001 — IAM transactional mail transport

| Field | Value |
|-------|-------|
| **Problem** | Invites/password reset bypass Resend and outbound ledger |
| **Options** | A) Migrate IAM to `EmailProviderRegistry` + platform sender B) Separate Resend API key for IAM C) Keep log stub (reject) |
| **Recommendation** | **A** — single provider, unified audit |
| **Security** | A restores truthful delivery state |
| **Billing** | Neutral |
| **Dependencies** | Users & Invites workstream |

## EMI-OD-002 — Platform vs organization sender for SaaS billing email

| Field | Value |
|-------|-------|
| **Problem** | Billing emails always platform From; rental uses org policy |
| **Options** | A) Keep platform-only B) Allow org custom domain for billing C) Separate billing subdomain per org |
| **Recommendation** | **A** short term; **C** if white-label billing required |
| **Billing** | Branding vs deliverability tradeoff |

## EMI-OD-003 — Multi-tenant domain strategy on shared Resend team

| Field | Value |
|-------|-------|
| **Problem** | Free 3-domain cap; domain claim conflicts |
| **Options** | A) Stay Free, limit org domains to platform sender only B) Upgrade Resend plan C) Wildcard/subdomain per org on platform-owned root D) Resend multi-tenant enterprise pattern |
| **Recommendation** | **B + C** for production scale; **A** for MVP with add-on disabled |
| **Security** | C reduces claim disputes |
| **Billing** | Plan cost vs add-on revenue |

## EMI-OD-004 — Custom domain mode failure behavior

| Field | Value |
|-------|-------|
| **Problem** | Silent fallback to platform sender |
| **Options** | A) Fail closed (block send) B) Send with explicit `X-SynqDrive-Sender-Mode` header (non-standard) C) Keep fallback + UI warning |
| **Recommendation** | **A** for production orgs with add-on; **C** transitional |
| **Security** | A prevents wrong-brand sends |

## EMI-OD-005 — Organization email subscription add-on

| Field | Value |
|-------|-------|
| **Problem** | No entitlement gate before domain registration |
| **Options** | A) Product catalog feature + EUR 0 pricebook SKU B) Master allowlist only C) Open to all org admins |
| **Recommendation** | **A** per Owner intent |
| **Billing** | Stripe + pricebook integration required |
| **Dependencies** | Platform product catalog, Billing SaaS |

## EMI-OD-006 — Usage metering & quota enforcement

| Field | Value |
|-------|-------|
| **Problem** | No per-org attribution vs Resend quotas |
| **Options** | A) Count `outbound_emails` per org/month B) Poll Resend usage API C) Hybrid |
| **Recommendation** | **C** — app counts for billing; provider for hard stop |
| **Billing** | Future monetization |

## EMI-OD-007 — Suppression scope

| Field | Value |
|-------|-------|
| **Problem** | Only billing emails update suppression table |
| **Options** | A) Global per-org suppression list B) Per-channel C) Billing-only |
| **Recommendation** | **A** |
| **Security** | Reduces repeat bounces |

## EMI-OD-008 — Master Email Infrastructure Management Center scope

| Field | Value |
|-------|-------|
| **Problem** | Fragmented Master UX |
| **Options** | A) Extend platform-integrations hub only B) New dedicated view C) Minimal + link to rental |
| **Recommendation** | **A** per existing blueprint; wire billing delivery tabs |
| **Dependencies** | Master Admin FEUX, Platform Admin APIs |

## EMI-OD-009 — API key permission model

| Field | Value |
|-------|-------|
| **Problem** | Single full-access key in env |
| **Options** | A) Full access (domains + send) B) Split keys: domain admin vs send C) Domain-scoped sending keys per org (complex) |
| **Recommendation** | **B** for blast-radius reduction |
| **Security** | Limits key leakage impact |

## EMI-OD-010 — Marketing vs transactional classification

| Field | Value |
|-------|-------|
| **Problem** | Notification/broadcast boundary unclear |
| **Options** | A) Transactional only in EMI B) Add marketing channel later |
| **Recommendation** | **A** — align with Resend AUP |
| **Compliance** | Consent for marketing |
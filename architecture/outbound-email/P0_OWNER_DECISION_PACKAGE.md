# EMI — P0 Owner Decision Package (complete)

**Approval status:** All decisions **PENDING**. Recommendations are engineering-only.  
**Owner intent recorded in P0 (not OD approval):** Resend Free during discovery; EUR 0.00 org email add-on target; no provider upgrade in P0.

## Critical path verification

| Decision | Critical path | Rationale |
|----------|---------------|-----------|
| EMI-OD-001 | **YES** | Blocks unified platform email authority and truthful IAM delivery |
| EMI-OD-003 | **YES** | Blocks multi-tenant custom domain scale on shared Resend |
| EMI-OD-005 | **YES** | Blocks gated org email per Owner product intent |
| EMI-OD-008 | **YES** | Blocks operable Master email management center |

## Dependency-aware review sequence

1. **EMI-OD-010** — transactional vs marketing scope (bounds all channels)
2. **EMI-OD-003** — Resend/domain strategy (infrastructure ceiling)
3. **EMI-OD-009** — API key model (ops security)
4. **EMI-OD-001** — IAM transport unification (depends on 003/009 for sender)
5. **EMI-OD-005** — entitlement add-on (depends on Billing + catalog; Owner intent)
6. **EMI-OD-004** — CUSTOM_DOMAIN failure behavior (depends on 005)
7. **EMI-OD-002** — billing email sender branding
8. **EMI-OD-007** — suppression scope
9. **EMI-OD-006** — metering (depends on 005 for monetization)
10. **EMI-OD-008** — Master UX (depends on 001/006 for honest ops views)

---

## EMI-OD-001 — IAM transactional mail transport

| Field | Value |
|-------|-------|
| **Title** | IAM transactional mail transport |
| **Evidence** | `backend/src/modules/users/transactional-mail.service.ts`; `invite-email-delivery.service.ts:110`; `password-reset.service.ts` → `sendPasswordReset` |
| **Problem** | Platform auth/invite email bypasses Resend and `outbound_emails` audit ledger |
| **Options** | **A)** Migrate IAM to `EmailProviderRegistry` + platform sender **B)** Separate Resend API key for IAM only **C)** Keep log stub |
| **A pros/cons** | + Unified audit/delivery; + truthful status — − touches IAM flows |
| **B pros/cons** | + Blast separation — − dual stack remains; + ops complexity |
| **C pros/cons** | + No work — − false delivery status (unacceptable) |
| **Security** | A/B enable real delivery verification; C retains EMI-SEC-001/002 |
| **Billing** | Neutral |
| **Cross-workstream** | Users & Invites (EMI-WS-003) |
| **Recommended** | **A** |
| **Rationale** | Single product email architecture |
| **Blocking** | **BLOCKING** for production IAM email claims |
| **Depends on** | EMI-OD-009 (optional), EMI-OD-003 (sender capacity) |

## EMI-OD-002 — Platform vs organization sender for SaaS billing email

| Field | Value |
|-------|-------|
| **Title** | SaaS billing email sender identity |
| **Evidence** | `billing-email-sender.service.ts` L116–118 platform `fromEmail` |
| **Problem** | Tenant billing mail never uses org custom domain |
| **Options** | **A)** Platform-only **B)** Org custom domain for billing **C)** Per-org billing subdomain on platform root |
| **Recommended** | **A** near-term; **C** if white-label billing required |
| **Security** | B increases impersonation surface without strong entitlements |
| **Billing** | Branding vs deliverability |
| **Cross-workstream** | Billing SaaS |
| **Blocking** | **NON-BLOCKING** for EMI-P1 core |
| **Depends on** | EMI-OD-005 if B |

## EMI-OD-003 — Multi-tenant domain strategy on shared Resend team

| Field | Value |
|-------|-------|
| **Title** | Multi-tenant domain strategy (shared Resend team) |
| **Evidence** | `outbound-email-domain.service.ts` `registerDomain`; Resend docs 3 domains Free; `schema.prisma` org-scoped unique only |
| **Problem** | Provider domain cap and claim conflicts vs many orgs |
| **Options** | **A)** Free + platform sender only for most orgs **B)** Upgrade Resend plan **C)** Subdomains on SynqDrive-owned root **D)** Enterprise multi-tenant pattern |
| **Recommended** | **B + C** for production; **A** for MVP with domains disabled |
| **Security** | C reduces cross-tenant claim disputes |
| **Billing** | Plan cost vs add-on revenue |
| **Cross-workstream** | Platform ops (DNS), Billing (OD-005) |
| **Blocking** | **BLOCKING** for custom-domain add-on at scale |
| **Depends on** | Owner Resend plan policy (intent: Free until approved upgrade) |

## EMI-OD-004 — Custom domain mode failure behavior

| Field | Value |
|-------|-------|
| **Title** | CUSTOM_DOMAIN mode failure behavior |
| **Evidence** | `outbound-email-policy.service.ts` L50–59 silent platform fallback |
| **Problem** | Wrong-brand sends without operator awareness |
| **Options** | **A)** Fail closed **B)** Non-standard header **C)** Fallback + UI warning |
| **Recommended** | **A** for entitled orgs; **C** transitional |
| **Security** | A best; C acceptable with visible warning |
| **Billing** | Fail-closed may reduce sent volume (accurate) |
| **Cross-workstream** | Rental org UX |
| **Blocking** | **NON-BLOCKING** but should follow OD-005 |
| **Depends on** | EMI-OD-005, EMI-OD-003 |

## EMI-OD-005 — Organization email subscription add-on

| Field | Value |
|-------|-------|
| **Title** | Organization email subscription add-on |
| **Evidence** | No entitlement in `outbound-email`; Owner P0 intent EUR 0.00 |
| **Problem** | Any org admin can register domains without product gate |
| **Options** | **A)** Catalog feature + EUR 0 pricebook SKU **B)** Master allowlist **C)** Open to all |
| **Recommended** | **A** (matches Owner intent) |
| **Security** | A enables audit of who may send as custom domain |
| **Billing** | Requires Stripe/pricebook wiring; future monetization |
| **Cross-workstream** | Billing SaaS, Products catalog (EMI-WS-001/002) |
| **Blocking** | **BLOCKING** for commercial org email rollout |
| **Depends on** | EMI-OD-003 (capacity), catalog + billing admissions |

## EMI-OD-006 — Usage metering & quota enforcement

| Field | Value |
|-------|-------|
| **Title** | Usage metering and quota enforcement |
| **Evidence** | No per-org counters; `EMAIL_MAX_SENDS_PER_HOUR_PER_ORG` rate limit only |
| **Problem** | No billing attribution; weak platform-critical protection vs provider quotas |
| **Options** | **A)** Count `outbound_emails` **B)** Poll Resend usage API **C)** Hybrid |
| **Recommended** | **C** |
| **Security** | Prevents org starving shared quota |
| **Billing** | Enables future usage-based pricing |
| **Cross-workstream** | Billing, Platform Admin dashboards |
| **Blocking** | **NON-BLOCKING** for minimal P1 |
| **Depends on** | EMI-OD-005 for paid tiers |

## EMI-OD-007 — Suppression scope

| Field | Value |
|-------|-------|
| **Title** | Bounce/complaint suppression scope |
| **Evidence** | `resend-webhook.service.ts` billing-only suppression |
| **Problem** | Rental/payment recipients lack symmetric block list |
| **Options** | **A)** Global per-org suppression **B)** Per-channel **C)** Billing-only |
| **Recommended** | **A** |
| **Security** | Reduces repeat bounces and reputation harm |
| **Billing** | Neutral |
| **Cross-workstream** | Payments, Rental outbound |
| **Blocking** | **NON-BLOCKING** but high deliverability value |
| **Depends on** | Prefer after EMI-OD-001 for single ledger |

## EMI-OD-008 — Master Email Infrastructure Management Center scope

| Field | Value |
|-------|-------|
| **Title** | Master Email Infrastructure Management Center scope |
| **Evidence** | `UX_COVERAGE_AUDIT.md`; unwired `BillingResendTab.tsx` |
| **Problem** | Fragmented Master operational visibility |
| **Options** | **A)** Extend platform-integrations hub **B)** New dedicated view **C)** Minimal deep links |
| **Recommended** | **A** + wire billing delivery tabs |
| **Security** | Centralizes privileged delivery ops under Master MFA surfaces |
| **Billing** | Surfaces failed SaaS email deliveries |
| **Cross-workstream** | Platform Admin, Master FEUX (EMI-WS-004/005) |
| **Blocking** | **BLOCKING** for operational EMC goal |
| **Depends on** | EMI-OD-001 for honest IAM metrics (optional display) |

## EMI-OD-009 — API key permission model

| Field | Value |
|-------|-------|
| **Title** | Resend API key permission model |
| **Evidence** | Single `RESEND_API_KEY` env; Resend docs full vs sending-only |
| **Problem** | Full-access key leakage exposes domain admin |
| **Options** | **A)** Single full-access **B)** Split domain-admin vs send keys **C)** Per-org domain-scoped keys |
| **Recommended** | **B** |
| **Security** | Reduces blast radius |
| **Billing** | Neutral |
| **Cross-workstream** | DSRG deploy secrets |
| **Blocking** | **NON-BLOCKING** |
| **Depends on** | EMI-OD-003 |

## EMI-OD-010 — Marketing vs transactional classification

| Field | Value |
|-------|-------|
| **Title** | Marketing vs transactional email classification |
| **Evidence** | Notifications use email channel; Resend AUP distinction |
| **Problem** | Risk of mixing marketing into EMI transactional stack |
| **Options** | **A)** Transactional-only in EMI **B)** Add marketing later |
| **Recommended** | **A** |
| **Security/compliance** | Consent and AUP alignment |
| **Billing** | Marketing may need separate metering |
| **Cross-workstream** | Notifications, Communication |
| **Blocking** | **NON-BLOCKING** but should be decided early |
| **Depends on** | None |
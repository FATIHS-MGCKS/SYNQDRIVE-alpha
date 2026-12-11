# EMI — Findings Register (P0)

| ID | Severity | Category | Finding | Evidence | P1 action |
|----|----------|----------|---------|----------|-----------|
| EMI-F-001 | HIGH | Architecture | IAM mail not on Resend | transactional-mail.service.ts | Unify dispatch |
| EMI-F-002 | HIGH | Reliability | Invite outbox completes on fallback | invite-email-delivery.service.ts:110 | Fail closed |
| EMI-F-003 | MEDIUM | Product | No email add-on entitlement | No catalog feature grep | Wire billing add-on EUR 0 |
| EMI-F-004 | MEDIUM | Provider | Free plan 3-domain cap vs multi-tenant | Resend docs | OD on scale |
| EMI-F-005 | MEDIUM | Security | Silent custom-domain fallback | outbound-email-policy.service.ts:50 | Policy + UI |
| EMI-F-006 | MEDIUM | Security | No global domain lock | schema unique per org | Master workflow |
| EMI-F-007 | MEDIUM | Deliverability | Partial bounce suppression | resend-webhook.service.ts | Extend suppression |
| EMI-F-008 | MEDIUM | UX | Billing resend tab unwired | BillingResendTab.tsx | Mount under email hub |
| EMI-F-009 | LOW | i18n | Master email UX not 9-locale | Frontend discovery | i18n P1 |
| EMI-F-010 | LOW | Data | Payment email types unused | Prisma enum vs code | Implement or remove enum |
| EMI-F-011 | LOW | Ops | Env.example missing INVITE/PAYMENT email vars | .env.example vs code | Document |
| EMI-F-012 | INFO | Registry | Module NOT_STARTED vs code | Registry row | Fixed in P0 → AUDIT_IN_PROGRESS |
| EMI-F-013 | INFO | Docs | Flat OUTBOUND_EMAIL memo | architecture/OUTBOUND_EMAIL_2026-07-10.md | Pointer to authority |
| EMI-F-014 | UNVERIFIED | Runtime | Owner Master test email success | Owner report | Production read-only sample in P1 |

## Root-cause overlaps (IDs preserved)

| Cluster ID | Root cause | Member findings | Member security |
|------------|------------|-----------------|---------------|
| RC-IAM-DUAL-STACK | IAM uses non-sending `TransactionalMailService` outside Resend/outbound ledger | EMI-F-001, EMI-F-002 | EMI-SEC-001, EMI-SEC-002 |
| RC-DOMAIN-NAMESPACE | Shared Resend team + per-org DB domain rows without global lock; provider quota/claim | EMI-F-004, EMI-F-006 | EMI-SEC-004, EMI-SEC-005 |
| RC-SENDER-POLICY | CUSTOM_DOMAIN mode without verified active domain falls back to platform From | EMI-F-005 | EMI-SEC-003 |
| RC-SUPPRESSION-PARTIAL | Webhook bounce/complaint suppression only for `BILLING_EMAIL` | EMI-F-007 | EMI-SEC-006 |
| RC-PRODUCT-GATE | No entitlement / add-on before org domain features | EMI-F-003 | — |
| RC-MASTER-UX-FRAGMENT | Operational email tooling not unified in Master hub | EMI-F-008 | — |

## Positive observations

- Structured `outbound_emails` ledger with idempotency key per org
- Svix webhook verification in production path
- Org-scoped controllers and domain service checks
- Characterization tests for outbound infrastructure
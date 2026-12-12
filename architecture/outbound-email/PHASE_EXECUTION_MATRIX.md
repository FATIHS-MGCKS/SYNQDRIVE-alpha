# EMI — Phase execution matrix (P3–P8)

Subphase IDs use **`EMI-P{n}-S{m}`**. **Responsible:** EMI Coordinator unless noted. **Merge eligibility** assumes Owner Plan Admission + per-phase merge authorization.

## EMI-P3 — Canonical email core and security

| Subphase | Objective | Entry | Exit | Key deliverables | Tests | Owner escalation |
|----------|-----------|-------|------|------------------|-------|------------------|
| **P3-S1** | Dispatch façade + producer port | Plan admission; P0 baseline on `main` | Single dispatch entry; characterization tests | `OutboundEmailDispatchService` (or extend existing), port interfaces | outbound-email unit + contract | — |
| **P3-S2** | Platform vs org sender authority | P3-S1 | Policy service refactored; platform/org separation tests | `OutboundEmailPolicyService` fail-closed hooks (not full CUSTOM_DOMAIN until P4) | policy characterization | OD-004 interpretation |
| **P3-S3** | IAM transport migration | P3-S1; **IAM workstream read** | No `TransactionalMailService` success-without-send; invite/reset on ledger | Remove parallel stack; invite outbox fix | IAM + invite integration | EMI-WS-003 |
| **P3-S4** | Ledger truth + idempotency | P3-S1 | States `QUEUED`→`SENT`/`FAILED`; no false complete | OutboundEmail + events; concurrency locks | idempotency + concurrency tests | — |
| **P3-S5** | Retries + recovery semantics | P3-S4 | Bounded retries; revalidate hooks | Worker policies | failure/retry tests | — |
| **P3-S6** | Credential + audit hardening | P3-S1 | No credential DTOs; audit events for privileged ops | Guards; logs redaction | security characterization | OD-009 |

**Forbidden paths:** IAM business rules in Rental; new Resend client outside registry.

## EMI-P4 — Custom domain lifecycle

| Subphase | Objective | Entry | Exit | Key deliverables | Tests |
|----------|-----------|-------|------|------------------|-------|
| **P4-S1** | Global domain claim model | P3-S2; schema review | `GlobalEmailDomainClaim` (or equivalent) + migrations | Prisma migration | uniqueness + cross-tenant negative |
| **P4-S2** | Domain registration + DNS | **P6-S1** entitlement gate; P4-S1 | Register/verify/activate/revoke flows | `OrgEmailDomain` service extensions | domain lifecycle integration |
| **P4-S3** | CUSTOM_DOMAIN fail-closed send | P4-S2; P3-S2 | No silent platform fallback | Policy + queue hold | OA-05 scenarios |
| **P4-S4** | Capacity admission (Free tier) | P4-S1; provider matrix | Admission when at 3-domain cap | Admin visibility + org error surfaces | capacity exhaustion test |
| **P4-S5** | Reconciliation jobs | P4-S2 | Provider vs DB drift detection | Reconcile worker (read-only repair paths) | reconciliation tests |

**Provider mutations:** P4-S2+ require **`PROVIDER_VALIDATION_EXECUTION_PLAN`** Owner authorization gate.

## EMI-P5 — Templates, producers, delivery lifecycle

| Subphase | Objective | Entry | Exit |
|----------|-----------|-------|------|
| **P5-S1** | Producer inventory + OD-010 classification | P3-S1 | Registry; remove/align dead enums (EMI-F-010) |
| **P5-S2** | Booking/invoice/payment producers | P3-S4; entitlement hooks | Wired to dispatch port |
| **P5-S3** | Webhooks: Svix, dedupe, ordering | P3 ledger | Full event types on ledger |
| **P5-S4** | IAM email completion | **P3-S3** | Invite/reset templates on canonical path |
| **P5-S5** | Suppression authority | P5-S3 | Generalized suppression (OD-007) |
| **P5-S6** | Billing SaaS consumer alignment | P5-S1 | Platform sender only for billing mail |

## EMI-P6 — Usage, quotas, entitlements, billing

| Subphase | Objective | Entry | Exit |
|----------|-----------|-------|------|
| **P6-S1** | **Catalog + Pricebook add-on (EUR 0)** | **Owner B params** or Billing admission; OD-005 | SKU/feature in catalog + pricebook; no duplicate row |
| **P6-S2** | Entitlement guards | P6-S1 | `ProductLicenseGuard` / feature gate on domain APIs |
| **P6-S3** | Usage accounting | P3-S4 | Org-attributed counts |
| **P6-S4** | Quota reservation (atomic) | P6-S3 | Daily/monthly + IAM reserve |
| **P6-S5** | Provider reconciliation | P6-S4; provider API support | Hybrid metering per OD-006 |
| **P6-S6** | Exhaustion + suspension behavior | P6-S4 | Fail-closed sends; admin alerts |

**Commercial gate:** P6-S1 blocks P4-S2 until SKU/slug Owner approval recorded.

## EMI-P7 — Master Admin and Organization UI

| Subphase | Objective | Entry | Exit |
|----------|-----------|-------|------|
| **P7-S1** | Master EMC shell (Integrations → Email → Resend) | P3-S6; FEUX read | Route + section scaffold; no API key UI |
| **P7-S2** | Master operational panels | P4–P6 APIs stable | Domains, queue, usage, suppression, audit |
| **P7-S3** | Reconcile BillingResendTab / PlatformEmailSettings | P7-S1; OD-008 | Single hub; deprecate duplicates |
| **P7-S4** | CC Email channel write surface | P6-S2; Rental FEUX | Full parity inventory vs `EmailVersandTab` |
| **P7-S5** | Signature migration UX | P7-S4 | Writes `signatureHtml` only |
| **P7-S6** | Legacy redirect + flag `ORG_EMAIL_CC_CANONICAL` | P7-S4 parity tests | `email-versand` redirect; menu cleanup |
| **P7-S7** | 9-locale i18n | P7-S4 | All new keys in 9 locales |

## EMI-P8 — Integrated certification and controlled release

| Subphase | Objective | Entry | Exit |
|----------|-----------|-------|------|
| **P8-S1** | Requirement traceability closure evidence | P3–P7 merged to integration branch | Matrix shows tested/certified per finding |
| **P8-S2** | Security + concurrency suite | P8-S1 | Negative tests pass |
| **P8-S3** | Playwright MA + CC acceptance | P7 complete | OA-* + MA-* from `ACCEPTANCE_REQUIREMENTS.md` |
| **P8-S4** | Provider validation (authorized) | Owner provider gate | V-TEST evidence recorded |
| **P8-S5** | Migration + rollback drill | P8-S1 | Documented rollback on flags |
| **P8-S6** | Implementation certification report | CI terminal on cert branch | **Not** production deploy |

## Documentation obligations (every implementation PR)

Per [`AGENTS.md`](../../AGENTS.md) and Coordinator §22: update module authority change ledger, append platform `PROGRESS_LEDGER.md`, preserve evidence, run `validate-module-registry.sh` when registry facts change.
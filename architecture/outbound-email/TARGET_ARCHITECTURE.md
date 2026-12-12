# EMI — Target Architecture (P1)

**Status:** Target documentation — `AUDIT_IN_PROGRESS` (not `AUTHORITY_ACTIVE`).  
**Approved decisions:** `DECISION_REGISTER.md` (10/10 Owner approved).  
**Current state baseline:** `CURRENT_STATE.md` (P0).

## 1. Canonical authority

| Layer | Owner |
|-------|--------|
| **Dispatch & ledger** | `backend/src/modules/outbound-email/` + `EmailProviderRegistry` |
| **IAM transactional** | Same authority after EMI-OD-001 (no `TransactionalMailService` parallel stack) |
| **Billing SaaS email** | Billing event consumers → Outbound Email (platform sender only) |
| **Rental/payment/invoice/booking** | Existing modules → Outbound Email (org policy when entitled) |
| **Platform sender DB** | `PlatformEmailSettings` + env fallbacks |
| **Org sender DB** | `OrgEmailSettings`, `OrgEmailDomain` |
| **Entitlement** | Product Catalog + Billing (add-on SKU) — gates domain features |
| **Metering/quota** | New EMI quota service (logical) under Outbound Email boundary |
| **Suppression** | Canonical suppression store + webhook ingestion |
| **Master EMC UX** | Master FEUX under `platform-integrations` (`integrationId=email`) |
| **Org email UX** | Communication Center Channels → Email (retire `email-versand` tab) |

## 2. Platform vs organization communication

| Class | Sender | Entitlement | Examples |
|-------|--------|-------------|----------|
| **Platform** | Platform identity | None (always on) | IAM invite/reset, SaaS billing, platform notifications |
| **Organization** | Org domain or platform default per policy | Org Email add-on for custom domain ops | Booking PDFs, rental invoices, payment mails |

**EMI-OD-002:** Never mix SaaS billing From with org rental From on the same message class.

## 3. Domain model (target additions)

Existing: `PlatformEmailSettings`, `OrgEmailSettings`, `OrgEmailDomain`, `OutboundEmail`, events, attachments, `BillingEmailSuppression`.

**Add (P2+ implementation):**

| Concept | Purpose |
|---------|---------|
| `GlobalEmailDomainClaim` (or equivalent) | Global uniqueness + capacity admission (OD-003) |
| `OrgEmailQuotaReservation` | Atomic quota checks (OD-006) |
| `EmailRecipientSuppression` | Generalized suppression (OD-007) |
| `OrgEmailUsageDaily/Monthly` | Org-attributed counts (OD-006) |
| IAM mail in `OutboundEmail` | `sourceType` values for invite/reset (OD-001) |

## 4. Sender identity resolution (target)

1. **Platform messages:** `PlatformEmailSettingsService.getResolvedDefaults()` only.  
2. **Org messages:** `OutboundEmailPolicyService` with **fail-closed** `CUSTOM_DOMAIN` (OD-004) — no silent platform fallback.  
3. **SaaS billing:** platform sender always.  
4. **Rental payment/invoice:** org policy when `CUSTOM_DOMAIN` active + entitled; else `SYNQDRIVE_DEFAULT` platform-backed org mode.

## 5. Email state machine (logical)

`DRAFT` (internal) → `QUEUED` → `SENDING` → `SENT` | `FAILED` | `SENT_SIMULATED`  
Webhook events: `DELIVERED`, `BOUNCED`, `COMPLAINED`, `DEFERRED`, etc. on `OutboundEmailEvent`.  
**Provider acceptance** (API 200 + id) ≠ **delivery** (webhook).

Ambiguous provider responses: retry with same idempotency key within 24h; otherwise explicit `FAILED` + operator visibility.

## 6. Producer integration contract

All producers call a single **dispatch port** (facade over outbound-email):

- Structured input: `organizationId?`, `sourceType`, recipients, template id or composed body, attachments, correlation ids  
- Mandatory: idempotency key scope, entitlement check hook, quota reservation hook, suppression check  
- **Producer admission:** enum registry aligned with EMI-OD-010 (transactional only)

## 7. Queue and retry

- Retain BullMQ for payment/notification where today  
- IAM: migrate to outbound ledger + worker policy (OD-001)  
- Retries: bounded, exponential, **revalidate** entitlement/sender/suppression/message validity (OD-004)  
- Fail-closed queue hold when domain invalid or quota exhausted

## 8. Credential protection (OD-009)

Single `RESEND_API_KEY` in server env; optional future split behind registry interface. Zero credential fields in Master/Org APIs and DTOs.

## 9. Migration / compatibility

See `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md`. Signature: canonical `OrgEmailSettings.signatureHtml`; migrate `Organization.emailSignature` → html field where primary empty; read fallback until deprecation window ends.

## 10. Controlled release

Feature flags: entitlement gate, fail-closed policy, EMC sections, CC consolidation — enable per-environment with rollback to current routes until parity tests pass.
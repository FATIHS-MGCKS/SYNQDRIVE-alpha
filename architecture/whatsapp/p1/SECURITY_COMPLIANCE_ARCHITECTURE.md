# WBI P1 — Security and Compliance Architecture

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — design only |
| **Implementation** | **NOT AUTHORIZED** |
| **Extends** | [`WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md`](../WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md) |
| **Engineering targets** | [`architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — not certification claims |
| **Production baseline** | **NOT_STARTED** (P0) |

## 1. Purpose

Consolidate **threat model**, **GDPR role model**, **kill switches**, and **target controls** for WhatsApp infrastructure, closing P0 gaps into an implementable P1+ security architecture without claiming ISO certification or legal sign-off.

## 2. Threat model (summary)

| Threat | Asset | Current P0 | Target control (P1+) |
|--------|-------|------------|----------------------|
| **T1** Forged webhook | Ingest pipeline | HMAC + verify token | Central gateway (OD-WBI-006); single verify contract per Meta docs |
| **T2** Cross-tenant routing | Messages, PII | `phone_number_id` ambiguity (P0-004/009) | **Globally unique** active `phone_number_id`; quarantine unknown IDs |
| **T3** Token theft | WABA tokens, app secret | Env + DB verify token plaintext (P0-020) | KMS/secret store; rotate; per-org custody model (OD-WBI-003) |
| **T4** Privilege escalation | Operator APIs | JWT + permissions | Entitlement + RBAC; split connect vs inbox (P0-022/023) |
| **T5** Data exfil via webhook payload store | Full JSON in `WhatsAppWebhookEvent` | Retention undefined (P0-031) | Owner retention schedule + purge jobs |
| **T6** Automation abuse | Auto-reply | Regex sensitive flags | Policy fail-closed; default automation **OFF** (OD-WBI-004) |
| **T7** Denial of service | Public webhook | Rate limit **UNVERIFIED** at edge | WAF/rate limits + idempotent fast ACK after durable write |
| **T8** LLM prompt injection (future) | AI suggestion path | No LLM today | Future `AiReplyProvider` output **always** through policy layer |
| **T9** Uncertain dispatch replay | Outbound | No reconcile job (P0-016) | Worker reconciliation + idempotent resend rules (OD-WBI-007) |

**Trust boundaries:**

```text
Internet (Meta) ──► Edge (TLS, WAF) ──► Webhook Gateway ──► Tenant router
                                                      └──► Quarantine store

Operator (Clerk JWT) ──► API ──► Org scope + entitlement + RBAC ──► WBI services

Workers (internal) ──► Queue ──► Provider (Graph TLS) ──► Meta
```

## 3. GDPR / privacy role model

| Role | Entity | Notes |
|------|--------|-------|
| **Controller** | SynqDrive customer (organization) | Operational messaging to their end customers/drivers |
| **Processor** | SynqDrive platform | Processing on behalf of org per DPA |
| **Sub-processor** | Meta (WhatsApp Cloud API) | Message content, metadata, US processing — **Owner legal review** for SCCs/DPA |

### 3.1 Data categories

| Data | Lawful basis (indicative) | Target minimization |
|------|---------------------------|---------------------|
| Message body | Contract / legitimate interest + consent where required | `contentPurgedAt` schedule; limit webhook payload retention |
| Phone numbers | Contract | Tenant-scoped; erasure orchestration **required** (P0 gap HIGH) |
| Consent records | Legal obligation / consent | Immutable audit trail |
| AI/suggestion records | Legitimate interest | Rule-based today; purge with conversation erasure |

### 3.2 Data subject rights (target)

| Right | P0 | P1 target |
|-------|-----|-----------|
| Erasure | **MISSING** orchestration | Cross-table workflow: messages, webhooks, consent, suggestions, CC projection refs |
| Export | Partial | Package per org+phone thread |
| Restriction | Not documented | Map to entitlement suspension modes ([`BILLING_USAGE_CONTRACT.md`](BILLING_USAGE_CONTRACT.md)) |

Sensitive intents (LEGAL/GDPR regex flags): **human handover** remains mandatory before any automated reply (current **KEEP**).

## 4. Kill switches and fail-closed gates

| Switch | Scope | Effect |
|--------|-------|--------|
| **Global simulate** | Platform env | Blocks simulate inbound only today; target: document clearly + optional hard disable outbound in simulate tenants |
| **`addon.whatsapp` off** | Org | Block sends/config; inbound quarantine policy per Owner commercial decision |
| **`automatedReplyMode=OFF`** | Org | No auto-send; optional skip suggestion persistence (open question) |
| **Webhook gateway quarantine** | Platform | Unknown `phone_number_id` → no tenant attach |
| **Provider disconnect** | Org | Fail closed outbound; inbound may still persist for reconciliation |
| **Communication projection off** | Org/feature flag | WBI native persistence remains source for WA channel; CC optional |
| **Worker drain** | Platform ops | Stop dispatch; complete in-flight reconcile |

All switches **audit-logged** (target: extend `AuditService` coverage per P0 gap).

## 5. Control matrix (target maturity)

| Control | P0 | P1 target | Evidence class |
|---------|-----|-----------|----------------|
| Webhook HMAC | Implemented | Keep + central gateway tests | Integration mocked Meta |
| Tenant isolation | Partial defect | Unique routing + quarantine | DB constraint + tests |
| Secret storage | Plaintext verify token | Secret manager | Config audit |
| Entitlement | Missing | Runtime guard | Contract tests with Billing |
| Retention/erasure | Missing | Scheduled jobs + runbook | Compliance review gate |
| Audit trail | Partial | Send/consent/automation/webhook admin | Log schema |
| Edge rate limiting | Unverified | Infra runbook | Production read-only VPS audit |

## 6. TDDDG / cookies

Authenticated Rental/Master SPA for WA settings—no WBI-specific additional cookie layer beyond platform FEUX consent (P0: **NOT_APPLICABLE** delta).

## 7. Security workstream ordering

1. OD-WBI-006 gateway + tenant routing (blocks production Meta subscription).
2. Secret hygiene + env contract (P0-002/020).
3. Retention + erasure design (legal Owner input).
4. Entitlement enforcement with Billing (parallel).
5. Production VPS read-only verification ([`VERIFICATION_ACCEPTANCE_CONTRACT.md`](VERIFICATION_ACCEPTANCE_CONTRACT.md)).

## 8. Traceability

P0 findings 003, 004, 009, 020, 028, 030, 031 → this document. See [`FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md`](FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md).
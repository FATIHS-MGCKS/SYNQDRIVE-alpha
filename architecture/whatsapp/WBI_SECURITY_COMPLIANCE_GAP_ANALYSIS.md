# WBI — Security & Compliance Gap Analysis (P0)

**Baseline:** `a5633a649bfbe018fcb4a07a684f38c8af5daf91`  
**Production verification:** **NOT_STARTED**  
**Engineering targets:** [`architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) (not certification claims)

## GDPR / privacy

| Topic | Current implementation | Gap | Severity |
|-------|------------------------|-----|----------|
| Lawful basis / consent | `WhatsAppConsentService` opt-in/out keywords; send-time `assertCanSend` | Marketing vs transactional granularity partial; no documented DPA flow in module | MEDIUM |
| Data minimization | Message content in `WhatsAppMessage`; webhook full JSON in `WhatsAppWebhookEvent` | Retention/purge: `contentPurgedAt` exists at message level; **no** documented webhook payload retention | MEDIUM |
| Right to erasure | No WBI-specific erasure orchestration documented | Cross-table delete/export workflow **MISSING** | HIGH |
| Sensitive intents | Regex flags LEGAL/GDPR → human handover | Good fail-closed for auto-reply; document in privacy impact assessment | LOW |
| Cross-border transfers | Meta US processing | Standard Meta DPA/SCCs — **Owner legal review** outside repo | UNVERIFIED |

## Security controls

| Control | Status | Evidence / gap |
|---------|--------|----------------|
| Webhook authentication | HMAC SHA256 + verify token | Implemented (`validateSignature`) |
| TLS to Meta | HTTPS Graph | Provider fetch |
| Secret storage | Tokens in env; verify token in DB plaintext | WBI-P0-020 |
| Tenant isolation | App-layer org scoping | Webhook routing defect WBI-P0-004 |
| RBAC | JWT + permission guards on operator routes | Implemented |
| Public webhook surface | By design | Rate limiting / WAF — **UNVERIFIED** at edge |
| Audit logging | Partial `AuditService` on consent | Full message audit trail incomplete |
| Simulate inbound | Env-gated | Disabled in production config default |

## TDDDG / cookies

WhatsApp operator UI is authenticated SPA — no additional WBI-specific cookie analysis in P0.

## ISO engineering targets (informative)

| Domain | Observation |
|--------|-------------|
| A.8 asset management | Classify WA tokens as secrets; webhook tokens as credentials |
| A.12 logging | Centralize webhook processing errors + projection failures |
| A.14 secure development | Integration tests for webhook security — present |

## Recommended P1 security work (documentation only)

1. Owner-approved data retention schedule for messages + webhook payloads.
2. Unique `phone_number_id` constraint + webhook verify compatible with Meta standard.
3. Secret management upgrade (KMS/vault) for verify tokens and per-org tokens.
4. Entitlement enforcement aligned with commercial contract.
5. Production read-only VPS audit for log redaction and health endpoints.
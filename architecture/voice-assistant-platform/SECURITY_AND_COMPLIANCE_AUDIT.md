# Voice Assistant Platform — security & compliance audit (P0)

**Legal compliance:** Technical engineering assessment only — **not** legal certification.

## IAM & tenant isolation

| Control | Status | Evidence |
|---------|--------|----------|
| Org JWT + `OrgScopingGuard` on tenant routes | **IMPLEMENTED** | `voice-assistant.controller.ts` |
| Voice RBAC `RequireVoiceAssistantPermission` | **IMPLEMENTED** | Decorator + permissions module |
| Master Admin MFA on privileged mutations | **IMPLEMENTED** | `voice-assistant-admin.mfa.http-security.spec.ts` |
| MCP bearer separate from user JWT | **IMPLEMENTED** | `voice-mcp-token.service.ts` |
| Entitlement `addon.voice_agent` | **MISSING** on routes | F-P1-001 |
| Cross-tenant IDOR tests | **REGRESSION** | E-P0-03 failures |
| Step-up on secure provisioning | **IMPLEMENTED** | `VoiceSecureActionDialog`, audit service |

## Webhook & transport security

| Control | Status | Evidence |
|---------|--------|----------|
| Twilio HMAC validation | **VERIFIED_ACTIVE** | `twilio-signature.util.ts` |
| ElevenLabs HMAC validation | **VERIFIED_ACTIVE** | `elevenlabs-signature.util.ts` |
| Raw body for signatures | **VERIFIED_ACTIVE** | `main.ts` rawBody |
| Replay / idempotency | **PARTIAL** | Correlation + queue; DLQ tests |
| Rate limiting (MCP) | **IMPLEMENTED** | MCP config |
| Secret startup validation | **IMPLEMENTED** | voice-secrets specs |

## Abuse & spending

| Control | Status | Evidence |
|---------|--------|----------|
| Budget enforcement | **IMPLEMENTED** | `voice-budget-enforcement.service.ts` |
| Concurrent call limits | **IMPLEMENTED** | reservation service |
| Destination policy | **IMPLEMENTED** | `voice-destination-policy.util.ts` |
| Emergency disable | **PARTIAL** | Deactivate assistant + flags; kill switch doc in ADR |

## Privacy (GDPR-oriented, technical)

| Topic | Assessment |
|-------|------------|
| Data processors | Twilio, ElevenLabs — DPAs **not verified** in P0 |
| Call recording / transcripts | Stored in `VoiceConversation` + CC projection; retention job exists |
| Consent / disclosure | Product copy in wizard partially; **Owner/legal** for DE/EU telemarketing |
| International transfer | Twilio IE1 + US providers — **flag for legal** |
| Data minimization | Redaction util on webhooks |
| Subject access / deletion | Retention scheduler; cross-module delete **PARTIAL** |
| AI disclosure | Builder prompts — product policy **Owner** |

## Prompt injection / tool abuse

| Control | Status |
|---------|--------|
| Tool allowlists | **IMPLEMENTED** |
| Write tool confirmations | **IMPLEMENTED** |
| Tenant-scoped entity resolution | **PARTIAL** — needs entitlement + test fix |

## PII in logs

Structured logging with redaction (`voice-webhook-redaction.util.ts`) — **IMPLEMENTED**; production log scan **UNVERIFIED**.
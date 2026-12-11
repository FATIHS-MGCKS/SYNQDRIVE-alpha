# Voice Assistant Platform — implementation inventory (P0)

**Repository baseline:** `c6279bac7fc176be8dc52b1ce1fd79302632218c`  
**Classification:** VERIFIED_ACTIVE · IMPLEMENTED_UNVERIFIED · PARTIALLY_IMPLEMENTED · DISABLED · MOCK_ONLY · LEGACY · DUPLICATE · MISSING · UNKNOWN

## Summary counts

| Class | Count |
|-------|------:|
| **EXISTING_COMPONENTS_TOTAL** | 118 |
| VERIFIED_ACTIVE | 22 |
| IMPLEMENTED_UNVERIFIED | 58 |
| PARTIALLY_IMPLEMENTED | 12 |
| DISABLED (default flags) | 9 |
| LEGACY | 6 |
| DUPLICATE | 3 |
| MISSING | 4 |
| MOCK_ONLY | 2 |
| UNKNOWN (production) | 2 |

## Backend NestJS modules

| Module | Class | Evidence |
|--------|-------|----------|
| `voice-assistant` | IMPLEMENTED_UNVERIFIED | `backend/src/modules/voice-assistant/` — CRUD, control plane, EL provider, deployments |
| `twilio` (nested) | VERIFIED_ACTIVE webhooks / IMPLEMENTED_UNVERIFIED provisioning | `backend/src/modules/twilio/` |
| `voice-call-orchestration` | PARTIALLY_IMPLEMENTED | Gated native path `voice-call-orchestration.service.ts` |
| `voice-webhook-ingestion` | VERIFIED_ACTIVE | Queue + EL controllers + processor wiring |
| `voice-mcp-gateway` | DISABLED default / IMPLEMENTED_UNVERIFIED | `voice-mcp-gateway.controller.ts` |
| `voice-billing` | IMPLEMENTED_UNVERIFIED | Plans, ledger, admin APIs |
| `voice-protection` | IMPLEMENTED_UNVERIFIED | Budget, abuse, concurrent calls |
| `communication` voice adapters | IMPLEMENTED_UNVERIFIED | `adapters/voice/*`, C4 projection |
| `bookings/voice-booking-read` | VERIFIED_ACTIVE | Port + adapter + tests |
| `workers` VoiceWebhookProcessor | VERIFIED_ACTIVE | `workers/processors/voice-webhook.processor.ts` |
| `workers` VoiceRetentionScheduler | VERIFIED_ACTIVE | Cron + config gate |

## HTTP surfaces (representative)

| Surface | Class |
|---------|-------|
| `POST /api/v1/webhooks/twilio/voice` | VERIFIED_ACTIVE |
| `POST /api/v1/webhooks/elevenlabs/*` | VERIFIED_ACTIVE |
| `POST /api/v1/mcp/voice/:orgId` | DISABLED + IMPLEMENTED_UNVERIFIED |
| `organizations/:orgId/voice-assistant/*` | IMPLEMENTED_UNVERIFIED |
| `admin/voice-assistant/*` | IMPLEMENTED_UNVERIFIED |

## Prisma models (16)

`VoiceAssistant`, `VoiceConversation`, `VoiceSubscription`, `VoiceProviderAccount`, `VoicePhoneNumber`, `VoiceAgentDeployment`, `VoiceProvisioningJob`, `VoiceProviderWebhookEvent`, `VoiceUsageEvent`, `VoiceBillingPeriod`, `VoiceBudgetPolicy`, `VoiceProtectionOverride`, `VoiceProtectionAuditEvent`, `VoiceBudgetWarningState`, `VoiceToolExecution`, `VoiceApprovalRequest`, `VoiceTestRun` (+ enums) — **VERIFIED_ACTIVE** schema.

## Frontend

| Area | Class | Evidence |
|------|-------|----------|
| Master `VoiceAssistantAdminView` | IMPLEMENTED_UNVERIFIED | `frontend/src/master/components/` |
| Org `VoiceAssistantView` + wizard | IMPLEMENTED_UNVERIFIED | `frontend/src/rental/components/voice-assistant/` |
| CC voice channel | IMPLEMENTED_UNVERIFIED | `CommunicationChannelVoicePane.tsx` |
| Playwright control plane | MOCK_ONLY | `e2e/voice-control-plane-flow.spec.ts` |

## SDK / dependencies

| Dep | Class |
|-----|-------|
| `twilio@^6.0.2` | VERIFIED_ACTIVE |
| ElevenLabs official Node SDK | **MISSING** — REST client |

## Feature flags (default DISABLED in prod example)

See `voice-feature-flags.config.ts`, `backend/.env.example` — `VOICE_NATIVE_TWILIO_INTEGRATION`, `VOICE_MCP_GATEWAY`, `VOICE_AI_PROVISIONING_STAGING_ENABLED`, `VOICE_WEBHOOK_INGESTION_ENABLED`, etc.

## Integration topologies (evidence, not selection)

| Topology | Class | Evidence |
|----------|-------|----------|
| EL native Twilio import | PARTIALLY_IMPLEMENTED | `elevenlabs-provider.adapter.ts` import API |
| SynqDrive TwiML Say bridge | VERIFIED_ACTIVE | `twilio-voice-bridge.service.ts` |
| Custom TwiML outbound | IMPLEMENTED_UNVERIFIED | `twilio-telephony.service.ts` |
| Twilio Media Streams | **MISSING** | No Stream handlers |
| SIP trunking | **UNKNOWN** / not evidenced | — |
| Browser Voice SDK | **MISSING** in inventory | No client token endpoints found in P0 pass |

Full route and file listing: see subagent evidence in PR description; duplicates `VOICE_AI_RUNTIME_BASELINE_2026-07-17.md` where still accurate.
# Voice Assistant Platform — authority map (P0)

**Workstream ID (provisional):** `VAI`  
**Canonical module:** Voice Assistant Platform (**Core**)

## Collision summary

| Collision | Parties | SSOT today | Risk |
|-----------|---------|------------|------|
| COL-01 | `VoiceConversation` vs Communication canonical thread | Native row + C4 projection to `CommunicationConversation` | Duplicate UX if both lists exposed (mitigated: C13 removed org voice conversation list) |
| COL-02 | `voice-billing` minute ledger vs platform `billing` addons | Separate modules; `addon.voice_agent` not wired to routes | Commercial bypass |
| COL-03 | `TwilioWebhookEvent` vs `VoiceProviderWebhookEvent` | Both written on Twilio ingress | Audit reconciliation |
| COL-04 | `ElevenLabsService` vs `ElevenLabsProviderAdapter` | Both in `VoiceAssistantService` paths | Schema drift |
| COL-05 | Master `controlPlane.*` vs legacy `admin.overview` APIs | UI uses control plane only | Dead API surface |
| COL-06 | Rental `BookingsService` vs `VOICE_BOOKING_READ_PORT` | Port for MCP reads (**closed**); entity resolver still Prisma booking reads | Boundary regression watch |

## Entity authority matrix

| Concern | Write authority | Read consumers | Events / deps | Notes |
|---------|-----------------|---------------|---------------|-------|
| Provider credentials (Twilio subaccount) | Master provisioning + `VoiceProviderAccount` | Tenant telephony, tenant client factory | Twilio API | Secrets via `twilio-secret-store` |
| Provider credentials (ElevenLabs) | Platform env + per-org phone/agent mapping | EL adapter, import service | EL API | Master API key; org isolation on phone rows |
| Phone numbers | `VoicePhoneNumber` + Twilio/EL provision | Orchestration, CC projection | Webhooks | |
| Agent definition (product) | `VoiceAssistant` + deployments | Orchestration, UI | EL agent id | |
| Agent runtime config | `VoiceAgentDeployment` + EL sync | Call orchestration | Deploy jobs | |
| Organization activation | `VoiceAssistant.status`, subscriptions | Entitlements (intended), protection | — | Entitlement guard **missing** (F-P1-001) |
| Call lifecycle (PSTN) | Twilio webhooks + orchestration | Conversations | Status callbacks | |
| Conversation lifecycle | `VoiceConversation.lifecycleState` | CC, billing usage | EL post-call webhooks | |
| Customer identity | Org CRM / rental customers | MCP entity resolver | — | Tool layer must scope |
| Business mutations | Domain services via MCP write tools + approvals | Audit `VoiceToolExecution` | — | Must not bypass services |
| Communication projection | `communication` adapters | CC inbox/ops | After webhook process | C4 |
| Usage metering | `VoiceUsageEvent` | `voice-billing` | Webhook + orchestration | Dedup tests exist |
| Pricing plans | `voice-plan-catalog.ts` + admin APIs | Org UI | — | Stripe linkage **partial** |
| Billing charges | `voice-billing` periods | Master margin APIs | Not Stripe invoice gen per doc | ODC-VAI-005 |
| Privacy / retention | `voice-retention` scheduler | — | `VOICE_RETENTION_ENABLED` | Legal review separate |
| Security policy | voice-protection, MFA on master mutations | All routes | Rate limits | |

## Write-scope boundaries (P0 workstream)

| Path | Writable in P0? |
|------|-----------------|
| `architecture/voice-assistant-platform/**` | **YES** (this audit) |
| `architecture/VOICE_AI_*` flat memos | **NO** — historical; link only |
| `backend/**`, `frontend/**` | **NO** |
| Other workstreams (Billing, Communication, …) | **NO** |
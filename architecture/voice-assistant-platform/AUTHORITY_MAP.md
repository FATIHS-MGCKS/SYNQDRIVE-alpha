# Voice Assistant Platform — authority map (P0)

**Workstream ID (provisional):** `VAI`  
**Canonical module:** Voice Assistant Platform (**Core**)

## Collision summary (reconciled — seal 2026-12-11)

| ID | Parties | SSOT implementation | Write paths | Impact | Findings | Owner decision |
|----|---------|----------------------|-------------|--------|----------|----------------|
| COL-01 | `VoiceConversation` vs CC thread | Native row authoritative; C4 projection read model | Webhook → lifecycle → projection | Low UX if dual lists (mitigated C13) | — | None — monitor |
| COL-02 | `voice-billing` vs platform `billing` addon | **Split:** SKU in billing; minutes in voice-billing | Separate controllers | Commercial bypass / confusion | F-P1-001, F-P2-009 | ODC-VAI-003, ODC-VAI-COM-* |
| COL-03 | `TwilioWebhookEvent` vs unified webhook event | Twilio always logs legacy; unified when ingestion **on** | `twilio-webhook.service.ts` | Duplicate audit rows | F-P2-001, F-P0-003 | Consolidate in P1 |
| COL-04 | `ElevenLabsService` vs `ElevenLabsProviderAdapter` | Adapter intended SSOT; legacy service still injected | Assistant + admin paths | Drift | F-P2-002 | Deprecate legacy |
| COL-05 | `controlPlane.*` vs `admin.overview` | Control plane SSOT for UI | Master admin HTTP | Dead routes | F-P3-004 | Remove or document |
| COL-06 | `BookingsService` vs `VOICE_BOOKING_READ_PORT` | Port for MCP (**closed** V-P0-03); resolver uses Prisma | MCP tools | Regression risk | — | Watch entity resolver |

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
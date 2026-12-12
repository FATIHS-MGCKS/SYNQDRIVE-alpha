# Voice Assistant Platform — provider capability matrix (P0)

**Purpose:** Map official provider capabilities to repository implementation. **No target topology selected.**

## Twilio (Voice)

| Capability | Official support | SYNQDRIVE implementation | Class |
|------------|------------------|---------------------------|-------|
| Subaccounts | Yes | `twilio-tenant-provisioning.service.ts` | IMPLEMENTED_UNVERIFIED |
| API Keys + Auth Token webhooks | Yes | `twilio.config.ts`, signature util | VERIFIED_ACTIVE |
| Phone number search/purchase | Yes | Provisioning client | IMPLEMENTED_UNVERIFIED |
| Inbound voice webhooks | Yes | `twilio-webhook.controller.ts` | VERIFIED_ACTIVE |
| Status callbacks | Yes | Same module | VERIFIED_ACTIVE |
| TwiML generation | Yes | bridge + telephony services | VERIFIED_ACTIVE |
| Media Streams (WS) | Yes | — | **MISSING** |
| Voice SDK access tokens | Yes | — | **MISSING** |
| Recording | Yes | Partial / policy in ADR | PARTIALLY_IMPLEMENTED |
| Usage records / billing API | Yes | Not deeply audited in P0 | UNKNOWN |
| IE1 region / edge | Yes | `TWILIO_REGION`, `TWILIO_EDGE` in example env | IMPLEMENTED_UNVERIFIED |
| Webhook signature behind reverse proxy | Yes | `rawBody` + validateRequest | VERIFIED_ACTIVE (see deployment config UNKNOWN) |

Refs: Twilio Voice docs (user-provided URLs).

## ElevenLabs (Eleven Agents / ConvAI)

| Capability | Official support | SYNQDRIVE implementation | Class |
|------------|------------------|---------------------------|-------|
| Agent CRUD | Yes | `elevenlabs-provider.adapter.ts` | IMPLEMENTED_UNVERIFIED |
| Twilio number import | Yes | `importTwilioPhoneNumber` | IMPLEMENTED_UNVERIFIED |
| Post-call webhooks | Yes | `elevenlabs-webhook.controller.ts` | VERIFIED_ACTIVE |
| Conversation webhooks | Yes | Same | VERIFIED_ACTIVE |
| Knowledge / tools / MCP | Yes | Agent config builder + MCP gateway | PARTIALLY_IMPLEMENTED |
| Multilingual voices | Yes | Org UI voice selector | IMPLEMENTED_UNVERIFIED |
| React SDK / WS client | Yes | Not used server-side; org test center uses API | PARTIALLY_IMPLEMENTED |
| Workspace multi-tenant | Platform | Single platform API key + org row isolation | IMPLEMENTED_UNVERIFIED |

Refs: ElevenLabs Agents docs (user-provided URLs).

## Twilio ↔ ElevenLabs coupling options

| Option | Evidence in repo | Routing owner | Complexity |
|--------|------------------|---------------|------------|
| **A — EL native Twilio import** | Import service + adapter | EL owns call after PSTN → EL | Low app routing; EL dependency |
| **B — SynqDrive TwiML bridge** | `twilio-voice-bridge` | SynqDrive generates TwiML | Legacy / fallback |
| **C — Register call API (EL)** | Referenced in ADR/docs | Mixed | PARTIALLY_IMPLEMENTED |
| **D — Media Streams orchestration** | No code | Would be SynqDrive | **MISSING** |

**P1 preparation:** Document options A–D with failure modes in ODC-VAI-001; P0 does not choose.
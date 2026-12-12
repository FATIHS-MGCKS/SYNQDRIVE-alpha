# VAI P2 — Provider integration plan (Twilio + ElevenLabs)

**F_PLUS_CONDITIONAL_TOPOLOGY_PRESERVED=YES** · **PROVIDER_INTEGRATION_PLAN_COMPLETE=YES**

## Modules (existing)

`twilio`, `voice-webhook-ingestion`, `voice-assistant/elevenlabs-provider`, `voice-call-orchestration`, communication voice adapters.

## Contracts

| Area | Phase | Notes |
|------|-------|-------|
| Credential lifecycle | B-02, B-04 | Secrets via platform secret store; MFA for Master mutations |
| Webhooks Twilio/EL | B-01 | `webhooks/twilio`, `webhooks/elevenlabs`; queue `voice.webhook.process` |
| Number inventory | B-05 | Per-number routing owner field; import via EL-Twilio import admin API |
| Agent templates/deploy | B-02, C-02 | `agent-deployment` module |
| Capability discovery | B-02 | Dynamic voice/language lists (ODC-VAI-008); verify at RO-VAI-03 |
| Health + drift | I-03,H-04 | Reconciliation jobs |

## F+ topology rules (ODC-VAI-001)

- Prefer EL-native path when evidenced per number.
- Legacy TwiML bridge **replaced** (**B-03**); no simultaneous processing.
- Migration: staging certification → per-number cutover → rollback drill (**B-05, J-03**).
- **No** live provisioning or topology activation in plan prep; **OWNER** for S5/S7 class operations.

## Gaps (P0 inventory)

Media Streams, SIP, browser SDK — **not planned** unless Owner amends ODC-001 / resolves F-P2-004.
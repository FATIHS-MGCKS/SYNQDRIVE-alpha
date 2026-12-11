# Voice Assistant Platform — decision register (P0)

Append-only. P0 records **existing** binding decisions and **P1 Owner Decision candidates** — no new Owner Decisions in P0.

## Recorded historical decisions (repository)

| ID | Status | Summary | Authority |
|----|--------|---------|-----------|
| OD-VAI-ADR-0B | **BINDING (architecture)** | Native ElevenLabs–Twilio path, MCP gateway, subaccounts, webhook ingestion — gated by flags | `VOICE_AI_PRODUCTION_ARCHITECTURE_ADR_2026-07-17.md` |
| OD-VAI-CC-C13 | **BINDING (UI)** | Org conversations canonical in Communication Center; legacy `ai-voice-assistant` redirected | `COMMUNICATION_CENTER_C7/C8/C9` implementations |
| OD-VAI-CORE-OWNER | **BINDING (domain)** | Voice Assistant Platform = **Core** (2026-11-19) | POST_P6 boundary owner classification |
| OD-VAI-BOOKING-PORT | **IMPLEMENTED** | MCP booking reads via `VOICE_BOOKING_READ_PORT`, not `BookingsService` in Core | POST-P6-BOUNDARY-PR3 |

## P1 Owner Decision candidates (not decided in P0)

| Candidate ID | Topic | Why Owner |
|--------------|-------|-----------|
| ODC-VAI-001 | **Target telephony topology** | Competing paths: EL native Twilio import vs SynqDrive TwiML bridge vs future Media Streams — cost, isolation, failover differ |
| ODC-VAI-002 | **Production activation gate** | When to arm `VOICE_*` flags on production; single-org canary vs master switch |
| ODC-VAI-003 | **Entitlement model** | Wire `addon.voice_agent` at HTTP boundary vs RBAC-only (`RequireVoiceAssistantPermission`) |
| ODC-VAI-004 | **Master Admin product shape** | Enterprise Voice Infrastructure Control Center vs current ops/debug tables |
| ODC-VAI-005 | **Billing reconciliation** | Stripe subscription vs `voice-billing` minute ledger authority for commercial truth |
| ODC-VAI-006 | **Recording/transcript retention** | GDPR consent, retention periods, Communication Center vs native `VoiceConversation` |
| ODC-VAI-007 | **Write-tool policy** | MCP controlled writes + human approval vs read-only gateway for initial production |
| ODC-VAI-008 | **i18n policy for Master control plane** | German-only hardcoded UI vs 9-locale `master.voice.*` packs |
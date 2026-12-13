# VAI P2 — API, event and tool contracts (implementation plan)

Summarizes contracts to implement per phase (no runtime change in plan prep).

## HTTP APIs (extend existing)

- Org: `organizations/:orgId/voice-assistant/*` — entitlement on all mutating routes (**A-01**).
- Master: `admin/voice-assistant/control-plane/*` — MFA step-up for secrets (**C-02**).
- Billing: `organizations/:orgId/voice-assistant/billing/*` — read through Billing SSOT (**D-01**).

## Events / webhooks

- Inbound: Twilio voice/status, ElevenLabs post-call — unified ingest pipeline (**B-01**).
- Internal: BullMQ `voice.webhook.process` — idempotent by event id (**B-01,I-02**).
- Outbound audit: `VoiceProtectionAuditEvent`, tool execution records (**G-01,F**).

## Tool contracts

See [`MCP_AND_TOOL_GATEWAY_PLAN.md`](MCP_AND_TOOL_GATEWAY_PLAN.md). Version tools with `tool_contract_version` in deployment manifest (**F-01**).
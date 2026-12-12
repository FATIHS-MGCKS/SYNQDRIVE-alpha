# VAI P1 — Target authority map (proposal)

**Not binding** until Owner decisions + P1 final architecture admission.

| Domain | Target canonical authority | Read | Write | Notes |
|--------|---------------------------|------|-------|-------|
| Voice runtime conversation | `VoiceConversation` + lifecycle service | Org APIs, CC projection | Webhook pipeline only | COL-01 proposal |
| CC operational thread | Communication Center | Inbox UI | CC services | Projection consumer |
| Commercial entitlement | Platform Billing + Pricebook | All voice gates | Master Admin via Pricebook UI | COL-02; not voice-billing SKU alone |
| Usage metering | `voice-billing` usage ledger | Billing reconciliation | Webhook/post-call processors | Align minutes with Stripe (ODC-VAI-005) |
| Twilio resources | Twilio integration + CP repository | Master, provision jobs | Provision jobs (idempotent) | DEFERRAL-03 for live inventory |
| ElevenLabs agents | ElevenLabs ProviderAdapter | Org deploy read | Deploy jobs + EL API | COL-04 retire legacy service |
| Webhook audit | **Unified** webhook event store (target) | Ops, diagnostics | Ingest only | COL-03 consolidate |
| Master Voice UX | Master Voice Control Center | MASTER_ADMIN | Control-plane APIs | ODC-VAI-004 |
| Org Voice UX | Organization Voice Center (guided) | ORG_ADMIN | Tenant voice APIs | No platform secrets |
| MCP tools | Voice Tool Gateway | EL agent via `/mcp/voice` | Tool executor via ports | COL-06 booking port |
| Production activation | DSRG + Owner ODC-VAI-002 | — | Feature flags | NO-GO until certification |
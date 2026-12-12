# Voice Assistant Platform — end-to-end flow audit (P0)

Steps map to repository code paths. **Production execution UNVERIFIED** unless noted.

| # | Step | Implementation status | Evidence | Gap |
|---|------|----------------------|----------|-----|
| 1 | Master Admin provider configuration | **IMPLEMENTED** | `VoiceControlPlaneAdmin*`, Twilio/EL admin controllers | UX raw/debug (F-P1-006) |
| 2 | Organization entitlement activation | **PARTIAL** | `VoiceSubscription`, billing addon mapping | No HTTP entitlement guard F-P1-001 |
| 3 | Organization onboarding | **IMPLEMENTED** | `VoiceOnboardingWizard`, readiness APIs | i18n debt |
| 4 | Phone number assignment | **IMPLEMENTED** | Telephony wizard + provisioning | Live provision gated by staging flag |
| 5 | Agent provisioning | **IMPLEMENTED** | Deployments, EL sync | Production **UNVERIFIED** |
| 6 | Agent configuration | **IMPLEMENTED** | Builder, `VoiceAgentSettings` | Dual state F-P2-005 |
| 7 | Call initiation (inbound/outbound) | **PARTIAL** | Orchestration + Twilio/EL | Native path gated; live **UNVERIFIED** |
| 8 | Tenant resolution | **IMPLEMENTED** | Org on webhooks, phone→org resolver | |
| 9 | Caller/customer resolution | **PARTIAL** | MCP entity resolver | Cross-tenant tests failing F-P1-003 |
| 10 | Conversation initialization | **IMPLEMENTED** | Lifecycle util + webhook ingest | |
| 11 | AI agent interaction | **EXTERNAL** | ElevenLabs runtime | Not in repo |
| 12 | Authorized tool execution | **IMPLEMENTED** | MCP gateway + allowlists | Flag off by default |
| 13 | Business action execution | **IMPLEMENTED** | Write tools + approvals + domain services | Rental writes audited in specs |
| 14 | Human escalation / transfer | **PARTIAL** | ADR + transfer docs | E2E **UNVERIFIED** |
| 15 | Conversation termination | **IMPLEMENTED** | Lifecycle service | |
| 16 | Transcript/metadata processing | **IMPLEMENTED** | Webhook processing, redaction util | |
| 17 | Communication Center projection | **IMPLEMENTED** | C4 adapters + ops APIs | |
| 18 | Usage metering | **IMPLEMENTED** | `VoiceUsageEvent` + ledger service | Stripe reconciliation **PARTIAL** |
| 19 | Billing reconciliation | **PARTIAL** | `voice-billing` admin margin | Platform Stripe separate |
| 20 | Audit/retention/deletion | **IMPLEMENTED** | Retention scheduler, audit services | Legal sign-off separate |

## Rental-specific flows

| Flow | Status | Evidence |
|------|--------|----------|
| Reservation / availability read via MCP | **IMPLEMENTED** | `voice-booking-read.adapter.ts` |
| Booking mutations via voice | **GATED** | Write tools + confirmations |
| Customer management | **PARTIAL** | Entity resolver reads |

## Broken / incomplete transitions

- **Flag-off → live call:** Fails closed (expected) but indistinguishable from misconfiguration in native mode.
- **Entitlement missing → API still reachable** with RBAC only (F-P1-001).
- **Conversation list:** Org must use CC, not legacy voice list (redirect OK; test drift F-P2-006).
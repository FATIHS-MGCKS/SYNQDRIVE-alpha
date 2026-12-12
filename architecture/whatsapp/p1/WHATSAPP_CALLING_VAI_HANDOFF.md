# WBI P1 — WhatsApp Calling vs Messaging & VAI Handoff

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Status** | **PROPOSED** — handoff contract only; VAI remains in P0/P1 voice workstreams |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **Capability** | CAP-32 — WhatsApp Calling (provider integration **in scope** for P1 target; distinct from ordinary messaging) |

## 1. Purpose

Clarify boundary between **WhatsApp Cloud messaging** (WBI) and **telephony / voice** (Voice Assistant Platform — VAI), and propose a optional future handoff if Owner extends click-to-call from WhatsApp threads.

**Authority references:**

- [`../WBI_AUTHORITY_BOUNDARY_MATRIX.md`](../WBI_AUTHORITY_BOUNDARY_MATRIX.md) — VAI orthogonal channel
- [`../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md`](../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md) — Calling API separate product
- [`architecture/voice-assistant-platform/`](../../voice-assistant-platform/) — VAI authority (telephony, PSTN, voice webhooks)

**P0 note:** Async webhook/replay patterns in **voice** are a **reference** for WBI (**WBI-P0-005**) — not shared runtime.

## 2. Channel ownership (binding)

| Channel | Owner authority | Transport | CC presentation |
|---------|-----------------|-----------|-----------------|
| WhatsApp **messages** (text, media, templates, flows) | **WBI** | Meta Cloud API Graph | CC WhatsApp thread |
| PSTN / SIP / Twilio **voice** | **VAI** | Twilio (prod) + voice webhook pipeline | CC Voice pane |
| WhatsApp **Calling** (Meta calling product) | **WBI** (provider events + eligibility) + **VAI** (audio session / STT-TTS) | Meta Calling API → WBI ingress → VAI handoff | CC shows call state on WhatsApp thread; audio UI via VAI/CC voice surfaces |

**Rule:** WBI **must not** implement PSTN routing, call recording, or Twilio voice webhooks under the WhatsApp module namespace.

## 3. Messaging vs calling (user-visible)

| User action | Correct surface | Wrong surface |
|-------------|-----------------|---------------|
| Reply to WhatsApp chat | CC inbox reply | Voice call panel |
| Start outbound phone call to customer | CC voice / click-to-call (VAI) | WhatsApp template send |
| View call transcript | CC voice / AI activity | WhatsApp message list |

## 4. PROPOSED handoff contract (VAI ↔ WBI)

> **Decision status: PROPOSED** — requires separate Owner admission if product prioritizes WhatsApp-initiated voice.

### 4.1 Trigger

Operator selects **Call customer** on a CC conversation where `channel=whatsapp` and `contactPhone` is E.164.

### 4.2 Preconditions

| Gate | Authority |
|------|-----------|
| `addon.voice_agent` (or successor voice entitlement) | Billing |
| Voice operational permissions | IAM (`voice-assistant.*` / `communication.*` compat) |
| `addon.whatsapp` | Billing — optional if call is channel-agnostic from CC context |
| Org voice runtime configured | VAI |

### 4.3 Handoff payload (versioned DTO — illustrative)

```json
{
  "handoffVersion": "1-proposed",
  "organizationId": "uuid",
  "communicationConversationId": "uuid",
  "contactPhoneE164": "+49...",
  "sourceChannel": "whatsapp",
  "whatsappConversationId": "uuid-optional",
  "initiatedByUserId": "uuid",
  "correlationId": "uuid"
}
```

### 4.4 Responsibilities

| Party | Action |
|-------|--------|
| **CC** | Emit handoff intent; show call state in thread sidebar (UI only) |
| **VAI** | Create outbound call leg; emit voice events to CC voice projection |
| **WBI** | **No call signaling**; may log correlation id on native row for support audit only |

### 4.5 Non-goals (PROPOSED)

- Merging WhatsApp and PSTN into one provider adapter
- WhatsApp module importing Twilio SDK
- VAI parsing Meta WhatsApp message webhooks

## 5. Shared Communication Center shell only

WBI and VAI integrate **only** through:

- CC navigation ([`NAVIGATION_URL_CONTRACT.md`](../../frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md))
- CC projection flags (`COMMUNICATION_CENTER_VOICE_PROJECTION_ENABLED` vs WhatsApp flag in `communication-projection.config.ts`)
- Separate ops services: `CommunicationWhatsAppOpsService` vs voice ops counterparts

## 6. If Owner adopts Meta WhatsApp Calling later

Separate decision record required:

- Extend **VAI** or new **Calling** submodule with explicit registry entry
- Update CAP-32 from `NOT_APPLICABLE` to owned capability
- Security review for call recording, GDPR, and cross-border routing

## 7. Traceability

| Item | Reference |
|------|-----------|
| Coverage matrix | [`../evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md`](../evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md) — WBI/VAI handoff N/A at P0 |
| Cross-workstream | [`../WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md`](../WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md) |
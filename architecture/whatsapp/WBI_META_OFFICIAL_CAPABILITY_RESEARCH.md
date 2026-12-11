# WBI — Meta Official Capability Research

| Field | Value |
|-------|-------|
| **Research date** | 2026-12-11 (execution date) |
| **Method** | Official Meta developer documentation (primary URLs below); **no** live Meta account mutations in P0 |
| **Production suitability** | **UNVERIFIED** — SynqDrive has not completed App Review / Advanced Access evidence in this repository |

**Important:** Distinguish **developer MCP tooling** (IDE/agent setup, beta) from **production runtime** customer messaging (Cloud API + webhooks).

---

## 1. WhatsApp Business Platform (Cloud API)

| Topic | Official status (per Meta docs) | SynqDrive repo alignment | Notes |
|-------|--------------------------------|--------------------------|-------|
| Cloud API | GA platform; Graph HTTP endpoints | `MetaWhatsAppCloudProvider` | Primary intended integration path |
| Graph API version | Docs reference v27.0+ in examples | `OrgWhatsAppConfig.metaApiVersion` field | Verify pinned version in ops |
| Pricing (per delivered message) | Category + market based; utility/auth volume tiers | Not metered in app | See pricing URL |
| Rate limits | Portfolio messaging limits (Oct 2025 change), 80 msg/s default throughput, pair limits | Not enforced locally beyond provider errors | |
| Service window | 24h customer care for non-template replies | Partial policy placeholder | WBI-P0-028 |

**Sources:**

- About the platform: https://developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform/
- Pricing: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
- Messaging limits changes: https://developers.facebook.com/documentation/business-messaging/whatsapp/upcoming-messaging-limits-changes

---

## 2. WhatsApp Business Management API

| Capability | Availability | SynqDrive |
|------------|--------------|-----------|
| WABA / phone number management | Official Management API surface | **Not implemented** in codebase (manual config fields only) |
| Template management on Meta | Management API + UI | **Local DB only** — WBI-P0-012 |
| Webhook subscription management | API + Embedded Signup post-flow | Manual `webhookVerifyToken` in DB |

---

## 3. Embedded Signup

| Topic | Meta documentation | SynqDrive |
|-------|-------------------|-----------|
| Embedded Signup v4 | v2/v3 deprecated Oct 15, 2026; v4 default | **MISSING** — CAP-07 |
| Returns `waba_id`, `phone_number_id`, exchangeable code | Yes | Connect DTO accepts IDs manually, no code exchange |
| WhatsApp Business App coexistence | Supported onboarding path | Not implemented |
| Account model evolution (WAAC vs Messaging account) | Beta note in docs | Document for P1 architecture; IDs backward compatible per Meta |

**Sources:**

- Overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview
- Business app users: https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users

---

## 4. Tech Provider / Solution Partner

| Program | Purpose | SynqDrive P0 |
|---------|---------|--------------|
| Meta Tech Provider / Solution Partner | Credit line, embedded onboarding at scale | **Owner decision required** — see OD-WBI-003 |
| Partner-led vs direct billing | Payment method on Messaging account | Not evidenced |

---

## 5. Message types & features

| Feature | Meta docs | Repo |
|---------|-----------|------|
| Template messages (marketing/utility/auth) | Supported | Send path exists; create/sync not via Graph |
| Interactive messages | Supported | **MISSING** parser/sender |
| Media (image/document/audio) | Supported | Image/document; audio **UNVERIFIED** |
| WhatsApp Flows | Platform feature | **MISSING** |
| WhatsApp Calling API | Separate calling product | **NOT_APPLICABLE** to WBI — VAI authority |

---

## 6. Webhooks

| Topic | Meta | SynqDrive |
|-------|------|-----------|
| `messages` + `statuses` fields | Standard | Parsed partially |
| Signature `x-hub-signature-256` | Required | Implemented |
| Verify token challenge | Standard GET | Implemented with **custom** `phone_number_id` query requirement (WBI-P0-003) |
| `account_update` (Embedded Signup) | Required for ES | Not consumed |

---

## 7. Official MCP (developer tooling)

| Server | Endpoint | Role | Production? |
|--------|----------|------|-------------|
| WhatsApp Business Tools MCP | `https://mcp.facebook.com/whatsapp_business_tools` | Agent/IDE: businesses, templates, webhooks, send | **No** — beta dev tooling |
| Meta Social Technologies MCP | `https://mcp.facebook.com/devtools` | App config, docs search | **No** |
| Meta Ads MCP | `https://mcp.facebook.com/ads` | Ads | **No** |

**Sources:**

- MCP hub: https://developers.facebook.com/documentation/mcp
- WhatsApp Business Tools MCP: https://developers.facebook.com/documentation/mcp/whatsapp-business-tools-mcp
- Announcement (2026-09-15): https://developers.facebook.com/blog/whats_app/

**P0 evaluation:** MCP may assist **operators and engineers** during P1 setup; it is **not** a substitute for tenant-scoped runtime Cloud API integration and must not become a second WhatsApp authority in product architecture.

---

## 8. Cursor integrations

No official Meta↔Cursor product integration documented beyond generic MCP client support. SynqDrive uses committed MCP templates in `.cursor/mcp.json.example` (DIMO, Resend, etc.) — **no** WhatsApp MCP in default template.

---

## 9. SDK maintenance

Meta promotes **Graph HTTP** and official docs; language SDKs exist but SynqDrive uses **direct fetch** in `MetaWhatsAppCloudProvider`. Acceptable if versioned and tested; document Graph version policy in P1.

---

## 10. Sandbox & test numbers

Meta provides developer test assets per Business Manager; **no** evidence in repository of configured sandbox numbers or automated CI against Meta sandbox — **UNVERIFIED**.

---

## 11. AI-related platform terms

Meta **Meta Business Agent** pricing/token model documented separately from classic Cloud API categories (2026 pricing docs). Future SynqDrive AI must **not** conflate Meta Business Agent with Mistral Intelligence Center; WBI stays on Cloud API + optional future **platform-owned** AI provider ports.

**Source:** https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages

---

## 12. Direct Meta vs BSP/aggregator

P0 does **not** select BSP architecture. Options for Owner:

- **A:** Direct Cloud API (current code path)
- **B:** Official Meta Tech Provider / partner stack with Embedded Signup
- **C:** Third-party BSP (Twilio, etc.) — would require new provider implementation

See [`WBI_OWNER_DECISION_CANDIDATES.md`](WBI_OWNER_DECISION_CANDIDATES.md) OD-WBI-003.
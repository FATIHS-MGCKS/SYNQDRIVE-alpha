# WBI-P1 — Meta provider contract

| Field | Value |
|-------|-------|
| **Phase** | WBI-P1 target architecture (documentation only) |
| **Extends** | [`WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md`](../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md) (P0) |
| **Binding decisions** | **OD-WBI-003** (primary), **OD-WBI-006**, **OD-WBI-007**, **OD-WBI-001** |
| **Graph API baseline** | **v21.0+** (repository default `metaApiVersion` = `v21.0`; target policy: pin and upgrade deliberately) |
| **Documentation retrieval date** | **2026-12-12** (Europe/Berlin) — URLs below are official Meta developer documentation paths cited for P1 binding |
| **Meta MCP for production** | **NOT REQUIRED** — developer tooling only (OD-WBI-003) |
| **Implementation authorized** | **NO** |

---

## 1. Provider strategy (OD-WBI-003)

| Choice | Status |
|--------|--------|
| Direct WhatsApp Business Platform **Cloud API** via Graph HTTP | **APPROVED** target |
| Business Management API for WABA/template/webhook admin | **APPROVED** readiness |
| Embedded Signup v4 + Business App Coexistence | **APPROVED** architectural coverage |
| Tech Provider / credit line qualification | **Readiness only** — no account mutation in P1 |
| Third-party BSP as primary | **NOT APPROVED** — separate Owner decision required |

SynqDrive implementation today: `MetaWhatsAppCloudProvider` direct `fetch` — acceptable if versioned and tested (per P0 research §9).

---

## 2. Graph API versioning (v21+ assumptions)

| Policy | Rule |
|--------|------|
| Minimum version | **v21.0** aligned with existing config field |
| Pinning | Production pins one version per deployment; upgrade via change record |
| Breaking changes | Follow Meta changelog; regression tests on send/webhook parse |
| URL shape | `https://graph.facebook.com/{version}/{node-id}/messages` etc. |

| Topic | v21+ assumption |
|-------|-----------------|
| Send message | `POST /{phone-number-id}/messages` |
| Media upload | Resumable upload session endpoints per Cloud API media docs |
| Template send | `type: template` with `template.name`, `language.code` |
| Mark read / typing | Optional UX; not blocking P1 architecture |

**Source (retrieved 2026-12-12):**  
https://developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform/

---

## 3. Authentication and credentials

| Secret | Custody (target) | Notes |
|--------|------------------|-------|
| System user / long-lived token | KMS or env per org/WABA — **not** plaintext in Postgres | P0 uses env `WHATSAPP_TOKEN_<ORG_ID>` |
| App secret | App-level + per-org override flags | HMAC webhooks |
| Verify token | App-level for **central** GET verify (OD-WBI-006) | Move off per-org DB plaintext (WBI-P0-020) |

| Rule | OD binding |
|------|------------|
| No shared global credential attributing inbound to arbitrary tenant | OD-WBI-006 |
| Token rotation | Supported without phone_number_id change |

---

## 4. Embedded Signup (ES)

| Topic | Meta documentation (retrieved 2026-12-12) | Target behavior |
|-------|-------------------------------------------|-----------------|
| ES v4 default | https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview | Replace manual ID paste |
| v2/v3 deprecation | Oct 15, 2026 (per Meta docs) | Plan v4 only |
| Returned assets | `waba_id`, `phone_number_id`, exchangeable code | Map to logical entities in [`LOGICAL_DOMAIN_AND_DATA_MODEL.md`](LOGICAL_DOMAIN_AND_DATA_MODEL.md) |
| Webhook `account_update` | Required for ES lifecycle | Gateway scenario S16 |

**Business App Coexistence (onboarding business app users):**  
https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users  

| Status | Notes |
|--------|-------|
| **GA path** per Meta product docs | Architectural support required |
| SynqDrive P0 | **Not implemented** (CAP-07) |

---

## 5. Tech Provider / Solution Partner (readiness only)

| Topic | Notes |
|-------|-------|
| Partner-led billing vs direct | Document in implementation phase; no P1 contracts |
| Credit line | **NOT AUTHORIZED** in P1 |
| Eligibility | **UNVERIFIED** in repository — do not claim qualification |

Cross-ref: P0 research §4; OD-WBI-003 A+B.

---

## 6. Message types and features

| Feature | Meta support | GA vs beta (doc status) | SynqDrive target |
|---------|--------------|-------------------------|------------------|
| Text | Cloud API | **GA** | Implemented |
| Template (marketing/utility/auth) | Cloud API | **GA** | Send yes; Graph template sync **future** |
| Media image/document/audio/video | Cloud API | **GA** (per media docs) | Partial in repo |
| Interactive (buttons, lists) | Cloud API | **GA** | **Missing** — parser/sender in future phase |
| Reactions | Platform | Verify version matrix at implement time | Not P1 |
| WhatsApp Flows | Flows product | **GA** for supported tenants | **Missing** |
| WhatsApp Calling API | Separate product | Distinct from Cloud messaging | **OUT OF SCOPE** — Voice authority (VAI) |

**Pricing (per delivered conversation/message rules):**  
https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing  

**Messaging limits / throughput:**  
https://developers.facebook.com/documentation/business-messaging/whatsapp/upcoming-messaging-limits-changes  

**Non-template / service window:**  
https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/non-template-messages  

---

## 7. Templates

| Operation | API surface | P0 repo | Target |
|-----------|-------------|---------|--------|
| Create/update template | Business Management API | Local DB only (WBI-P0-012) | Sync job + status webhook |
| Send template | Cloud API `messages` | Implemented | Via outbound reliability contract |
| Category changes | Meta policy | N/A | Ops monitoring |

Template quality / rejection handling: use Management API error payloads; surface to org admins in UI (future).

---

## 8. Media

| Step | Contract |
|------|----------|
| Inbound media webhook | Download via Media API with token scoped to owning WABA |
| Outbound media | Upload session → send message with `media.id` |
| Storage | Tenant-scoped blob storage; Communication attachment integration (CAP-12) |

Official media overview (retrieved 2026-12-12):  
https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media  

---

## 9. Flows

| Item | Notes |
|------|-------|
| Product | WhatsApp Flows (structured UI in chat) |
| Dependency | Flow JSON + endpoint + send `interactive` type |
| P1 | Document **interface readiness** only — no implementation authorized |

Flows documentation entry (retrieved 2026-12-12):  
https://developers.facebook.com/documentation/business-messaging/whatsapp/flows  

---

## 10. Calling

| Item | Decision |
|------|----------|
| WhatsApp Business Calling API | **Not** part of WBI messaging contract |
| Authority | Voice / VAI module |
| WBI | May share Meta app credentials at platform ops layer only — no call control in WBI |

---

## 11. Webhooks (provider side)

| Topic | Meta requirement | SynqDrive target |
|-------|------------------|------------------|
| Fields | `messages`, `statuses`, etc. | Subscribe per app |
| Signature | `X-Hub-Signature-256` | OD-WBI-006 |
| GET verify | Standard hub challenge | Central gateway — no `phone_number_id` query |
| `account_update` | ES / portfolio changes | Registry FSM updates |

Webhooks overview (retrieved 2026-12-12):  
https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks  

---

## 12. Official Meta MCP (developer tooling — NOT production)

| Server | URL | Role | Production? |
|--------|-----|------|-------------|
| MCP hub | https://developers.facebook.com/documentation/mcp | Index | **No** |
| WhatsApp Business Tools MCP | https://developers.facebook.com/documentation/mcp/whatsapp-business-tools-mcp | Templates, webhooks setup assist | **No** — beta dev tooling |
| Announcement | https://developers.facebook.com/blog/whats_app/ | Product news | N/A |

**P1 rule:** MCP may assist engineers during setup; it **must not** become a runtime messaging authority or tenant-scoped integration path (OD-WBI-003). **No MCP install** required for this documentation phase.

---

## 13. AI / Meta Business Agent vs SynqDrive

| Platform | Relationship |
|----------|--------------|
| Meta Business Agent / AI pricing | Separate commercial model (see pricing docs) |
| SynqDrive Mistral Intelligence Center | Separate workstream (OD-WBI-004) |
| WBI | Cloud API transport + deterministic policy; no conflation of naming with `WhatsAppAi*` rules |

---

## 14. BSP alternate (explicitly not selected)

| Option | Status |
|--------|--------|
| Twilio / other BSP | Would need new `WhatsAppProvider` implementation + Owner approval |

P0 option C — not approved in OD-WBI-003.

---

## 15. Capability matrix snapshot (Meta → OD)

| Meta capability | OD-WBI | Implementation phase |
|-----------------|--------|----------------------|
| Cloud send/receive | 003, 007 | Post-P1 admission |
| Central webhooks | 006 | Post-P1 admission |
| Multi-number registry | 001 | Post-P1 admission |
| ES / coexistence | 003 | Post-P1 admission |
| Flows / interactive | 003 | Later capability rows |

---

## 16. Production suitability disclaimer

Repository **has not** completed Meta App Review / Advanced Access evidence (per P0). This contract describes **intended** provider binding only.

---

## 17. Implementation authorization

| Item | Status |
|------|--------|
| Meta provider target contract | **Documented** |
| Graph calls, ES, account changes | **NOT AUTHORIZED** |
| Live Meta MCP dependency in CI/prod | **NOT REQUIRED / NOT AUTHORIZED** |
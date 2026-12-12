# WBI P1 — Templates, Media & Flows Contract

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Owner decisions** | OD-WBI-004 (manual-first sends), OD-WBI-007 (reliable outbound), OD-WBI-003 (Graph API) |
| **Implementation** | **NOT AUTHORIZED** by this document |

## 1. Purpose

Define target behavior for WhatsApp **message templates**, **media** attach/send security, and **Flows** (Meta interactive flows) API integration — grounded in P0 repo gaps.

**P0 findings:** **WBI-P0-012** (no Meta template sync), **WBI-P0-001** (weak `providerMessageId` on template path), **WBI-P0-010** (inbound media types), **WBI-P0-028** (24h window policy).

## 2. Template lifecycle

### 2.1 Current (P0)

| Stage | Behavior | Code |
|-------|----------|------|
| Draft CRUD | Local `WhatsAppTemplate` rows per org (`name` + `language`) | `whatsapp-template.service.ts` |
| Provider approval | Manual enum `WhatsAppTemplateProviderStatus` — **not** synced from Meta | Same |
| Send | `sendTemplateMessage` via Graph when policy allows | `MetaWhatsAppCloudProvider`, `whatsapp-template.service` dispatch |
| UI | `WhatsAppTemplateManager.tsx` | Org admin embedded in CC |

**Gap (P0-012):** No Graph create/submit/status polling — ops cannot self-serve Meta approval in product.

### 2.2 Target lifecycle (P1 architecture)

```mermaid
stateDiagram-v2
  [*] --> DRAFT: Org admin creates
  DRAFT --> PENDING_META: Submit to Graph
  PENDING_META --> APPROVED: Meta webhook/status poll
  PENDING_META --> REJECTED: Meta rejection + reason
  APPROVED --> DISABLED: Org disable or Meta pause
  REJECTED --> DRAFT: Edit and resubmit
```

| Step | Responsibility |
|------|----------------|
| Draft validation | WBI — variable placeholders, category (marketing/utility/auth), locale |
| Submit | WBI worker — Graph `POST /{waba-id}/message_templates` (exact path per Meta version pin `metaApiVersion`) |
| Status sync | Inbound webhook + scheduled reconciliation job (**OD-WBI-007**) |
| Send gate | `whatsapp-message-policy.service.ts` + consent flags (`WhatsAppConsent`) |
| Operator visibility | CC shows template name/status; org admin manages library |

**OD-WBI-004:** Template sends for automation require explicit org configuration; default automation **OFF**.

**Outbound evidence:** Every successful template dispatch must persist `providerMessageId` and transition `WhatsAppMessage.status` for reconciliation (**fixes P0-001**).

## 3. Media security & flows

### 3.1 Outbound media (operator → customer)

**P0 path:**

1. CC `ReplyCommand` with `attachmentId`
2. `whatsapp-communication-outbound.adapter.ts` loads `CommunicationAttachment` (tenant-scoped), reads object storage buffer
3. `MetaWhatsAppCloudProvider.uploadMedia` → `sendMediaMessage` (`image` | `document`)

**Target security controls:**

| Control | Requirement |
|---------|-------------|
| Tenant isolation | Attachment query **must** include `organizationId`; reject cross-tenant `attachmentId` |
| MIME allowlist | Align with Meta-supported types; block executables |
| Size limits | Enforce before upload to Graph; surface i18n error to operator |
| Malware scanning | Follow platform document ingestion policy where shared storage |
| URL leakage | Prefer Meta `media_id` — do not expose signed URLs to client |
| Audit | Log attachment id, sha256, sender user id, conversation id |

### 3.2 Inbound media (customer → operator)

**P0 gap P0-010:** Webhook parser partial — extend normalization for audio/video/sticker/interactive/button per Meta payloads.

**Target:**

- WBI parses → stores media reference or redacted placeholder in native ledger
- CC projection receives attachment metadata for operator download via CC attachment pipeline (not raw token URLs in UI)
- Retention: align with [`WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md`](../WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md) payload retention (**P0-031**)

### 3.3 Service window & session messages

**P0-028:** Policy service must implement Meta **24-hour customer care window** before session (non-template) sends.

| Message class | Rule |
|---------------|------|
| Template (approved) | Allowed per consent/marketing rules |
| Session text/media | Only inside care window or eligible opt-in |
| Automation | Blocked when window closed unless template |

## 4. Flows (Meta WhatsApp Flows)

**P0:** No first-party Flows endpoints in `backend/src/modules/whatsapp/`.

**P1 target (architecture only):**

| Endpoint family | Owner | Notes |
|-----------------|-------|-------|
| Flow JSON publish / deprecate | WBI admin API | Org-scoped; Graph Flows API |
| Flow token exchange (interactive messages) | WBI webhook + send | Correlates with `WhatsAppConversation` |
| Operator rendering | CC | Display flow response summaries in thread — not a separate UI |

Flows **must** respect same gates as templates: `addon.whatsapp`, consent, automation policy (**OD-WBI-004**).

## 5. API surface split (target)

| Consumer | Templates list / draft | Send template | Media reply |
|----------|------------------------|---------------|-------------|
| CC operator | Via `CommunicationWhatsAppOpsService` | Via CC reply + policy | Via `ReplyCommand` |
| Org admin API | `organizations/:orgId/whatsapp/templates/*` | Admin test send (guarded) | Discouraged — use CC |
| Legacy HTTP | Deprecated compat | Deprecated | Deprecated |

## 6. Testing & certification hooks

Before production template sync:

- Contract tests against Meta sandbox WABA
- Idempotent webhook handling for template status events
- i18n for template rejection reasons (9 locales)

## 7. Traceability

| Item | Reference |
|------|-----------|
| Findings | WBI-P0-012, 001, 010, 028, 015 |
| Capabilities | CAP-23, CAP-24, CAP-25, CAP-42 |
| Provider | `backend/src/modules/whatsapp/providers/meta-whatsapp-cloud.provider.ts` |
| CC outbound | `backend/src/modules/communication/reply/adapters/whatsapp-communication-outbound.adapter.ts` |
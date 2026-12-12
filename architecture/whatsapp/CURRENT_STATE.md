# WhatsApp Business — Current State (WBI-P0)

**Audit baseline:** `a5633a649bfbe018fcb4a07a684f38c8af5daf91`  
**Verification:** Repository evidence **REPO_VERIFIED**; Production **NOT_STARTED**

## 1. Product shape (as implemented)

SynqDrive ships a **Core** WhatsApp module (`backend/src/modules/whatsapp/`) integrated with **Communication Center** via projection adapters and operator APIs. Rental exposes **no standalone WhatsApp product page**; legacy `?view=whatsapp-business` redirects into Communication Center (channels / inbox / settings).

**Outbound path:** Org config + env-resolved Meta token → `MetaWhatsAppCloudProvider` (Graph `v`-prefixed API) → `WhatsAppMessage` rows → optional Communication projection.

**Inbound path:** Public webhook `POST /api/v1/webhooks/whatsapp` → HMAC validation → idempotent `WhatsAppWebhookEvent` ledger → conversation/message persistence → consent keywords → optional rule-based auto-reply (`WhatsAppAiRouterService`, **no external LLM**).

## 2. Meta provider

| Item | State |
|------|--------|
| Provider | `MetaWhatsAppCloudProvider` (`meta_cloud_api`, `isStub: false`) |
| Send text / template / media | Implemented (`backend/src/modules/whatsapp/providers/meta-whatsapp-cloud.provider.ts`) |
| Webhook parse | Text, image, document, delivery statuses — partial type coverage |
| Template management on Meta | **Not implemented** — local DB drafts + manual `providerStatus` |
| Credentials | **Not in DB** — `WHATSAPP_TOKEN_<ORG_ID>`, `WHATSAPP_APP_SECRET_<ORG_ID>`, or global `WHATSAPP_CLOUD_*` when boolean flags set |

## 3. Persistence (`schema.prisma`)

| Model | Tenant scope | Notes |
|-------|--------------|-------|
| `OrgWhatsAppConfig` | 1:1 `organizationId` | Meta IDs, webhook verify token in DB, AI/automation flags |
| `WhatsAppConversation` | `organizationId` + unique phone per org | Optional `phoneNumberId` on conversation |
| `WhatsAppMessage` | `organizationId` | Global unique `providerMessageId`, dispatch lifecycle |
| `WhatsAppWebhookEvent` | Optional `organizationId` | Global unique `externalEventId`; full payload JSON |
| `WhatsAppConsent` | Per org + phone | Opt-in/out, transactional/marketing flags |
| `WhatsAppTemplate` | Per org name+language | Draft/approval enums; not synced from Meta API |
| `WhatsAppAiSuggestion` | Per org | Audit of rule-based router decisions |

## 4. IAM / RBAC

- **WhatsApp REST** (`organizations/:orgId/whatsapp/*`): `OrgScopingGuard` + `PermissionsGuard`; mostly `@RequireCommunicationPermission` (read/write/manage); connect/disconnect uses `data-authorization:manage`.
- **Canonical Communication APIs** preferred for inbox/reply; legacy WhatsApp HTTP marked deprecated compatibility.
- **Webhook**: public; signature + verify token only (`auth.guard.ts` public path list).

## 5. Billing / entitlements

- Catalog addon `WHATSAPP` → feature key `addon.whatsapp` in entitlement resolver (`entitlement-resolver.service.ts`).
- **No** runtime enforcement on WhatsApp or Communication send/config routes in P0 audit (**GAP**).

## 6. “AI” in WhatsApp (naming vs reality)

- **No** Mistral, OpenAI, or DIMO `ChatService` in module tree.
- **Rule-based** pipeline: regex intent → deterministic tools → template strings → `WhatsAppMessagePolicyService` / `OrgWhatsAppConfig.aiMode`.
- See [`research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md`](research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md).

## 7. Communication Center boundary

- Canonical conversations: `backend/src/modules/communication/`.
- WhatsApp projection: `MetaWhatsAppCommunicationAdapter`, `WhatsAppCommunicationProjectionIntegration` — **off by default** until `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED` (or global communication projection flag).
- WhatsApp-specific operator ops: `CommunicationWhatsAppOpsService` delegates to `WhatsAppService` for AI suggestion, templates list, quick actions.

## 8. Frontend (Rental)

- Admin: `WhatsAppBusinessSettings`, wizard, templates, KPIs — embedded under CC **Channels** and **Settings**.
- Operational messaging: **Communication Center inbox only**.
- i18n: rich `whatsapp.*` dictionaries for **de/en** largely **orphaned**; active CC strings partially covered via `communication.*` gap packs; **tr** weak.

## 9. POST-P6 boundary (still binding)

| Consumer | Booking data via |
|----------|------------------|
| `WhatsAppAiContextService`, `WhatsAppConversationContextService`, `WhatsAppAiToolsService`, `WhatsAppBookingReminderService` | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` (not `BookingsService`) |

## 10. Known high-impact gaps (P0 summary)

See [`WBI_P0_FINDINGS_REGISTER.md`](WBI_P0_FINDINGS_REGISTER.md). Examples:

- Webhook GET verify may require non-standard `phone_number_id` query param.
- `phone_number_id` not unique per org in DB → ambiguous routing risk.
- `addon.whatsapp` not enforced on channel APIs.
- No Embedded Signup / OAuth onboarding; manual env secrets.
- No async worker pipeline for WhatsApp dispatch or webhook replay.
- Template outbound sometimes omits `providerMessageId` persistence.

## 11. Production

**NOT_STARTED** — no VPS read in P0. Health backlog metrics exist under Communication operational health config for unprocessed webhook events.
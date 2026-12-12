# WBI — Capability Coverage Matrix (CURRENT vs REQUIRED)

**Audit date:** 2026-12-11  
**Baseline SHA:** `a5633a649bfbe018fcb4a07a684f38c8af5daf91`

## Summary counts

| Status | Count |
|--------|------:|
| **IMPLEMENTED** | 11 |
| **PARTIAL** | 21 |
| **MISSING** | 9 |
| **DEFECTIVE** | 3 |
| **LEGACY** | 2 |
| **UNVERIFIED** | 2 |
| **NOT_APPLICABLE** | 2 |
| **Total capabilities** | **50** |

**Classification legend:** File existence alone does **not** mark IMPLEMENTED. Production suitability **UNVERIFIED** in P0.

| ID | Capability | Required (Owner) | Current | Status | Primary evidence |
|----|------------|------------------|---------|--------|------------------|
| CAP-01 | Platform-level Meta app / WABA administration | Yes | No Master Admin UI; env-level simulate indicator only | PARTIAL | `frontend/src/master/` grep; `platform-integrations.service.ts` |
| CAP-02 | Organization-level WhatsApp admin UI | Yes | Embedded in Communication Center channels/settings | PARTIAL | `WhatsAppBusinessSettings.tsx`, `CommunicationChannelsPane.tsx` |
| CAP-03 | Tenant-owned credential model | Yes | Per-org env tokens + config flags | PARTIAL | `whatsapp-provider.service.ts` |
| CAP-04 | Platform-managed shared credential model | Optional | Global `WHATSAPP_CLOUD_*` fallback | DEFECTIVE | `whatsapp.config.ts`; WBI-P0-019 tenancy blur risk |
| CAP-05 | Multiple numbers per org | Yes | Single `OrgWhatsAppConfig` per org | MISSING | `schema.prisma` |
| CAP-06 | Account / WABA lifecycle (create, disconnect) | Yes | connect/disconnect API; no Meta OAuth | PARTIAL | `whatsapp.service.ts`, `connect-whatsapp.dto.ts` |
| CAP-07 | Self-service Embedded Signup onboarding | Yes | Not implemented | MISSING | No embedded signup code; Meta docs only |
| CAP-08 | Self-service offboarding | Yes | disconnect API | PARTIAL | `whatsapp.service.ts` |
| CAP-09 | Tenant isolation — data rows | Yes | `organizationId` on core tables | IMPLEMENTED | `schema.prisma`, `whatsapp-org-scope.spec.ts` |
| CAP-10 | Tenant isolation — credentials | Yes | Env per org; global fallback risk | DEFECTIVE | WBI-P0-019 |
| CAP-11 | Tenant isolation — webhook routing | Yes | `phone_number_id` non-unique | DEFECTIVE | WBI-P0-004 |
| CAP-12 | Tenant isolation — media blobs | Yes | Communication attachment ingest | PARTIAL | `whatsapp-webhook.service.ts` |
| CAP-13 | RBAC on operator APIs | Yes | `communication:*` + org scoping | IMPLEMENTED | `whatsapp.controller.ts`, Communication controllers |
| CAP-14 | Commercial add-on enforcement (`addon.whatsapp`) | Yes | Resolver only | MISSING | `entitlement-resolver.service.ts` |
| CAP-15 | Inbound customer messages | Yes | Webhook + simulation | IMPLEMENTED | `whatsapp-webhook.service.ts` |
| CAP-16 | Outbound agent text (24h window) | Yes | Policy + consent + provider | IMPLEMENTED | `whatsapp.service.ts` |
| CAP-17 | Outbound template messages | Yes | Local templates + provider send | PARTIAL | No Meta template sync (WBI-P0-012) |
| CAP-18 | Delivery status updates | Yes | Status webhooks parsed | PARTIAL | Missing `providerMessageId` on some outbound (WBI-P0-001) |
| CAP-19 | Read receipts | Yes | Status `read` parsed; markRead unused | PARTIAL | `meta-whatsapp-cloud.provider.ts` |
| CAP-20 | Unified Inbox (Communication Center) | Yes | Projection feature-flagged | PARTIAL | `communication-projection.config.ts` |
| CAP-21 | Conversation assignment / ownership | Yes | `assignedTo`, status enums | PARTIAL | Schema + limited UI |
| CAP-22 | Human-operated messaging | Yes | CC reply + legacy HTTP shim | IMPLEMENTED | `CommunicationReplyService` |
| CAP-23 | Rule-based automations without AI | Yes | Reminders + hooks façade unwired | PARTIAL | `WhatsAppAutomationHooksService` |
| CAP-24 | Regex/rule “AI” auto-reply modes | Optional | `WhatsAppAiRouterService` (no LLM) | PARTIAL | `whatsapp-ai-router.service.ts` |
| CAP-25 | AI-disabled operational independence | Yes | Possible with `aiMode=OFF`; auto-reply still invoked | PARTIAL | `whatsapp-webhook.service.ts` |
| CAP-26 | Message templates (org CRUD drafts) | Yes | DB templates | IMPLEMENTED | `whatsapp-template.service.ts` |
| CAP-27 | Meta template approval workflow | Yes | Manual status fields | PARTIAL | No Graph API |
| CAP-28 | WhatsApp Flows | Optional future | Not implemented | MISSING | Meta research doc |
| CAP-29 | Interactive messages (buttons/lists) | Yes | Not in provider parse/send | MISSING | `meta-whatsapp-cloud.provider.ts` |
| CAP-30 | Attachments (image/document) | Yes | Inbound download + outbound media | IMPLEMENTED | Provider media methods |
| CAP-31 | Voice notes | Yes | Not explicitly handled | UNVERIFIED | Parser gap |
| CAP-32 | WhatsApp Calling | Optional (VAI) | Not in WBI module | NOT_APPLICABLE | `architecture/voice-assistant-platform/` |
| CAP-33 | Consent / opt-out enforcement | Yes | `WhatsAppConsentService` | IMPLEMENTED | `whatsapp-consent.service.ts` |
| CAP-34 | Messaging policy (window, sensitive intents) | Yes | `WhatsAppMessagePolicyService`; service window partial | PARTIAL | WBI-P0-028 |
| CAP-35 | Proactive booking/reminder messages | Yes | HTTP-triggered reminder service | PARTIAL | No scheduler |
| CAP-36 | Usage metering for billing | Yes | Not implemented | MISSING | Billing module grep |
| CAP-37 | Audit trail for sends/consent/AI suggestions | Yes | `AuditService` + `WhatsAppAiSuggestion` | PARTIAL | Varies by path |
| CAP-38 | Observability / health dashboards | Yes | Communication operational health backlog | PARTIAL | `communication-operational-health.*` |
| CAP-39 | Webhook signature verification | Yes | HMAC SHA256 | IMPLEMENTED | `validateSignature` |
| CAP-40 | Webhook idempotency / replay protection | Yes | Event ledger + message dedupe | PARTIAL | No operator replay (WBI-P0-013) |
| CAP-41 | Async dispatch / retry pipeline | Yes | None for WhatsApp | MISSING | WBI-P0-005 |
| CAP-42 | Provider-neutral future AI interface | Yes | No formal port to future AI authority | MISSING | Decoupling analysis |
| CAP-43 | Booking operational facts without Rental DI | Yes | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` | IMPLEMENTED | Port + adapter |
| CAP-44 | Document bundle views without Rental DI | Yes | `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT` | IMPLEMENTED | AI/context/reminder services |
| CAP-45 | Legacy `organizations/.../whatsapp` HTTP | Transitional | Deprecated compatibility layer | LEGACY | `whatsapp-legacy-http-compatibility.service.ts` |
| CAP-46 | Legacy `?view=whatsapp-business` URL | Transitional | Redirect to Communication Center | LEGACY | `legacy-communication-navigation.ts` |
| CAP-47 | Sandbox / test number (Meta) | Dev | Local simulate + env flag | UNVERIFIED | No Meta sandbox evidence in repo |
| CAP-48 | Production Meta App Review / Advanced Access | Production gate | Not evidenced in repo | NOT_APPLICABLE | P0 — no live Meta audit |
| CAP-49 | Central Meta webhook ingress gateway | Yes | Per-org verify + ambiguous routing | MISSING | OD-WBI-006; WBI-P0-003 |
| CAP-50 | Outbound dispatch reconciliation & uncertain state | Yes | No automated reconcile job | PARTIAL | OD-WBI-007; WBI-P0-016 |

## Traceability

Each capability row maps to **current repository state** only. Approved Owner decisions in [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md) define **target** requirements — they do **not** upgrade status to IMPLEMENTED. See [`evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md`](evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md).
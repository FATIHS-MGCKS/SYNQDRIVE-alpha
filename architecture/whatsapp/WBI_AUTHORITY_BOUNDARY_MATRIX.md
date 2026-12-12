# WBI — Authority Boundary Matrix

**Audit date:** 2026-12-11

| Authority | Registry status | WBI relationship | WBI owns | WBI must not own | Integration pattern |
|-----------|-----------------|------------------|----------|------------------|---------------------|
| **WhatsApp Business (WBI)** | `AUDIT_IN_PROGRESS` | Self | Meta Cloud provider, native WA tables, webhooks, consent, templates (local), rule-based router, org WA config APIs | Canonical inbox, Mistral/LLM, billing meters, voice PSTN, email | Adapters **to** Communication; ports **from** Rental booking reads |
| **Communication Center** | `AUDIT_IN_PROGRESS` | Consumer + projection host | `CommunicationConversation`, reply, attachments, omnichannel inbox UI | Meta webhook signature, Graph tokens | `MetaWhatsAppCommunicationAdapter`, `CommunicationWhatsAppOpsService` delegates to WBI |
| **Voice Assistant Platform (VAI)** | varies | Orthogonal channel | Telephony, voice intents, CC voice pane | WhatsApp messaging or WABA | Shared CC shell navigation only |
| **AI Platform** | varies | **Out of scope** | Fleet/internal AI, tools catalog | WhatsApp `aiMode`, per-thread suggestions | Must not duplicate; future AI consumes communication interfaces |
| **EMI (outbound email)** | varies | Parallel channel | Resend/email | WhatsApp | CC Channels email pane only |
| **Billing / Pricebook** | `AUTHORITY_ACTIVE` (in progress P7) | Entitlement source | `addon.whatsapp` catalog key | Message delivery | Enforcement point **TBD** (Owner) |
| **Users / IAM** | `AUTHORITY_ACTIVE` | Guard provider | `communication:*`, `data-authorization:*` roles | Channel-specific duplicate permissions | `RequireCommunicationPermission` |
| **Organizations / tenancy** | Core | Scope root | `organizationId` on all WA entities | Per-tenant webhook endpoints | Org scoping guards |
| **Vehicle intelligence (damages)** | Core | Read consumer | — | Damage workflows | `DamagesService.findActive` in context/tools |
| **Rental bookings** | Rental | Port provider | Booking operational read adapter | WhatsApp module importing `BookingsService` | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` |
| **Documents** | Shared | Port consumer | — | Bundle service in WA module | `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT` |
| **Coordinator governance** | ACTIVE V1 | Process | P0 audit execution | Product semantics | This WBI-P0 workstream |

## Producer / consumer summary

```mermaid
flowchart LR
  Meta[Meta Cloud API] --> WBI[WhatsApp module]
  WBI --> CC[Communication Center]
  Rental[Rental booking read port] --> WBI
  DocPort[Document bundle port] --> WBI
  WBI --> UI[CC embedded WhatsApp admin UI]
  Billing[Billing addon.whatsapp] -.->|enforcement TBD| WBI
  FutureAI[Future AI authority] -.->|optional ports| WBI
  VAI[VAI telephony] --- CC
```

## Verified boundary tests (repo)

| Contract | Evidence |
|----------|----------|
| No `BookingsService` in `whatsapp/` | Grep / POST-P6 port migration |
| Communication avoids direct bundle service for WA paths | `core-booking-document-bundle-view.consumers.spec.ts` pattern |
| Webhook public, user APIs guarded | `iam-endpoint-enforcement-triage.security.spec.ts` |
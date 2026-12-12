# WBI P1 — AI Decoupling and Future AI Boundary

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — target architecture (documentation only) |
| **Implementation** | **NOT AUTHORIZED** by this artifact |
| **Predecessor** | [`research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md`](../research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md) |
| **Owner binding** | OD-WBI-004 — [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |

## 1. Purpose

Define how WhatsApp **must** remain operable with **no external LLM** (no Mistral, no OpenAI, no DIMO `ChatService` as sender), how the current **16 structural “AI” couplings** are disposed in target design, and how a **future Core AI authority** may consume WhatsApp **only through explicit consumer ports**—never by re-implementing messaging inside AI modules.

**Non-goal:** Implementing, calling, or documenting Mistral (or any LLM SDK) inside WBI or `backend/src/modules/whatsapp/`.

## 2. Current-state fact (P0 baseline)

Inbound automation today is **rule-based**:

```text
webhook → matcher/consent → optional router → regex intent → domain read “tools”
        → template reply builder → message policy → optional auto-send
```

External LLM coupling in `whatsapp/` tree: **none** (P0 repo-verified).

## 3. Disposition legend

| Verdict | P1 target meaning |
|---------|-------------------|
| **KEEP** | Remains on the non-AI critical path; may rename for clarity only. |
| **REMEDIATE** | Refactor naming, policy split, or consolidation—still zero LLM in WBI. |
| **DECOUPLE** | Non-AI callers must not depend on `WhatsAppAi*` module graph. |
| **MIGRATE_TO_FUTURE_AI_AUTHORITY** | Optional NLU/generation hooks owned by **future** AI workstream. |
| **DEPRECATE** | Transitional HTTP/surface; timeline in [`MIGRATION_CUTOVER_STRATEGY.md`](MIGRATION_CUTOVER_STRATEGY.md). |
| **KEEP (PORT)** | Boundary pattern unchanged; extend via port contract only. |

## 4. Sixteen coupling dispositions (binding target)

| # | Component | Current role | Verdict | Target owner / shape |
|---|-----------|--------------|---------|----------------------|
| 4.1 | `WhatsAppAiRouterService` | Rule-based suggest/auto orchestration | **REMEDIATE** + **MIGRATE_TO_FUTURE_AI_AUTHORITY** (optional stages) | Rename to **RuleBasedSuggestionOrchestrator** (or equivalent); inject **NOOP** `AiIntentProvider` / `AiReplyProvider`; never host LLM HTTP here. |
| 4.2 | `WhatsAppAiContextService` | Snapshot for router/tools | **REMEDIATE** | Merge into **WhatsAppOperationalContextLoader** shared with operator context; extend port for active-booking resolution—no “Ai” in name. |
| 4.3 | `WhatsAppAiToolsService` | Deterministic domain reads/formatters | **DECOUPLE** + optional **MIGRATE_TO_FUTURE_AI_AUTHORITY** (tool catalog registration) | **WhatsAppDomainReadService** consumed by quick actions, reminders, router, and future AI MCP/tools. |
| 4.4 | `buildSuggestedReply` (`whatsapp-ai-reply.builder`) | German template strings | **KEEP** + **MIGRATE_TO_FUTURE_AI_AUTHORITY** (optional generative step) | Default path forever available; sensitive intents remain rule-forced / policy-blocked. |
| 4.5 | `classifyWhatsAppIntent` | Regex NLU | **KEEP** + **MIGRATE_TO_FUTURE_AI_AUTHORITY** (optional classifier) | **Regex remains fallback anchor** when provider absent or low confidence. |
| 4.6 | `WhatsAppConversationContextService` | Operator drawer DTO | **KEEP** | **REMEDIATE** sub-item: dedupe `prisma.booking` with matcher via port. |
| 4.7 | `WhatsAppAutomationHooksService` | Reminder façade | **KEEP** | Wire to workflows when admitted; independent of AI. |
| 4.8 | `WhatsAppBookingReminderService` | Proactive transactional sends | **KEEP** | **REMEDIATE**: consistent port usage; trim unused VI injects if confirmed dead. |
| 4.9 | `WhatsAppConsentService` | Opt-in/out, send gates | **KEEP** | Applies to **all** outbound including any future AI-generated text. |
| 4.10 | `WhatsAppMessagePolicyService` | Window, template rules, automation policy | **REMEDIATE** | Split **channel policy** vs **automated reply policy**; `aiMode` → `automatedReplyMode` in future schema migration (outside P1 code). |
| 4.11 | `WhatsAppTemplateService` | Templates + provider send | **KEEP** | Primary non-AI outbound outside 24h window. |
| 4.12 | `WhatsAppWebhookService` | Ingest + optional auto-reply trigger | **KEEP** + **REMEDIATE** | Document automation hook; `automatedReplyMode=OFF` must not auto-send (router may still skip early). |
| 4.13 | `WhatsAppConversationMatcherService` | Phone/customer/booking match | **REMEDIATE** + **KEEP** behavior | Port-backed booking IDs; no duplicate Prisma booking queries. |
| 4.14 | `WhatsAppQuickActionsService` | Operator actions | **DECOUPLE** | Use domain read helpers + conversation ops service; **not** `WhatsAppAi*` graph. Blast radius: `CommunicationQuickActionExecutorService`. |
| 4.15 | Legacy HTTP compatibility | Deprecated REST shim | **DEPRECATE** | Retain until CC clients migrate; `getAiSuggestion` optional. |
| 4.16 | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` | Core→Rental read seam | **KEEP (PORT)** | Future AI reads booking facts **through this port**—no bypass. |

Supporting hub **`WhatsAppService`**: **REMEDIATE** — document `automatedReplyMode=OFF` as supported production mode; operator-triggered suggest remains explicit.

## 5. Future AI consumer interfaces (WBI exposes; AI implements)

WBI **defines ports only** in target architecture. Default production binding: **in-process NOOP** adapters.

| Interface | Direction | Responsibility |
|-----------|-----------|----------------|
| `AiIntentProvider` | AI → WBI contract | Optional intent + confidence + flags; router **falls back** to regex. |
| `AiReplyProvider` | AI → WBI contract | Optional draft reply text; **must** pass `WhatsAppMessagePolicyService` + consent unchanged. |
| `WhatsAppAutomationContextPort` | WBI → AI (read) | Narrow snapshot: conversation id, org id, sanitized last messages, operational context refs—not raw webhook payload dump. |
| `WhatsAppDomainReadPort` | Shared | Same capabilities as today’s tool switchboard; registered for future agent tools **outside** `whatsapp-ai-*` files. |

**Prohibited:** AI authority calling Meta Graph for send; all sends remain **WBI/provider** after policy.

## 6. Target runtime shape (no Mistral in WBI)

```text
                    Meta webhook / CC operator UI
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
 Webhook ingest      Template/reminder services    Human reply (CC)
        │                     │                     │
        ▼                     └──────────┬──────────┘
 Matcher (port-backed)                   │
        ▼                                 ▼
 Consent + channel policy ◄───────────────┘
        │
        ▼ (config-gated only)
 RuleBasedSuggestionOrchestrator
        ├── RegexIntentClassifier (KEEP)
        ├── WhatsAppDomainReadService (DECOUPLED)
        └── TemplateReplyBuilder (KEEP)

 Future Core AI authority (separate workstream / separate module):
        └── AiIntentProvider / AiReplyProvider (NOOP default; never required)
```

## 7. Communication Center alignment

- Quick actions and human review transitions **DECOUPLE** from `WhatsAppAi*` before product “AI” rename/marketing.
- CC remains **canonical inbox**; suggestion APIs are **optional** operator features, not channel liveness requirements ([`CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md)).

## 8. Verification hooks (pointer)

Structural guards retained/enhanced per [`VERIFICATION_ACCEPTANCE_CONTRACT.md`](VERIFICATION_ACCEPTANCE_CONTRACT.md): no `ChatService` in router graph; booking operational port tests; org scope tests.

## 9. Open design questions (P1)

1. When `automatedReplyMode=OFF`, should inbound webhooks **skip** suggestion persistence entirely?
2. Confirm regex-as-ultimate fallback when `AiIntentProvider` returns low confidence (recommended: **yes**, fail-closed).
3. Single module rename vs split package boundary for “automation” vs “transport” (implementation-phase).

## 10. Traceability

Full finding/capability rows: [`FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md`](FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md).
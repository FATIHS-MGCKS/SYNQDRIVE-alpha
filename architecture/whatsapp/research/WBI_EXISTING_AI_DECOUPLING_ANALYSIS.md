# WBI-P0 — Existing AI Coupling Analysis (WhatsApp Services)

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P0 audit worker — Task 6 (documentation only) |
| **Repository** | SYNQDRIVE-alpha |
| **Audit date** | 2026-12-11 |
| **Scope** | `backend/src/modules/whatsapp/*` and related Communication Center adapters |
| **Binding owner direction** | WhatsApp **must operate without Mistral (or any external LLM)**. Future platform AI is a **separate workstream** — **do not** recommend implementing Mistral inside WBI. |

---

## 1. Executive summary

WhatsApp “AI” in the current codebase is **not** coupled to Mistral, OpenAI, DIMO Agent `ChatService`, or any hosted LLM. The inbound path is:

**webhook → matcher/consent → optional `WhatsAppAiRouterService.route()` → regex intent (`classifyWhatsAppIntent`) → deterministic domain “tools” (`WhatsAppAiToolsService`) → template strings (`buildSuggestedReply`) → policy gates (`WhatsAppMessagePolicyService`) → optional auto-send (`WhatsAppService.processInboundAutoReply`).**

Evidence that external agent chat is explicitly excluded:

- `backend/src/modules/whatsapp/whatsapp-ai-tools.service.ts` — comment: *“never DIMO Agent / ChatService as WhatsApp sender”*
- `backend/src/modules/whatsapp/whatsapp-ai-router.service.spec.ts` — test *“WhatsApp AI path does not import DIMO Agent ChatService”*

The main **coupling problem** is **semantic and structural**, not runtime LLM dependency:

1. **“AI” naming** (`WhatsAppAi*`, `OrgWhatsAppConfig.aiMode`, `whatsAppAiSuggestion`) bundles rule-based automation with a future LLM authority in product and code navigation.
2. **Quick actions and Communication Center** reuse the `WhatsAppAi*` stack for **non-LLM** operator flows (pickup/return text, human review).
3. **Residual Rental data access** is partially port-mediated (`WHATSAPP_BOOKING_OPERATIONAL_READ_PORT`, `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT`) but **active-booking resolution** still uses **direct `prisma.booking`** in several Core WhatsApp services.
4. **No direct `BookingsService` or `BookingDocumentBundleService` injection** remains under `whatsapp/` — boundary PR2/PR8 patterns are in place.

**WBI recommendation (high level):** Keep the rule-based pipeline as the **default production path** with `aiMode=OFF` or `SUGGEST_ONLY`; **remediate** naming and dependency seams; **migrate** optional LLM intent/reply generation to a **future Core AI authority** behind a provider interface — **without** blocking human ops, templates, reminders, or webhooks.

---

## 2. Classification legend

| Verdict | Meaning for WBI |
|---------|-----------------|
| **KEEP** | Required for WhatsApp without external AI; keep as-is or with minor clarity edits only. |
| **REMEDIATE** | Works today but should be refactored (naming, duplication, policy split, port gap) — still no Mistral in WBI. |
| **DECOUPLE** | Split from `WhatsAppAi*` so non-AI ops do not depend on “AI” services. |
| **MIGRATE_TO_FUTURE_AI_AUTHORITY** | Optional LLM / advanced NLU belongs in a future platform AI module; expose hooks only. |
| **REPLACE** | Swap implementation while preserving contract (not urgent — no LLM today). |
| **DEPRECATE** | Sunset path; retain until Communication Center fully absorbs HTTP surface. |
| **REMOVE_CANDIDATE** | Could delete after migration — **not** recommended pre-WBI without replacement. |

---

## 3. External AI / LLM coupling matrix

| Integration | Present in `whatsapp/`? | Evidence |
|-------------|-------------------------|----------|
| Mistral | **No** | No imports or env references under `backend/src/modules/whatsapp/`. |
| OpenAI / generic LLM SDK | **No** | Grep: no `openai`, `llm`, `mistral` in module tree. |
| DIMO Agent `ChatService` | **No** (explicitly avoided) | `whatsapp-ai-tools.service.ts`; `whatsapp-ai-router.service.spec.ts`. |
| Regex / rules “NLU” | **Yes** | `whatsapp-ai-intent.util.ts`. |
| Deterministic domain reads | **Yes** | `whatsapp-ai-tools.service.ts` + ports. |

---

## 4. Per-component analysis

### 4.1 `WhatsAppAiRouterService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-ai-router.service.ts`, `whatsapp-ai-router.service.spec.ts` |
| **Role** | Orchestrates intent classification, context load, tool execution, risk flags, confidence heuristic, policy decision (`SUGGEST_ONLY` \| `AUTO_ALLOWED` \| `HUMAN_REQUIRED`), persists `whatsAppAiSuggestion`, projects `AI_INTENT_DETECTED` / `HUMAN_REQUIRED` to Communication. |
| **LLM coupling** | **None** — pure TypeScript control flow. |
| **Downstream deps** | `WhatsAppAiContextService`, `WhatsAppAiToolsService`, `WhatsAppMessagePolicyService`, Prisma, `AuditService`, `WhatsAppCommunicationProjectionIntegration`. |
| **Upstream callers** | `WhatsAppService.getAiSuggestion`, `processInboundAutoReply` / `handleAutoReply`; `WhatsAppQuickActionsService` (`human_review`); `CommunicationQuickActionExecutorService` (human review); exported from `WhatsAppModule`. |

**Verdict: REMEDIATE** (with **MIGRATE_TO_FUTURE_AI_AUTHORITY** for optional LLM stages only)

**Rationale:**

- Operationally required for suggest/auto-reply modes today, but the class name implies generative AI.
- WBI should **split** into (a) **rule-based suggestion orchestrator** (KEEP path) and (b) **optional `AiReplyProvider` port** owned by future AI authority (empty/no-op in WBI).
- Do **not** embed Mistral calls in this service.

**Evidence snippets:**

- Intent: `classifyWhatsAppIntent(messageContent)` — line 85, `whatsapp-ai-router.service.ts`
- No LLM: tools + `buildSuggestedReply` only — lines 88–111, same file
- Auto path entry: `whatsapp.service.ts` `handleAutoReply` → `aiRouter.route` — ~1290

---

### 4.2 `WhatsAppAiContextService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-ai-context.service.ts` |
| **Role** | Builds `WhatsAppAiContextSnapshot` for router/tools: customer, booking (via port), vehicle, station; resolves active booking via **`prisma.booking.findFirst`** when conversation has customer but no `bookingId`. |
| **LLM coupling** | **None**. |
| **Rental coupling** | Booking facts via `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT`; active-booking **link** via direct Prisma on `booking` table. |

**Verdict: REMEDIATE**

**Rationale:**

- Snapshot assembly is **domain context**, not AI-specific — overlaps `WhatsAppConversationContextService`.
- WBI should extract **shared `WhatsAppOperationalContextLoader`** (or extend port with `resolveActiveBookingId(orgId, customerId)`) to remove duplicated Prisma booking queries and decouple from “Ai” naming.
- Port usage for `getOperationalRead` is correct (**KEEP** pattern).

**Evidence:**

- Port inject: lines 20–21, `whatsapp-ai-context.service.ts`
- Direct booking: lines 67–76, same file

---

### 4.3 `WhatsAppAiToolsService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-ai-tools.service.ts`, `whatsapp-ai-tools.booking-port.spec.ts` |
| **Role** | Named “tools” implementing booking/station/document/finance/vehicle/damage summaries and `createHumanReviewTask`; `runTools` switchboard for router. |
| **LLM coupling** | **None** — commented anti-pattern for DIMO Chat (lines 16–17). |
| **Domain deps** | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT`, `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT`, `VehiclesService`, `DamagesService` (Core VI), `TasksService`, Prisma (`vehicle`, `vehicleDtcEvent`). |

**Verdict: DECOUPLE** (rename/remap to **WhatsApp domain read helpers**); **MIGRATE_TO_FUTURE_AI_AUTHORITY** only for *agent tool catalog registration* if platform AI reuses the same capabilities.

**Rationale:**

- These are **read adapters + formatters**, used by operator quick actions (`send_pickup_instructions`, `send_return_instructions`) — not intrinsically “AI”.
- WBI should let Communication quick actions depend on **`WhatsAppDomainReadService`** (or similar), with AI router as **one consumer**.
- Future AI authority may call the **same** port-backed functions as MCP/tools — without living inside `whatsapp-ai-*`.

**Evidence:**

- Document bundle via port only (not `BookingDocumentBundleService`): lines 8–10, 115–115, `whatsapp-ai-tools.service.ts`
- Damages: `DamagesService.findActive` — lines 12, 298

---

### 4.4 WhatsApp AI Reply Builder (`buildSuggestedReply`)

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-ai-reply.builder.ts` |
| **Role** | Deterministic German reply strings from intent + tool summaries + handover templates; `buildHumanHandoverReply` for sensitive intents. |
| **LLM coupling** | **None**. |

**Verdict: KEEP** (rule-based default); **MIGRATE_TO_FUTURE_AI_AUTHORITY** for **optional** generative reply path.

**Rationale:**

- Required for WhatsApp with **zero** external AI.
- Future AI should replace **only** the generation step behind policy, keeping handover/sensitive intents **rule-forced** or policy-blocked.

**Evidence:** Pure `switch (intent)` — lines 20–73; human path — lines 76–90.

---

### 4.5 WhatsApp AI Intent utilities (`classifyWhatsAppIntent`)

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-ai-intent.util.ts` |
| **Role** | Weighted regex rules → `WhatsAppAiIntent`; auxiliary flags (REFUND, LEGAL, INSURANCE, DAMAGE_DISPUTE). |
| **LLM coupling** | **None**. |

**Verdict: KEEP** (baseline NLU without LLM); **MIGRATE_TO_FUTURE_AI_AUTHORITY** if optional LLM classifier is added (router must **fall back** to regex when provider absent).

**Rationale:**

- Satisfies owner binding: channel works with no Mistral.
- i18n gap: patterns are DE/EN biased — REMEDIATE in i18n workstream, not WBI LLM scope.

**Evidence:** `INTENT_RULES` array — lines 9–53; classifier — lines 66–96.

---

### 4.6 `WhatsAppConversationContextService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-conversation-context.service.ts` |
| **Role** | Rich **operator** context DTO (customer, booking, vehicle, station, documents, payment, damages, tasks, handover, quick-action availability); uses booking port + document port + `DamagesService`; **`prisma.booking.findFirst`** for active booking fallback. |
| **LLM coupling** | **None** — despite `lastDetectedIntent` field from router writes. |

**Verdict: KEEP**

**Rationale:**

- Core Operations Center drawer; independent of LLM.
- **REMEDIATE** sub-item: consolidate active-booking Prisma duplication with matcher/AI context (shared helper/port).

**Evidence:**

- `getContext` — lines 39–270
- Document data often from operational read; bundle port fallback lines 210–221

---

### 4.7 `WhatsAppAutomationHooksService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-automation-hooks.service.ts` |
| **Role** | Thin facade delegating to `WhatsAppBookingReminderService`; TODOs for `WorkflowEventService`. |
| **LLM coupling** | **None**. |

**Verdict: KEEP**

**Rationale:** Proactive transactional messaging must work with AI off. Wiring to workflows is independent of AI authority.

**Evidence:** Constructor only `WhatsAppBookingReminderService` — lines 12–13; `onBookingConfirmed` etc. — lines 15–53.

---

### 4.8 `WhatsAppBookingReminderService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-booking-reminder.service.ts` |
| **Role** | Template/fallback proactive sends (confirmation, pickup/return, documents, handover/return links, payment/deposit, damage follow-up); consent + policy + provider. |
| **LLM coupling** | **None**. |
| **Rental coupling** | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT`, `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT`; damage path uses **`prisma.booking.findFirst`** + **`prisma.vehicleDamage`**. `DamagesService` injected but **unused** in read portion reviewed (damage send uses Prisma damage row). |

**Verdict: KEEP**

**Rationale:** Essential non-AI channel capability. Minor **REMEDIATE**: use port/customer phone from operational read consistently; review unused `DamagesService` inject.

**Evidence:**

- Port-based `sendForBooking` — lines 176–216
- Direct booking for damage follow-up — lines 154–158

---

### 4.9 `WhatsAppConsentService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-consent.service.ts`, `whatsapp-consent.service.spec.ts` |
| **Role** | Opt-in/out keywords, `assertCanSend` by message kind (transactional vs support vs marketing). |
| **LLM coupling** | **None**. |

**Verdict: KEEP**

**Rationale:** Regulatory/operational gate for all outbound messages, AI-independent.

**Evidence:** `processInboundConsentKeywords` — lines 77–97; `assertCanSend` — lines 46–74.

---

### 4.10 `WhatsAppMessagePolicyService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-message-policy.service.ts`, `whatsapp-message-policy.service.spec.ts` |
| **Role** | Meta service window, template send rules, **`canAutoReply` / `requiresHumanApproval`** tied to `OrgWhatsAppConfig.aiMode` and sensitive flags. |
| **LLM coupling** | **None** — policy is about **automation**, not model vendor. |

**Verdict: REMEDIATE**

**Rationale:**

- Split **channel policy** (window, template, consent) from **automated suggestion policy** (rename `aiMode` → `automatedReplyMode` in a future schema migration — out of WBI code scope but document intent).
- Sensitive-flag logic must remain for **any** future LLM replies (fail-closed).

**Evidence:** `canAutoReply` reads `WhatsAppAiMode` — lines 81–128; human approval — lines 131–195.

---

### 4.11 `WhatsAppTemplateService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-template.service.ts` |
| **Role** | CRUD draft templates, provider send, policy + consent on template messages. |
| **LLM coupling** | **None**. |

**Verdict: KEEP**

**Rationale:** Primary outbound path outside 24h window; mandatory without AI.

---

### 4.12 `WhatsAppWebhookService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-webhook.service.ts`, specs under `whatsapp-webhook.*` |
| **Role** | Verify signature, idempotent ingest, inbound message + status, matcher, consent keywords, Communication projection, **`whatsAppService.processInboundAutoReply`** (fire-and-forget). |
| **LLM coupling** | **Indirect** — auto-reply invokes rule-based router only when org `aiMode` is `AUTO_SIMPLE` or `FULL` (see `WhatsAppService.handleAutoReply` + config checks in simulation path). |

**Verdict: KEEP** with **REMEDIATE**

**Rationale:**

- Webhook must succeed even when automation fails — already catches errors (line 331–333).
- WBI: ensure `aiMode=OFF` **never** calls router (today: `handleAutoReply` still runs but router returns early on OFF — verify `blockedResult` / policy — router line 74–76 returns blocked when OFF).
- Document explicit **“automation hook”** vs inbound persistence.

**Evidence:**

- Auto-reply invocation — lines 330–333, `whatsapp-webhook.service.ts`
- Matcher/consent only otherwise — lines 199–318

---

### 4.13 `WhatsAppConversationMatcherService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-conversation-matcher.service.ts` |
| **Role** | Match phone → customer; active then last booking via **`prisma.booking.findFirst`**; sets conversation status OPEN vs PENDING_HUMAN. |
| **LLM coupling** | **None**. |

**Verdict: REMEDIATE** (port/consolidation); **KEEP** behavior

**Rationale:**

- Foundational for webhooks without AI.
- Active-booking logic duplicated in 4 services — centralize on port or shared Core read service to avoid Rental schema drift in WhatsApp module.

**Evidence:** Booking queries — lines 63–87.

---

### 4.14 `WhatsAppQuickActionsService`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-quick-actions.service.ts` |
| **Role** | Execute inbox quick actions: linking, tasks, reminders, **`aiRouter.requestHumanReview`**, **`aiContext` + `aiTools`** for pickup/return message text. |
| **LLM coupling** | **None**; **structural coupling** to `WhatsAppAi*` stack. |

**Verdict: DECOUPLE**

**Rationale:**

- Operator actions should not require the “AI” module graph.
- `human_review` is a **conversation state transition** — belongs on `WhatsAppService` or small `WhatsAppConversationOpsService`.
- Pickup/return should call shared domain read helpers (see 4.3).

**Evidence:**

- AI imports — lines 12–14, 35–37
- `aiTools.getPickupInstructions` — lines 239–247

**Note:** Communication Center canonical path uses `CommunicationQuickActionExecutorService`, which **also** imports `WhatsAppAiRouterService`, `WhatsAppAiContextService`, `WhatsAppAiToolsService` — same DECOUPLE applies at `communication/ops` layer (out of filename list but listed here as blast radius).

---

### 4.15 WhatsApp legacy HTTP compatibility layer

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/whatsapp-legacy-http-compatibility.service.ts`, `*.spec.ts`, `whatsapp-legacy-http-contract.characterization.spec.ts` |
| **Role** | Adapters old REST routes to Communication canonical services (`CommunicationReplyService`, `CommunicationWhatsAppOpsService`, `CommunicationQuickActionExecutorService`); **`getAiSuggestion`** delegates to ops → `WhatsAppService.getAiSuggestion`. |
| **LLM coupling** | **None** (rule-based suggestion). |

**Verdict: DEPRECATE** (HTTP shim); **KEEP** until clients migrate

**Rationale:**

- Comment states non-authoritative — lines 16–18.
- AI suggestion endpoint is **optional**; channel works without callers invoking it.

---

### 4.16 `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT`

| Field | Value |
|-------|-------|
| **Primary files** | `backend/src/modules/whatsapp/ports/whatsapp-booking-operational-read.port.ts` |
| **Adapter** | `backend/src/modules/bookings/whatsapp-booking-operational-read/whatsapp-booking-operational-read.adapter.ts` → `BookingsService.findDetail` (Rental bookings module, in-process). |
| **Consumers in whatsapp/** | `WhatsAppAiContextService`, `WhatsAppConversationContextService`, `WhatsAppAiToolsService`, `WhatsAppBookingReminderService`. |

**Verdict: KEEP**

**Rationale:**

- Correct Core→Rental seam for **structured booking operational reads** without importing `BookingsService` into WhatsApp module.
- WBI must **not** widen DTO to full `BookingDetailDto` without governance (per `AGENT_CONTRACT.md`).
- Future AI authority should consume **the same port** for booking facts, not bypass it.

**Evidence:**

- Port contract — `whatsapp-booking-operational-read.port.ts`
- Adapter — `whatsapp-booking-operational-read.adapter.ts` lines 10–23
- Module import — `whatsapp.module.ts` lines 35, `WhatsAppBookingOperationalReadModule`

---

## 5. Core → Rental dependency verification (Task 6 checklist)

### 5.1 `BookingDocumentBundleService` (direct DI)

| Question | Result |
|----------|--------|
| Direct import/inject under `backend/src/modules/whatsapp/`? | **No** — confirmed by ripgrep. |
| How are document bundle facts accessed? | Via **`CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT`** in `WhatsAppAiToolsService`, `WhatsAppConversationContextService`, `WhatsAppBookingReminderService`. |
| Where does bundle logic execute? | Platform adapter module `documents/core-booking-document-bundle-view/` delegates to Rental `BookingDocumentBundleService.getBundleView` (documented in port header). |

**WBI assessment:** **ALLOWED** per POST-P6 boundary pattern — Core WhatsApp depends on **Core-owned port**, not Rental service type. **KEEP** port; do not reintroduce direct bundle service inject.

### 5.2 `DamagesService`

| Question | Result |
|----------|--------|
| Direct import under `whatsapp/`? | **Yes** — `@modules/vehicle-intelligence/damages/damages.service`. |
| Rental or Core? | **Core** vehicle-intelligence domain (not Rental bookings workflow). |
| Usage | `findActive(vehicleId)` for open damage counts in `WhatsAppAiToolsService.getOpenDamages` and `WhatsAppConversationContextService`. |

**WBI assessment:** **KEEP** — not a Core→Rental business-service violation. Optional **REMEDIATE**: expose damage **read summary** via a narrow VI port if WBI wants stricter module boundaries (P2 hygiene, not blocker).

### 5.3 Direct `prisma.booking` access

| File | Usage |
|------|--------|
| `whatsapp-conversation-matcher.service.ts` | Active + last booking for customer match — lines 63–87 |
| `whatsapp-ai-context.service.ts` | Active booking when customer linked, no `bookingId` — lines 68–76 |
| `whatsapp-conversation-context.service.ts` | Same pattern — lines 85–97 |
| `whatsapp-quick-actions.service.ts` | `linkBooking`, `linkVehicleFromBooking` validation — lines 103–106, 161–164 |
| `whatsapp-booking-reminder.service.ts` | Damage follow-up: find booking by vehicle — lines 154–158 |

**WBI assessment:** **REMEDIATE** — not equivalent to `BookingsService` injection, but **bypasses Rental invariants** (eligibility, scoping helpers) that may exist on service layer. Prefer:

1. Extend `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` with `resolveBookingIdsForCustomer(orgId, customerId): { activeBookingId?, lastBookingId? }`, implemented in Rental adapter via `BookingsService` or controlled Prisma in adapter only; or
2. Shared Core **read repository** used by matcher + context loaders.

**KEEP** `linkBooking` Prisma validate-only if port resolution added for **active** paths only.

---

## 6. `WhatsAppService` — integration hub (supporting evidence)

Not a separate Task 6 row, but central to coupling:

| Concern | File / symbol | Note |
|---------|---------------|------|
| AI suggest API | `getAiSuggestion` → `aiRouter.route` | ~1073 |
| Auto-send | `sendAiReply`, `handleAutoReply` | ~1097–1307 |
| Config surface | `updateConfig` fields `aiMode`, `aiCanCreateTasks`, … | ~64–97 |
| Inbound without LLM | `sendMessage`, templates, matcher | throughout |

**Verdict: REMEDIATE** — document that **`aiMode=OFF`** is the supported “WhatsApp without automation” owner mode; optional suggest remains operator-triggered.

---

## 7. Recommended WBI target shape (no Mistral)

```text
                    ┌─────────────────────────────┐
                    │ Meta webhook / operator UI   │
                    └──────────────┬──────────────┘
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
          v                        v                        v
 WhatsAppWebhookService    WhatsAppTemplateService   WhatsAppBookingReminderService
          │                        │                        │
          v                        │                        │
 WhatsAppConversationMatcher       │                        │
 (port-backed booking resolve)      │                        │
          │                        │                        │
          v                        v                        v
 WhatsAppConsent / MessagePolicy ──┴────────────────────────┘
          │
          v (optional, config-gated)
 RuleBasedSuggestionOrchestrator   ← rename from WhatsAppAiRouterService
          │
          ├── RegexIntentClassifier  (KEEP)
          ├── DomainReadHelpers      (DECOUPLE from WhatsAppAiToolsService)
          └── TemplateReplyBuilder   (KEEP)

 Future Core AI authority (separate WS):
          └── optional AiIntentProvider / AiReplyProvider
              (MIGRATE; default NOOP; never required for send/receive)
```

---

## 8. Priority action table (documentation-only commitments)

| Priority | Action | Components | Mistral in WBI? |
|----------|--------|------------|-----------------|
| P0 | Confirm production default `aiMode` policy (OFF or SUGGEST_ONLY) | Config, docs | **No** |
| P0 | Keep port-based booking/document reads | Port, adapters | **No** |
| P1 | DECOUPLE quick actions from `WhatsAppAi*` | Quick actions, Communication executor | **No** |
| P1 | Consolidate `prisma.booking` active-booking lookups | Matcher, context, AI context | **No** |
| P2 | Rename “Ai” → “AutomatedSuggestion” / split modules | Router, types, Prisma enums (migration) | **No** |
| P3 | Define future AI provider interfaces | New Core AI authority | **Implement there, not WBI** |

---

## 9. Test / guardrail evidence (existing)

| Test | Assertion |
|------|-----------|
| `whatsapp-ai-router.service.spec.ts` | No `ChatService` import in router graph |
| `whatsapp-ai-tools.booking-port.spec.ts` | Tools use booking operational port |
| `whatsapp-org-scope.spec.ts` | Org scoping on context/quick actions |
| `core-booking-document-bundle-view.consumers.spec.ts` | Communication consumers avoid direct bundle service (pattern reference) |

---

## 10. Open questions (for owner / WBI follow-up)

1. Should **`aiMode=OFF`** skip persisting `whatsAppAiSuggestion` entirely on inbound (today router returns early but webhook still triggers `processInboundAutoReply`)?
2. Is **direct `prisma.booking`** in matcher acceptable long-term, or must **all** booking rows flow through Rental adapter?
3. Should **`WhatsAppBookingReminderService`** drop unused `DamagesService` constructor inject?
4. When future AI authority exists, is **regex intent** always the fallback chain anchor (recommended: **yes**, for fail-closed)?

---

## 11. ARCHITECTURE_GOVERNANCE (Task 6 — documentation only)

```text
ARCHITECTURE_GOVERNANCE
- substantive_change: NO (documentation-only audit artifact)
- registry_review: NOT_APPLICABLE
- reason: WBI-P0 Task 6 analysis document; no runtime or registry metadata change in this deliverable.
```

---

*End of WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md*
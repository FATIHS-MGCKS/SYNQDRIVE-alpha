# WBI P2 — AI Coupling Migration Plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Status** | `CANDIDATE` — **not admitted** until Owner pins plan SHA |
| **Implementation** | **NOT AUTHORIZED** |
| **Source analysis** | [`research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md`](../research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md) §4.1–4.16 |
| **P1 binding** | [`p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](../p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) |
| **Owner binding** | OD-WBI-004 |
| **Cross-workstream** | [`p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) §5 — **AI-01**, **AI-02** |

## 1. Non-negotiable constraints

1. **No Mistral / LLM SDK** in `backend/src/modules/whatsapp/` or WBI implementation PRs.
2. WhatsApp **must remain fully operable** with `automatedReplyMode=OFF` (today `aiMode=OFF`): inbound, outbound, templates, reminders, CC reply, webhooks.
3. **`AI-02` (Mistral Intelligence Center)** is **BLOCKED** on a separate workstream — it **must not** gate, block, or serialize **any** WBI-P4–WBI-P6 non-AI milestone. Only **WBI-P13** attaches optional NOOP/real providers **after** channel hardening and CC cutover paths are certified.
4. Future AI implements **`AiIntentProvider` / `AiReplyProvider`** (AI-01); WBI exposes ports and **in-process NOOP** defaults only.

## 2. Disposition → P2 phase map (16 couplings)

| # | Component | Verdict (P1) | **P2 phase** | Deliverable (implementation when admitted) | Blocks non-AI? |
|---|-----------|--------------|--------------|-----------------------------------------------|----------------|
| 4.1 | `WhatsAppAiRouterService` | REMEDIATE + MIGRATE (optional stages) | **WBI-P10** | `RuleBasedSuggestionOrchestrator`; inject NOOP AI providers | **No** |
| 4.2 | `WhatsAppAiContextService` | REMEDIATE | **WBI-P10** | `WhatsAppOperationalContextLoader`; shared with operator context | **No** |
| 4.3 | `WhatsAppAiToolsService` | DECOUPLE + MIGRATE (tool catalog) | **WBI-P10** | `WhatsAppDomainReadService` for quick actions, router, reminders | **No** |
| 4.4 | `buildSuggestedReply` | KEEP + MIGRATE (optional gen) | **WBI-P10** retain; **WBI-P13** optional provider hook | **No** |
| 4.5 | `classifyWhatsAppIntent` | KEEP + MIGRATE (optional NLU) | **WBI-P10** retain; **WBI-P13** optional `AiIntentProvider` | **No** |
| 4.6 | `WhatsAppConversationContextService` | KEEP (+ REMEDIATE dedupe) | **WBI-P10** | Port-backed active booking; no duplicate Prisma | **No** |
| 4.7 | `WhatsAppAutomationHooksService` | KEEP | **WBI-P10** | Wire reminders façade; WF admission separate | **No** |
| 4.8 | `WhatsAppBookingReminderService` | KEEP (+ REMEDIATE) | **WBI-P5** + **WBI-P10** | Async dispatch; port-consistent reads | **No** |
| 4.9 | `WhatsAppConsentService` | KEEP | **WBI-P4**–**WBI-P5** | Regression guards on all outbound paths | **No** |
| 4.10 | `WhatsAppMessagePolicyService` | REMEDIATE | **WBI-P10** | Split channel vs automation policy; schema rename follow-up PR | **No** |
| 4.11 | `WhatsAppTemplateService` | KEEP | **WBI-P5** + **WBI-P9** | Async send; Graph template sync | **No** |
| 4.12 | `WhatsAppWebhookService` | KEEP + REMEDIATE | **WBI-P4** + **WBI-P10** | Gateway durability; explicit automation hook; OFF = no auto-send | **No** |
| 4.13 | `WhatsAppConversationMatcherService` | REMEDIATE + KEEP behavior | **WBI-P10** | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` extension | **No** |
| 4.14 | `WhatsAppQuickActionsService` | DECOUPLE | **WBI-P10** | No `WhatsAppAi*` imports; CC executor same PR stack | **No** |
| 4.15 | Legacy HTTP compatibility | DEPRECATE | **WBI-P7** | Sunset timeline; optional suggest endpoint remains non-critical | **No** |
| 4.16 | `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` | KEEP (PORT) | **WBI-P10** | Extend `resolveBookingIdsForCustomer`; adapter in Rental module | **No** |

**Supporting hub — `WhatsAppService`:** **REMEDIATE** in **WBI-P10** — document OFF production mode; operator-triggered suggest only.

## 3. Workstream dependency matrix (AI vs WBI)

| ID | Workstream | Relationship to WBI P2 | Scheduling rule |
|----|------------|------------------------|-----------------|
| **AI-01** | `AiIntentProvider` / `AiReplyProvider` implementations | **PROPOSED** consumer of WBI ports | May land **only after** WBI-P13 NOOP ports merged; never required for merge of WBI-P4–WBI-P6 |
| **AI-02** | Mistral Intelligence Center | **BLOCKED** / separate authority | **Must not** block WBI PRs, CI, admission, or production cutover of non-AI paths |
| **CC-02** | `CommunicationQuickActionExecutorService` decoupling | **PROPOSED** coordinated with 4.14 | Same phase **WBI-P10**; can merge before AI-01 exists |
| **VAI-02** | WhatsApp Calling handoff | **PROPOSED** | **WBI-P13+**; independent of AI-02 |

## 4. Phase detail

### WBI-P10 — Automation hygiene (primary AI coupling phase)

| Step | Action | Closes findings | Acceptance |
|------|--------|-----------------|------------|
| 6.1 | Extract domain read service from 4.3 | P0-025 | Quick actions test: no `WhatsAppAiToolsService` import |
| 6.2 | Repoint CC `CommunicationQuickActionExecutorService` | P0-025 | CC-02 coordinated PR |
| 6.3 | Consolidate `prisma.booking` via port (4.2, 4.6, 4.13) | P0-024 | Port adapter tests |
| 6.4 | Rename orchestrator (4.1); policy split (4.10) | P0-028, P0-035 | G-OD-004 |
| 6.5 | Optional schema migration `aiMode` → `automatedReplyMode` | — | Separate Prisma PR if Owner admits |

**Exit:** G-OD-004 — webhook does not auto-send when OFF; channel works with zero AI provider bindings.

### WBI-P13 — Future AI attach (optional; **not** prerequisite for WBI-P6)

| Step | Action | Depends on | AI-02 required? |
|------|--------|------------|-----------------|
| 8.1 | Define & bind NOOP `AiIntentProvider` / `AiReplyProvider` | WBI-P10 orchestrator | **No** |
| 8.2 | `WhatsAppAutomationContextPort` read API for external AI | WBI-P10 context loader | **No** |
| 8.3 | WBI-TGT-055 logical consumer port documented | P1 §5 | **No** |
| 8.4 | Replace NOOP with real AI-01 binding | **AI-01** admitted | **No** — AI-02 still not required |
| 8.5 | Optional LLM stages in orchestrator | AI-01 + policy | **Mistral only in AI authority, not WBI** |

## 5. Verification (when implemented)

| Check | Phase | Gate |
|-------|-------|------|
| Router graph excludes `ChatService` | WBI-P10+ | Existing `whatsapp-ai-router.service.spec.ts` |
| Booking operational port consumers | WBI-P10 | `whatsapp-ai-tools.booking-port.spec.ts` |
| OFF mode no auto-send | WBI-P10 | G-OD-004 |
| NOOP providers default | WBI-P13 | Contract spec: absent AI-01 → regex path only |
| CI does not require Mistral secrets | All P2 | **G-CI-WA** |

## 6. Explicit anti-patterns (for reviewers)

- Merge gate “waiting for Mistral” or AI-02 milestone before WBI-P5 workers or WBI-P4 entitlement.
- Implementing LLM HTTP inside `whatsapp-ai-router.service.ts` or new `whatsapp/` LLM client.
- Removing regex fallback when AI-01 confidence is low (fail-open to generative).
- Blocking CC cutover (WBI-P7) on AI rename (WBI-P10) — only **quick-action correctness** is a WBI-P7/WBI-P10 coordination point, not AI-02.

## 7. Traceability

- RTM rows for couplings: [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md) (AI-CPL-01 … 16)
- Findings P0-024, P0-025, P0-035: [`FINDINGS_CLOSURE_PLAN.md`](FINDINGS_CLOSURE_PLAN.md)
- Capabilities CAP-23 … CAP-25, CAP-42: [`CAPABILITY_COVERAGE_PLAN.md`](CAPABILITY_COVERAGE_PLAN.md)
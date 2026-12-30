# PRS — Mistral integration contract (target)

**Binding:** PRS-OD-004, PRS-OD-018 — **existing Mistral only**; no new provider gateway for PRS.

## Verified repository integration (2026-12-11)

| Component | Path | Role |
|-----------|------|------|
| Config | `backend/src/config/ai.config.ts` | `AI_PROVIDER=mistral`; model envs; limits; audit retention |
| Gateway | `backend/src/modules/ai/llm/llm-gateway.service.ts` | **Existing** single LLM entry (inject `LlmProvider`) |
| Provider | `backend/src/modules/ai/providers/mistral/mistral-llm.service.ts` | `complete`, `stream`, `completeJson` via `@mistralai/mistralai` SDK |
| OCR | `backend/src/modules/ai/providers/mistral/mistral-ocr.service.ts` | Document OCR (not primary PRS path) |
| Limits | `backend/src/modules/ai/limits/*` | Rate limits, concurrency, circuit breaker, token budgets |
| Consumers | `chat.service.ts`, `vehicle-spec-ai.service.ts`, `document-ai-extraction.service.ts`, fleet agent executor | **Do not modify** for PRS; inject parallel PRS services |

**Owner prohibition:** Do **not** create a second modular AI Gateway for acquisition. PRS services call `LlmGatewayService` (or thin PRS wrapper) only.

## Verified capabilities (repository)

- Chat completion and JSON-schema structured output (`completeJson`).
- Model selection by purpose: `router`, `chat`, `json`, `reasoning`.
- Streaming when `AI_STREAMING_ENABLED`.
- Agent limits, retries (`agentMaxLlmRetries`), token caps.
- Audit logging flags (`AI_AUDIT_LOGGING_ENABLED`).
- `externalActionsRequireApproval` default **true** (outbound comms policy).

## Capability classification (OD-004 amended + PRS-OP-003)

| ID | Capability | Classification | Notes |
|----|------------|----------------|-------|
| **CAPABILITY-A** | Analyze supplied **existing prospect** structured/text context | **VERIFIED_REPOSITORY_CAPABILITY** | `complete`, `completeJson` via `LlmGatewayService` on admitted prospect data |
| **CAPABILITY-B** | Retrieve & analyze **known** public business URL for an existing prospect | **REQUIRED_EXTENSION** | SSRF-hardened fetcher + sanitization; not in repo today |
| **CAPABILITY-C** | Autonomous discovery of **new** prospective customers | **OUT_OF_SCOPE_BY_OWNER_DECISION** | PRS-OP-003 Option B (2026-12-11). **Not** a technical blocker to implement — explicitly removed from product scope. Historical blocker evidence preserved in [evidence/P1_ARCHITECTURE_FINDINGS.md](evidence/P1_ARCHITECTURE_FINDINGS.md) PRS-AF-003. |
| **CAPABILITY-D** | Intensive web-assisted verification, enrichment, refresh of **existing** prospects | **REQUIRED_EXTENSION** / **RUNTIME_VERIFICATION_REQUIRED** | Requires B and/or native Mistral `web_search` path + PRS budget (OP-004) + legal gates; jobs **must** bind `prospectId`(s) |

**Binding:** Every PRS AI research job MUST reference one or more authorized canonical prospect identifiers. **Prohibited:** creating prospect rows from AI job output.

## Research source policy (PRS-OP-003 approved direction)

**Permitted scope (business purpose only):** official business websites; public business directories where permitted; public registers where legally/technically accessible; public business social pages; public rental/booking listings; other **public business information** consistent with intensive existing-prospect research.

**Not permitted:** treating public access as unlimited commercial reuse; bypassing authentication, paywalls, or prohibited automation; collecting irrelevant personal data.

**External search service:** NOT_AUTHORIZED. Native Mistral `web_search` / `web_search_premium` may be used after P2 implementation admission subject to budget and legal gates — **not** a substitute for CAPABILITY-C.

## Native Mistral web research (documentation assessment — P1, no paid calls)

| Aspect | Status |
|--------|--------|
| Repository SDK | `@mistralai/mistralai` ^1.15.1 — **present** (`backend/package.json`) |
| Current integration | `MistralLlmService` uses **Chat Completions** paths only — **no** `web_search` tool wiring found |
| Provider-documented capability | `web_search` built-in tool on **Conversations API** (`/v1/conversations`) and Agents API — **not** on Chat Completions ([Mistral docs](https://docs.mistral.ai/studio/agents/agent-tools/websearch)) |
| Source citations | Provider documents reference chunks for RAG/citations in conversation outputs |
| Domain filtering | Documented for web search agents |
| Runtime verification | **UNVERIFIED** — no PRS job code; legal/production gates not met |
| Smallest extension (proposed) | PRS-specific wrapper calling `client.beta.conversations` with `tools:[{"type":"web_search"}]` + structured post-processing — still requires SSRF policy for any non-provider fetch path |

**Do not** certify known-URL fetch alone as complete intensive web research.

## Not verified in repository

- PRS-safe HTTP **fetch** for untrusted URLs (response body size/time bounds at wire layer — **policy admission only** in U-P6-005).
- Conversations API / `web_search` integration in `backend/src/modules/ai/`.

**Repository addition (PRS-U-P6-005, OP-002):** `prospect-ai-research-url-policy.ts` — synchronous deny-by-default admission for `http`/`https` URLs (private/metadata hosts, IP literals, userinfo, redirect hop cap). **Does not** certify live provider web research; gated harness `PRS_OP002_RUNTIME_VERIFY=1` documents manual DV without live LLM in CI.

## PRS AI research job lifecycle (target)

| State | Meaning |
|-------|---------|
| `QUEUED` | BullMQ accepted |
| `RUNNING` | Mistral call in progress |
| `REVIEW_REQUIRED` | Structured proposal awaiting human admission |
| `COMPLETED` | Admitted or no-op complete |
| `FAILED` | Terminal error |
| `CANCELLED` | User/system cancel |

## Research flows (existing prospects only)

| Flow | Input | Output | Human review |
|------|-------|--------|--------------|
| ~~A New discovery~~ | — | — | **OUT_OF_SCOPE** (CAPABILITY-C) — use external manual research + CSV import |
| B Enrichment | `prospectId` | Field-level patch proposal | required |
| C Website analysis | `prospectId` + known URL | Digital presence proposal | required |
| D Missing info | `prospectId` + questions | Structured fills / unresolved flags | required |
| E Refresh / contradiction | `prospectId` + prior snapshot | Diff + confidence | required |
| F Sales intelligence | `prospectId` context | Qualitative brief (non-authoritative) | optional save |
| G Outreach draft | `prospectId` + channel + template | Draft text only — **no send** | required before manual activity log |
| H Batch enrichment | `prospectId[]` (cap PRS-OP-005) | Per-row proposals | required per admission policy |

**Persistence:** AI writes to `ProspectAiResearchResult` only until admission via [IMPORT_SYNCHRONIZATION_CONTRACT.md](IMPORT_SYNCHRONIZATION_CONTRACT.md).

## Safety boundaries

- Treat fetched HTML/PDF/text as **untrusted**; strip instructions; no tool execution from model output.
- **SSRF** (not SSRD): deny private IP, loopback, link-local, cloud metadata; DNS rebinding checks; redirect revalidation; URL scheme allowlist; size/time bounds.
- Multi-replica: job dedupe keys; per-platform budget counters in Redis (see platform-global limits below).
- No autonomous DB writes, lifecycle transitions, merges, outreach sends, conversion.
- Prompt injection mitigation: system/user separation; cite sources only from fetcher-provided URLs; flag unverifiable claims.
- Cost: per-job token budget; batch size caps; org-level rate limits reuse `AiAgentLimitsService` patterns.

## Structured output

Use `LlmJsonInput.schema` (existing Mistral JSON mode) with versioned PRS JSON schemas stored under `architecture/prospects/fixtures/` (documentation) and future `backend/src/modules/prospects/ai/schemas/`.

## Platform-global AI limits & PRS budget (PRS-OD-008, PRS-OP-004)

PRS jobs are **platform-scoped** (no orgId). Reuse `AiAgentLimitsService` patterns with dedicated namespace `prs_acquisition` — **must not** reduce unrelated Mistral consumer budgets.

**Approved initial configuration (documentation target — P6 implementation):**

| Parameter | Value |
|-----------|-------|
| `PRS_AI_MONTHLY_BUDGET_EUR` | **30.00** |
| `PRS_AI_WARNING_THRESHOLD_PERCENT` | **80** (EUR 24.00) |
| `PRS_AI_ADMISSION_LIMIT_PERCENT` | **100** (hard admission ceiling) |

**Required behavior:** server-authoritative monthly accounting; authorized MA config changes; pre-job **cost reservation** (tokens + web_search tool usage + retries); reconcile actual usage; release reservations on cancel/failure; durable consumption records; multi-replica-safe admission; exhaustion errors without auto-increase or provider fallback. Currency conversion/rounding: versioned policy at implementation using verified provider billing data — **no invented pricing in P1**.

When approved budget or reliable cost estimate unavailable: **fail closed** (`AI_BUDGET_DISABLED` / `PRS_BUDGET_EXHAUSTED`). Legal/production admission still required (OP-009–011).

**P1:** No live Mistral calls; no budget runtime code.
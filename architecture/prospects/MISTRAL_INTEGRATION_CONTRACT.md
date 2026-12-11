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

## Capability classification (OD-004)

| ID | Capability | Classification | Notes |
|----|------------|----------------|-------|
| **CAPABILITY-A** | Analyze supplied structured / text context | **VERIFIED_REPOSITORY_CAPABILITY** | `complete`, `completeJson` via `LlmGatewayService` |
| **CAPABILITY-B** | Retrieve & analyze **known** public URL | **REQUIRED_EXTENSION** | PRS SSRF-hardened fetcher + sanitization; not in repo today |
| **CAPABILITY-C** | Discover **new** prospects by region/segment/search | **BLOCKED** under current constraints | No verified Mistral web-discovery tool; no paid search authorized. **Smallest path:** Owner-approved static directory/seed URLs + fetcher + Mistral structuring — or separate Owner decision for external search dependency |
| **CAPABILITY-D** | Verify/refresh across approved sources | **REQUIRED_EXTENSION** | Combines B + admitted snapshots; not auto-live without fetcher |

**Provider assumption rejected:** Mistral availability alone does **not** imply CAPABILITY-C.

## Not verified in repository

- PRS-safe HTTP fetch for untrusted URLs (vehicle-spec code explicitly avoids web search).

Paid external search: **EXTERNAL_DEPENDENCY** — Owner gate PRS-OP-003; not authorized in P1.

## PRS AI research job lifecycle (target)

| State | Meaning |
|-------|---------|
| `QUEUED` | BullMQ accepted |
| `RUNNING` | Mistral call in progress |
| `REVIEW_REQUIRED` | Structured proposal awaiting human admission |
| `COMPLETED` | Admitted or no-op complete |
| `FAILED` | Terminal error |
| `CANCELLED` | User/system cancel |

## Research flows

| Flow | Input | Output | Human review |
|------|-------|--------|--------------|
| A New discovery | Seed region/segment constraints | Candidate list proposal | required before create |
| B Enrichment | `prospectId` | Field-level patch proposal | required |
| C Website analysis | URL (+ fetched text) | Digital presence proposal | required |
| D Missing info | prospect + questions | Structured fills | required |
| E Refresh / contradiction | prospect + prior snapshot | Diff + confidence | required |
| F Sales intelligence | prospect context | Qualitative brief (non-authoritative) | optional save |
| G Outreach draft | prospect + channel + template | Draft text | required before send logging |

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

## Platform-global AI limits (PRS-OD-008)

PRS jobs are **platform-scoped** (no orgId). Reuse `AiAgentLimitsService` with a dedicated **platform acquisition budget** namespace — do not disable org limits for other AI consumers. When budget unset in production: **fail closed** (jobs rejected with `AI_BUDGET_DISABLED`). Legal/production admission required before live jobs (PRS-OP-004, legal gates).

**P1:** No live Mistral calls; no schema code in product tree.
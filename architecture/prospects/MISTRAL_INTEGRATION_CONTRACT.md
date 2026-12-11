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

## Not verified in repository (gap)

- **Live web browsing / web search** for Mistral: no PRS-safe HTTP fetch pipeline found under `backend/src/modules/ai` for untrusted URL retrieval.
- Vehicle-spec prompts explicitly state **no web search**.

**Implication:** Flows C/D (website analysis, missing-info from public web) require **smallest compatible extension**: server-controlled **allowlisted fetcher** (SSRF-hardened, size/time limits) feeding **sanitized text** to Mistral — not a new AI provider. Owner approval required for any paid search API (recorded in [OPEN_PARAMETERS_REGISTER.md](OPEN_PARAMETERS_REGISTER.md)).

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
- SSRF: deny private IP, link-local, metadata endpoints; redirect cap; MIME/size limits.
- No autonomous DB writes, lifecycle transitions, merges, outreach sends, conversion.
- Prompt injection mitigation: system/user separation; cite sources only from fetcher-provided URLs; flag unverifiable claims.
- Cost: per-job token budget; batch size caps; org-level rate limits reuse `AiAgentLimitsService` patterns.

## Structured output

Use `LlmJsonInput.schema` (existing Mistral JSON mode) with versioned PRS JSON schemas stored under `architecture/prospects/fixtures/` (documentation) and future `backend/src/modules/prospects/ai/schemas/`.

**P1:** No live Mistral calls; no schema code in product tree.
# PRS — AI enrichment audit (P0)

## Implemented purpose (verified)

There is **no backend AI enrichment** for prospects. The only behavior is a **frontend demonstration**:

1. Button “AI Enrich” calls `handleAiEnrich()`.
2. Toast claims enrichment started for **3** `"New"` prospects (count hardcoded in message, not computed).
3. After `setTimeout(2000)`, local state sets `status: 'Enriched'` for rows where `status === 'New'`.
4. Detail drawer shows static / placeholder `aiSummary` fields (`Pending AI analysis`, etc.) on manually added or mock-imported rows.

**Evidence:** `frontend/src/master/components/ProspectsView.tsx` L181–187, L68–73, L158.

## UI entry points

| Entry | Location |
|-------|----------|
| Primary CTA | Prospects header “AI Enrich” button |
| Detail panel | “AI Summary” block (read-only text from local object) |
| Add prospect | Seeds `aiSummary` placeholders; `nextAction: 'AI Enrichment'` |

## API / provider / jobs

| Item | Found? |
|------|--------|
| REST endpoints | **No** |
| Nest service / module | **No** |
| OpenAI / platform AI module reuse | **No** prospect-specific wiring |
| Bull / scheduler jobs | **No** |
| Env vars / feature flags | **No** |
| Prompts stored in repo | **No** |

Repository `ai` modules (vehicle resolution, tools, etc.) are **unrelated** to prospect enrichment.

## Data handling & security (if feature were enabled — current gap analysis)

| Topic | Current state |
|-------|---------------|
| External transmission of PII | **Does not occur** (no calls) |
| Prompt injection surface | **N/A** today; future risk if URLs from research CSV auto-fetched |
| Overwrite behavior | UI overwrites local `status` only |
| Failure handling | None |
| Cost / rate limits | None |
| Test coverage | None |

## Operational usefulness

| Assessment | Detail |
|------------|--------|
| Functional for production | **No** |
| Partially implemented | **UI-only stub** |
| Unused | Backend unused; UI stub unused for real data (empty list) |
| Redundant vs external ChatGPT research | **Yes** — Owner workflow favors external CSV research (OWNER-OBS-02) |
| Required by another process | **No** dependency found |

## Options comparison

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| **A — Retain existing** | Keep stub as-is | Zero effort | Misleading; compliance risk if users believe AI runs |
| **B — Optional** | Hide behind flag; real provider later | Flexible | Cost, GDPR review, duplicate of external research |
| **C — Remove; CSV + deterministic** | Drop in-app enrich; import validated research | Aligns with Owner CSV workflow; simpler compliance | Loses hypothetical auto-fill |
| **D — Defer** | Document unknowns | — | Leaves misleading UI |

## Recommendation (P0 — documentation only)

**Primary: Option C** for target architecture — external research in ChatGPT → versioned CSV template → deterministic server-side import/validation.

**Transitional: Option B** only if Owner explicitly wants in-product enrichment after legal review.

**Immediate P1 hygiene (pending Owner):** disable or clearly label stub UI until real pipeline exists (PRS-OD-004).

**AI enrichment current state:** `UI_STUB_ONLY`  
**AI enrichment recommendation:** `OPTION_C_WITH_OPTION_B_DEFERRAL`
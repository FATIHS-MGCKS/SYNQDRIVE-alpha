# PRS — lead scoring contract (V1 — mathematically bounded)

**Owner:** PRS-OD-015  
**Version:** `lead_score_v1.1.0` (proposed — P2 review)

## Separation (mandatory)

| Axis | Field | Used in 0–100 score? |
|------|-------|----------------------|
| **A. Economic customer potential** | Component `economic` | yes (max 35) |
| **B. Research confidence & completeness** | `research_confidence_score` 0–100 | separate metric |
| **C. Acquisition progress** | `engagement` component only | yes (max 15, activity-based) |
| **D. Manual priority** | `Prospect.priority` enum | **no** |
| **E. AI qualitative intelligence** | `ProspectAiSalesIntelligence` | **no** |

Lifecycle stage **must not** increase component **A**. Contact frequency **must not** increase **A** (only **C** within cap).

Imported `synqdrive_potential_band` contributes to **A** only through a **fixed mapping table** with confidence weighting — never direct copy of verbatim text.

## Deterministic score (0–100 integer)

**Formula:** `lead_score = economic + digital + completeness + market_plausibility + engagement`  
**Maximum per component (sums to 100):**

| Component | Max points | Inputs |
|-----------|----------:|--------|
| `economic` | 35 | Fleet counts (confidence-weighted), potential band mapping |
| `digital` | 20 | Website operational status, booking verification |
| `completeness` | 15 | Required research fields present |
| `market_plausibility` | 15 | classified_ads vs fleet bounds consistency |
| `engagement` | 15 | Logged activities (recency-weighted), not lifecycle stage |

### Potential band → economic sub-score (max 15 inside `economic`)

| Band | Points (before fleet weight) |
|------|-------------------------------|
| VERY_HIGH | 15 |
| HIGH | 13 |
| MEDIUM_HIGH | 11 |
| MEDIUM | 9 |
| MEDIUM_LOW | 6 |
| LOW | 4 |
| UNKNOWN | 7 (neutral) |
| QUALIFICATION_REQUIRED / LEGAL_* | cap **economic** sub-score at 10 until compliance flags cleared (CRM) |

### Unknown values

Missing numeric fleet fields: use 0 contribution for that sub-factor, not negative inference. `UNKNOWN` tri-states: neutral partial credit only where documented.

## Research confidence (separate 0–100)

Independent calculation from field coverage, `fleet_evidence_confidence`, source URL count, and admitted snapshot age. **Not** added to lead_score.

## Examples

See [fixtures/lead-score-v1-examples.json](fixtures/lead-score-v1-examples.json).

## AI

AI may suggest reassessment; **cannot** write `lead_score`. Manual recalculation trigger on research admission only.
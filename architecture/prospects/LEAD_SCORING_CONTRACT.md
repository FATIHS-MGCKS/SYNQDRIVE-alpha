# PRS — lead scoring contract

**Owner:** PRS-OD-015

## Deterministic Lead Score V1

| Property | Rule |
|----------|------|
| Range | 0–100 integer |
| Version | `lead_score_version` string e.g. `v1.0.0` |
| Storage | `ProspectLeadScore` — AI **cannot** overwrite |
| Recalculation | On admitted research changes, fleet/digital signals, lifecycle milestones (configurable) |

### Proposed inputs (weights TBD — technical parameters)

| Signal | Weight proposal |
|--------|-----------------|
| Fleet size estimate (confidence-weighted) | 0–25 |
| Digital maturity (website/booking tri-states) | 0–15 |
| SynqDrive potential field | 0–20 |
| Data completeness | 0–10 |
| Lifecycle progress | 0–15 |
| Classified ads vs fleet plausibility | 0–10 |
| Engagement (activities count, recency) | 0–15 |

**Unknown handling:** missing data contributes **neutral** partial credit — never treated as confirmed negative.

### Explainability

Persist `scoreBreakdown` JSON array: `{ factor, points, evidenceRef }` for MA UI.

## AI qualitative intelligence

- Separate `ProspectAiSalesIntelligence` (optional attachment).
- Labels: `hypothesis` | `source_backed` | `owner_confirmed`.
- Never auto-promote to canonical facts or score.
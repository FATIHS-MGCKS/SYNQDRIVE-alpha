# P2A-R2 runtime correction — 2026-11-29

Status: **IMPLEMENTED on PR #2547; not merged, deployed, or production-verified**

## FIX closure

| Fix | Result |
|-----|--------|
| FIX01 | Removed `explicitAuthoritativeHealthyClear`; per-signal `signalAuthoritativelyResolved` on canonical source IDs; stable incident keys require `incident.id`; legacy bootstrap maps to source IDs by component |
| FIX02 | Superseded handlers return `null`; `clearInflightIfCurrent`; identity re-validated after async `api` import; generation mismatch never commits |
| FIX03 | Client input never uses `monitoringHistoricalWindowQueriedInComposition`, `resilience.generatedAt`, or queue-derived readiness scope; monitoring composition flag forced false |
| FIX04 | `compositionReceiptMs` + `serverEvaluatedAtMs` lifecycle; no `Date.now()` fabricated server anchor; provenance only when `evaluationNowMs === compositionReceiptMs` |
| FIX05 | F05 reproduced on **main** and branch; fixed via `monitoringPass = monitoringCollectedInComposition === true` (no legacy pass without observation time) |

## Validation

- R2 matrix + R2-06b + R2-08b + R2-15b (19 cases in file; core R2-01..16 retained)
- Master dashboard vitest suite
- Backend `platform-operational-status` regression: 30/30 including F05

## F05 evidence

Command: `jest --testPathPatterns=operational-status.regression -t F05` on `main` evaluator copy → **FAIL** before fix; **PASS** after on branch head.
# Master Dashboard V2 P2C.2 — locale-aware Intl formatting

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MASTER_DASHBOARD_V2_P2C2_LOCALE_AWARE_FORMATTING` |
| Scope | P2C.2 only (OD-P2C-02); L02/L03/L08 dashboard formatting within Master Dashboard + org list/detail surfaces |
| Owner decision | OD-P2C-02 |
| Baseline main | `8e46a6e24f26c6027d2e60b2f1221fbfdb4852f0` |
| P2C.1 acceptance | exact-main certification run `47928089596`, aggregate `147056857772`, 15/15, `EVIDENCE_COMPLETE_OK` |

## Formatting inventory (FMT01)

| Path | Before | After |
|------|--------|-------|
| `MasterDashboardView` billing/worker/connectivity counts | Raw numbers in UI / `t()` | `formatDashboardInteger` via BCP-47 from `getFormattingLocale` |
| `MasterDashboardView` poll error rates | Raw `number` in copy | `formatDashboardPercentRate` (numeric part only) |
| `MasterDashboardView` `generatedAt` / retained signals | `formatObservationTimeForLocale` | `formatDashboardObservationDateTime` (+ optional `timeZone`) |
| `MasterDashboardView` relative/duration columns | Bucketed P2C.1 copy keys | `Intl.RelativeTimeFormat` (`formatDashboardRelativeSince` / duration) |
| `MasterDashboardView` business MRR | Hardcoded `€${round(mrr)}` | `formatDashboardMrrMagnitude` (no currency without metadata) |
| `OrganizationsView` / `OrganizationDetailView` last-active & dates | `formatRelativeDe` / `formatDateDe` | Dashboard canonical formatters + active `locale` |
| Global `format-utils.ts` | Unchanged | Preserved for non-dashboard consumers (FMT14) |

## Canonical authority (FMT02–FMT12)

- Module: `frontend/src/master/dashboard/master-dashboard-format.ts`
- Locale registry: `frontend/src/i18n/locales.ts` (`getFormattingLocale`)
- Wiring: `dashboard.utils.ts` bridges P2C.1 `t()` unavailable/just-now labels into Intl formatters

## Acceptance matrix

| ID | Status | Evidence |
|----|--------|----------|
| FMT01 | PASS | This inventory |
| FMT02–FMT09 | PASS | `master-dashboard-p2c2-format.test.ts` |
| FMT10 | PASS | DST boundary test with `Europe/Berlin` vs `UTC` |
| FMT11 | PASS | `master-dashboard-render.test.tsx` fr/tr `it.each` + nine-locale LOC11 |
| FMT12 | PASS | Relative/duration formatters use source ISO only (`nowMs` override for tests only) |
| FMT13 | PASS | Org list/detail use same formatters as dashboard |
| FMT14 | PASS | No edits to shared `format-utils.ts` |
| FMT15 | PASS | P2C.1 keys preserved; parity test untouched |
| FMT16 | PASS | Exact-head run `47952393551` @ `95c7b79cb`, aggregate job `147104936633`, `EVIDENCE_COMPLETE_OK` |

## Correctness seal (PR2564 follow-up)

- Currency: `Intl.supportedValuesOf('currency')` + per-currency minor-unit exponent (EUR/USD ÷100, JPY ÷1, KWD ÷1000); `ZZZ` rejected; no dashboard consumer — `formatDashboardMoneyFromIsoMinorUnits` tested contract only.
- Percent: `formatDashboardPercentWholeUnits` via `Intl` `style:'percent'`; P2C.1 templates no longer append extra `%`.
- Temporal: `formatDashboardRelativeSince` (relative) vs `formatDashboardElapsedDuration` (elapsed span); DST spring-forward Berlin case tested.

## P2C.2 merge acceptance (main)

| Field | Value |
|-------|-------|
| PR | [#2564](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2564) |
| Merge commit | `6f31fde91444e58b35457e10cb9b769088b52d11` |
| PR HEAD seal | `f564757ef6f8e6a8c9af76b9744f94780e6858d9` |
| Certification | run `47956875097`; aggregate `147122149167`; 15/15; `EVIDENCE_COMPLETE_OK` |
| Post-merge main certification | run `48011452419` @ merge `6f31fde91`; aggregate `147301510252`; 15/15; `EVIDENCE_COMPLETE_OK` |

## Deferred (unchanged)

- P2C.4 contrast, P2C.5 refresh UX (P2C.3 delivered separately)
- Backend/schema/API changes
- Currency conversion or implicit EUR for unknown currencies
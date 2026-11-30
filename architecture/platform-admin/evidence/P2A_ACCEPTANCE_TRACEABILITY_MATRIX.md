# P2A acceptance traceability matrix (R3 certification correction)

**PR:** [#2547](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2547)  
**Evidence run date:** 2026-11-30 (Europe/Berlin)  
**Executable references:** `p2a-safety-invariants-s01-s15.test.ts`, `p2a-acceptance-criteria-ac01-ac22.test.ts` (frontend), `p2a-acceptance-criteria-ac01-ac22.spec.ts` (backend producer), `platform-dashboard.composer-contract.spec.ts`, `operational-status.regression.spec.ts`, `operational-projection.r2.test.ts`, Playwright `master-dashboard-p2a-r3.spec.ts`

## Safety invariants S01–S15

| ID | Expected | Actual (run) | Test reference | Verdict |
|----|----------|--------------|----------------|---------|
| S01 | Missing observations never HEALTHY | Aggregate not `healthy` when readiness null | `p2a-safety-invariants-s01-s15.test.ts` S01 | PASS |
| S02 | Missing never default CRITICAL | Aggregate not `CRITICAL` | S02 | PASS |
| S03 | Stale not current | `currentStatusExpired` + effective unknown | S03 | PASS |
| S04 | Last-known timestamps preserved | Retained `sourceObservedAt` | S04 | PASS |
| S05 | Fresh critical survives unrelated unknown | Critical aggregate with alerts configured | S05 | PASS |
| S06 | Stale critical visible uncertain | `showLastKnownCritical` + `uncertain` | S06 | PASS |
| S07 | HEALTHY needs complete fresh required sources | Aggregate not HEALTHY under partial queues | S07 | PASS |
| S08 | Incomplete coverage no verified HEALTHY | coverage not COMPLETE | S08 | PASS |
| S09 | Optional unconfigured no false degrade | No CRITICAL signals | S09 | PASS |
| S10 | Required missing not optional | readiness.required true | S10 | PASS |
| S11 | Empty evidence no HEALTHY | Aggregate not HEALTHY | S11 | PASS |
| S12 | Commercial vs technical separate | Warning billing vs tech evaluator | S12 | PASS |
| S13 | Dashboard/sidebar agree | `platformHealth` + nav `platformCritical` parity | S13 | PASS |
| S14 | Unavailable not zero | `failedJobs` null | S14 + S14b | PASS |
| S15 | No fabricated source timestamps from client | `attestedObservationIso` null | S15 | PASS |

## Acceptance criteria AC01–AC22

| ID | Expected | Actual | Test reference | Verdict |
|----|----------|--------|----------------|---------|
| AC01 | Missing queues not healthy worker domain | `computeDomainStatus` worker ≠ ok | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC01 | PASS |
| AC02 | Queue failure not zero failed | Client sum null when unavailable | `p2a-acceptance-criteria-ac01-ac22.test.ts` AC02 | PASS |
| AC03 | Observed zero stays zero | Client sum 0 | AC03 | PASS |
| AC04 | Unknown readiness neutral | runtime `unknown` not critical | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC04 | PASS |
| AC05 | Partial no verified health | projection coverage not COMPLETE | AC05 | PASS |
| AC06 | Unknown externals not green | neutral tone | AC06 | PASS |
| AC07 | Current failures visible | `buildDashboardIncidents` critical Workers | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC07 | PASS |
| AC08 | Billing unavailable null | null metric | AC08 | PASS |
| AC09 | Source-grounded timestamps | composer `evaluatedAt` / observation ISO | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC09 | PASS |
| AC10 | DIMO scope accurate | connectivity `providerScope` labeling | AC10 | PASS |
| AC11 | Backup ok ≠ restore verified | `showHealthyClaim` false | AC11 | PASS |
| AC12 | Token status canonical mapping | `mapDimoDeveloperTokenStatus` | AC12 | PASS |
| AC13 | Historical payments warning only | billing incident severity warning | AC13 | PASS |
| AC14 | Sidebar parity | nav badge from projection | AC14 | PASS |
| AC15 | Stale not current | `currentStatusExpired` | AC15 | PASS |
| AC16 | Retained critical uncertain | show + uncertain | AC16 | PASS |
| AC17 | Empty no HEALTHY | UNKNOWN aggregate | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC17 | PASS |
| AC18 | Platform admin guards preserved | `GUARDS_METADATA` on controller | AC18 | PASS |
| AC19 | Nine-locale keys | platformChip + generatedAtLabel packs | AC19 | PASS |
| AC20 | Drill-down navigation | Playwright E13 `view=platform-ops` | `master-dashboard-p2a-r3.spec.ts` E13 drilldown | PASS |
| AC21 | Consumer DTO from composer | `getOperationalDashboard()` contract | `p2a-acceptance-criteria-ac01-ac22.spec.ts` AC21 | PASS |
| AC22 | No unrelated lifecycle mutation | repository scope guard | AC22 | PASS |

## Adversarial audit axes A01–A20 (individual)

| ID | Scenario | Expected behavior | Actual behavior | Executed test reference | Verdict |
|----|----------|-------------------|-----------------|-------------------------|---------|
| A01 | Stale CRITICAL observation | Does not establish current CRITICAL | Evaluator downgrades stale critical | `operational-status.regression.spec.ts` F01 | PASS |
| A02 | Required signals for HEALTHY | HEALTHY only with explicit FRESH required | FRESH gating enforced | F02 | PASS |
| A03 | Optional configured CRITICAL | Optional fresh critical contributes | Critical aggregate when optional critical fresh | F03 | PASS |
| A04 | Workers not enabled | Required coverage incomplete, not NOT_APPLICABLE | INCOMPLETE coverage | F04 | PASS |
| A05 | Monitoring without observation time | Cannot fabricate FRESH monitoring | Non-healthy without observation | F05 | PASS |
| A06 | Evaluator FIX lane | Unknown when required missing | FIX01 unknown + incomplete | FIX01 | PASS |
| A07 | Generic 5-minute TTL | Stale observedAt → non-healthy | No implicit pass | F07 | PASS |
| A08 | Stale Alertmanager | Stale alert evidence not current CRITICAL | FIX04 | FIX04 | PASS |
| A09 | Partial platformHealth refresh | Prior critical retained | R2-04 retention | `operational-projection.r2.test.ts` R2-04 | PASS |
| A10 | Fresh healthy unrelated domain | Does not erase critical history | R2-05 | R2-05 | PASS |
| A11 | Independent queue resolution | Resolves only matching signal | R2-06 / R2-06b | PASS |
| A12 | Source expiry | Effective unknown without refresh | R2-07 | PASS |
| A13 | Fresh aggregate stale underlying | Effective unknown | R2-08 | PASS |
| A14 | Dashboard/sidebar consumers | Same authoritative projection | R2-10 | PASS |
| A15 | Incident identity stability | Stable IDs across resort | SEAL-05 | PASS |
| A16 | Logout boundary | Cache cleared | R2-11 | PASS |
| A17 | Account switch | Retained observations cleared | R2-12 | PASS |
| A18 | Authorization downgrade | Cache cleared without manual reset | R2-13 | PASS |
| A19 | Late old-session response | Rejected | R2-14 | PASS |
| A20 | Long-running staleness | Verification expired without refresh | SEAL-06 | PASS |

## DTO contract integration

| Check | Reference | Verdict |
|-------|-----------|---------|
| `getOperationalDashboard()` composer | `platform-dashboard.composer-contract.spec.ts` DTO-CONTRACT-01..03 | PASS |
| Frontend consumes DTO + projection | `master-dashboard-scenarios.test.ts`, `operational-projection.r2.test.ts` | PASS |

## Playwright semantic certification (E01–E16)

| Scenario | Semantic checks | 64-matrix screenshot | Verdict |
|----------|-----------------|----------------------|---------|
| E01–E15 | `master-dashboard-p2a-r3-expectations.ts` per scenario | 4 viewports × 15 = 60 PNG | PASS |
| E16 | Successful load → failed refresh → stale hint + retained critical payload | 4 PNG | PASS |
| E13 drilldown | Click investigate → `view=platform-ops` | — | PASS |
| Axe E03 | Fingerprint-serious/critical vs P0 baseline | `axe-e03-comparison.json` | PASS |
| Keyboard refresh | Focus on refresh control | axe test tail | PASS |

Full manifest: `/opt/cursor/artifacts/master-dashboard-p2a-r3/screenshot-manifest.json` (**64/64** rows).
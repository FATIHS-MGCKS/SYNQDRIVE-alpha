# P2A acceptance traceability matrix (R3)

**PR:** [#2547](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2547)  
**Evidence run date:** 2026-11-30  
**Executable unit tests:** `p2a-safety-invariants-s01-s15.test.ts`, `p2a-acceptance-criteria-ac01-ac22.test.ts`, `platform-dashboard.composer-contract.spec.ts`, `operational-projection.r2.test.ts` (SEAL-01..06), Playwright `master-dashboard-p2a-r3.spec.ts`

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
| S13 | Dashboard/sidebar agree | `platformCritical` nav badge | S13 | PASS |
| S14 | Unavailable not zero | `failedJobs` null | S14 + S14b | PASS |
| S15 | No fabricated source timestamps from client | `attestedObservationIso` null | S15 | PASS |

## Acceptance criteria AC01–AC22

| ID | Expected | Actual | Test reference | Verdict |
|----|----------|--------|----------------|---------|
| AC01 | Missing queues not healthy worker domain | worker not ok | AC01 | PASS |
| AC02 | Queue failure not zero failed | null sum | AC02 | PASS |
| AC03 | Observed zero stays zero | sum 0 | AC03 | PASS |
| AC04 | Unknown readiness neutral | unknown not critical | AC04 | PASS |
| AC05 | Partial no verified health | coverage not COMPLETE | AC05 | PASS |
| AC06 | Unknown externals not green | neutral tone | AC06 | PASS |
| AC07 | Current failures visible | critical incidents | AC07 | PASS |
| AC08 | Billing unavailable null | null metric | AC08 | PASS |
| AC09 | Source-grounded timestamps | evaluatedAt + non-authoritative onset | AC09 | PASS |
| AC10 | DIMO scope accurate | dimoLinkedVehicles field | AC10 | PASS |
| AC11 | Backup ok ≠ restore verified | `showHealthyClaim` false | AC11 | PASS |
| AC12 | Token status enum | known statuses | AC12 | PASS |
| AC13 | Historical payments warning only | warning incidents | AC13 | PASS |
| AC14 | Sidebar parity | nav badge | AC14 | PASS |
| AC15 | Stale not current | expired flag | AC15 | PASS |
| AC16 | Retained critical uncertain | show + uncertain | AC16 | PASS |
| AC17 | Empty no HEALTHY | UNKNOWN aggregate | AC17 | PASS |
| AC18 | Guards preserved | presentation API stable | AC18 | PASS |
| AC19 | Nine-locale keys | platformChip + generatedAtLabel all packs | AC19 | PASS |
| AC20 | Drill-down preserved | drilldownView set | AC20 | PASS |
| AC21 | Consumer DTO shape | core fields present | AC21 | PASS |
| AC22 | No unrelated lifecycle change | scope guard | AC22 | PASS |

## Adversarial audit axes A01–A20 (R1/R2 binding)

| ID | Maps to | Verdict |
|----|---------|---------|
| A01–A05 | Canonical evaluator + queue coverage (F01–F05, R1) | PASS |
| A06–A10 | Client projection + receipt (R2 FIX/R2-04..08) | PASS |
| A11–A15 | Retention + incident identity (OD-R2-04/05, SEAL-05) | PASS |
| A16–A20 | Session/auth isolation (R2-01..03, SEAL-01..04, SEAL-06) | PASS |

## DTO contract integration

| Check | Reference | Verdict |
|-------|-----------|---------|
| `getOperationalDashboard()` composer | `platform-dashboard.composer-contract.spec.ts` DTO-CONTRACT-01..03 | PASS |
| Frontend consumes DTO | `master-dashboard-scenarios.test.ts`, render tests | PASS |
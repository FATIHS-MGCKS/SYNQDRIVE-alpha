# Master Dashboard V2 P3–P9 — acceptance matrix (R1 remediated)

**Status:** `CANDIDATE` — every ID has measurable pass condition.  
**Phase exit:** see [`MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md`](MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md).

## P2 preserved (non-regression)

All P2A–P2C suites in `MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json` — **15/15** `EVIDENCE_COMPLETE_OK` every merge.

## P3 — Architecture & signals

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P3-ARC-01 | `master-dashboard-read-model` module exists; composer ≤200 LOC delegating | jest + LOC check |
| P3-ARC-02 | arch-boundary spec: zero forbidden imports | `master-dashboard-arch-boundary.spec.ts` 100% |
| P3-ARC-03 | `platform-ops.service.ts` does not import dashboard projection | static test fails on violation |
| P3-CON-01 | JSON schemas validate fixtures | contract test job |
| P3-SIG-01..19 | Per signal row §2 operational contract TTL/freshness | `master-dashboard-signal-contract.p3.spec.ts` table-driven |
| P3-COV-01 | Missing prom target → coverage INCOMPLETE | fixture prom file |
| P3-COV-02 | HEALTHY impossible when INCOMPLETE | F02 regression |
| P3-COV-03 | Prod completeness | BLOCKED prod job separate |
| P3-COV-04 | Worker disabled → INCOMPLETE not N/A | F04 |
| P3-CACHE-01 | Redis keys include session epoch; wrong epoch miss | CACHE21-25 new tests |
| P3-CACHE-02 | No generic 5m TTL on required signals | vitest per-signal |
| P3-PERF-01 | Operational compose p95 ≤2500ms CI fixture | timed jest |
| P3-PERF-02 | Health reader p95 ≤800ms | timed jest |
| P3-PERF-03 | Billing snapshot p95 ≤600ms | timed jest |
| P3-POLL-01 | TIME01–24 unchanged pass | P2B3 contract |
| P3-DOM-01 | degraded readiness ≠ critical domain | jest matrix |
| P3-LEG-01 | Legacy route returns same fields ± deprecation header | HTTP snapshot |

**P3 phase exit:** `GATE_PHASE_P3_EXIT` — all P3-* rows green.

## P4 — Executive

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P4-KPI-01..06 | Match KPI_DICTIONARY | PG + jest |
| P4-ORG-01 | Status enum ⊆ Prisma OrganizationStatus | disposable PG |
| P4-ORG-02 | Attention list stable sort + cap | jest |
| P4-ID-01 | users≠memberships counts | IAM mock |
| P4-ID-02 | invite counts separate | IAM mock |
| P4-FLT-01 | No duplicate vehicle SQL in read-model | arch-boundary |
| P4-CON-01 | Provider scope fields neutral | contract test |
| P4-PERF-01 | Org attention p95 ≤600ms | timed jest |

**P4 exit:** `GATE_PHASE_P4_EXIT`

## P5 — Financial

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P5-GATE-01 | `verify-billing-dashboard-kpi-gate.sh` exit 0 | CI job |
| P5-FIN-01..06 | KPI_DICTIONARY fixtures | port mock + PG |
| P5-KPI-07 | Product attribution | catalog mock |
| P5-KPI-08 | Drift count matches billing | integration |
| P5-PRD-01 | No prisma billing in read-model | `p5-no-billing-prisma.spec.ts` |
| P5-IAM-01 | Delegate denied write | AUTH extension |
| P5-IAM-02 | Delegate allowed read KPI | HTTP test |
| P5-IAM-03 | Deep link does not bypass MFA | jest |

**P5 exit:** `GATE_PHASE_P5_EXIT`

## P6 — Action / technical

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P6-ACT-01 | Stable sourceId format regex | jest |
| P6-ACT-02 | Alert-derived incidents include startsAt | jest |
| P6-INC-01 | Same-signal resolve clears incident | integration |
| P6-SEP-01 | billing warning ≠ technical critical aggregate | regression |
| P6-SEP-02 | Commercial channel separate DTO path | jest |
| P6-SEP-03 | Stripe backlog → commercial only | jest |
| P6-QUE-01 | Queue status matches QueueMonitoringService | integration |
| P6-QUE-02 | Threshold table matches OD choice | contract |
| P6-BAK-01 | restore unknown → overall not healthy | resilience test |
| P6-BAK-02 | Backup mismatch → UNKNOWN domain | fixture |
| P6-HM-01 | **NOT_IN_MANIFEST** when BLOCKED | manifest absent |
| P6-HM-02 | When gate open: HM signals required | dedicated gate |

**P6 exit:** `GATE_PHASE_P6_EXIT`

## P7 — Historical

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P7-HIS-01 | Facts UTC; API exposes reporting TZ | schema test |
| P7-AGG-01 | Double-run aggregation same counts | PG |
| P7-MISS-01 | Missing series → null not zero | jest |
| P7-RET-01 | Retention job deletes per policy test | PG |
| P7-SCHED-01 | Single leader | two-instance test |
| P7-MIG-01..04 | MIGRATION_SAFETY | migrate job |
| P7-PRIV-01 | Erasure hook | PG |

**P7 exit:** `GATE_PHASE_P7_EXIT`

## P8 — Frontend

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P8-IA-01 | Routes `/master/dashboard/overview|business|technical` | Playwright |
| P8-UX-01 | Each section: loading/empty/stale/unavail | Playwright |
| P8-UX-02 | Sidebar parity S13 | vitest |
| P8-I18N-01 | i18n:check:ci 9 locales | CI |
| P8-A11Y-01 | axe 0 serious per screen ID | Playwright |
| P8-FEUX-01 | MAUX rows updated in inventory | validator script |
| P8-PERM-01 | Non-admin denied 403 | Playwright AUTH |

**P8 exit:** `GATE_PHASE_P8_EXIT`

## P9 — Final

| ID | Pass condition | Evidence |
|----|----------------|----------|
| P9-CERT-01 | `verify-p3-p9-acceptance-trace.sh` 100% | CI |
| P9-CERT-02 | security-review PASS artifact | attached evidence |
| P9-CERT-03 | governance review PASS | attached evidence |
| P9-CERT-04 | 15/15 + all GATE_PHASE_* on main | CI |
| P9-REL-01 | RELEASE_READY doc + admission row | evidence |
| P9-NO-01 | No deploy claim in PR body | lint script |

## Counts

| Category | Count |
|----------|------:|
| P3 acceptance IDs | 28 |
| P4 | 9 |
| P5 | 13 |
| P6 | 12 |
| P7 | 10 |
| P8 | 8 |
| P9 | 6 |
| **New tracked IDs (P3–P9)** | **86** |
| P2 preserved suites | unchanged |
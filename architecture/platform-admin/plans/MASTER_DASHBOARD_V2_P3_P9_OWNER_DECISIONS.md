# Master Dashboard V2 P3–P9 — Owner decision bundle (consolidated R1)

**Status:** Proposals only — **no Owner approval fabricated.**  
**Production / deploy / OD-MD-PLAN-ADMIT:** separate; default **DENIED**.

## A. Plan admission & execution

| ID | Alternatives | Recommended | Parameters | Risk | Blocks |
|----|--------------|-------------|------------|------|--------|
| **OD-MD-PLAN-ADMIT** | HOLD / ADMIT after R1+rereview | **HOLD** until 2nd independent review PASS + post-merge P2C cert | pin SHA bundle §B | scope creep | all implementation |
| **OD-MD-MERGE-MATRIX** | per-phase AUTHORIZED / DENIED | **DENIED** until ADMIT; then per-phase AUTHORIZED like Billing | admission record table | merge blast | autonomous merge |

## B. Companion document integrity (admission pin)

At admission, Owner verifies SHA-256 of **each** normative file:

1. `MASTER_DASHBOARD_V2_P3_P9_EXECUTION_PLAN.md`
2. `MASTER_DASHBOARD_V2_P3_P9_FINDINGS_DISPOSITION.md`
3. `MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md`
4. `MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md`
5. `MASTER_DASHBOARD_V2_P3_P9_MIGRATION_SAFETY.md`
6. `MASTER_DASHBOARD_V2_P3_P9_PR_DAG_AND_COLLISIONS.md`
7. `MASTER_DASHBOARD_V2_P3_P9_ACCEPTANCE_MATRIX.md`
8. `MASTER_DASHBOARD_V2_P3_P9_OWNER_DECISIONS.md`
9. `MASTER_DASHBOARD_V2_P3_P9_DEPENDENCY_MATRIX.md`
10. `MASTER_DASHBOARD_V2_P3_P9_PHASE_CERTIFICATION.md`
11. `contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md`

Recorded only in `MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md` — **not** inside hashed files.

## C. P3 operations

| ID | Alternatives | Recommended | Parameters | Blocks |
|----|--------------|-------------|------------|--------|
| **OD-MD-SIGNAL-TTL-BUNDLE** | Approve §2 candidates / UNKNOWN-only / custom | Approve candidates for CI; prod UNKNOWN until prod audit | TTL column §2 | P3-PR3 exit |
| **OD-MD-CACHE-POLICY** | §9 default / shorter billing TTL / no cache | §9 default; billing 30s maxStale | invalidation table §9 | P3-PR4 |
| **OD-MD-P3-POLL-BUDGET** | keep P2 intervals / −15% poll / owner table | measure in P3-PR6; adopt only if PAD-DEC-025 passes | TIME matrix | P3-PR6 |
| **OD-MD-BACKUP-THRESHOLD-ALIGN** | A align code 48h / B align alerts / C UNKNOWN | **A** | see operational contract §6 | P3-PR3 |
| **OD-MD-QUEUE-THRESHOLD-ALIGN** | A code truth / B alert truth / C UNKNOWN | **A** | delayed>50 crit | P3-PR3 |

## D. P4 / P5 financial

| ID | Alternatives | Recommended | Blocks |
|----|--------------|-------------|--------|
| **OD-MD-P4-DENOMINATOR** | enum KNOWN/UNKNOWN/N/A required | **required** | P4-PR2 |
| **OD-MD-P5-BILLING-KPI-SCOPE** | full dictionary / subset v1 | v1: KPI IDs P5-KPI-01..08 only | P5-PR2 |
| **OD-MD-P5-CURRENCY-DISPLAY** | minor units only / hide if unsupported | CUR fail-closed | P5-PR2 |
| **OD-MD-STRIPE-MODE-DISPLAY** | separate sums / combined with label | **separate** TEST watermark | P8-PR4 |

## E. P6 attention

| ID | Alternatives | Recommended | Blocks |
|----|--------------|-------------|--------|
| **OD-MD-COMMERCIAL-VS-TECH** | separate DTO channels / overlay only | **separate channels** P6-SEP | P6-PR2 |

## F. P7 historical

| ID | Alternatives | Recommended | Parameters | Blocks |
|----|--------------|-------------|------------|--------|
| **OD-MD-P7-RETENTION** | 12/24/36 mo operational | **24mo** operational aggregates | erasure hooks | P7-PR3 |
| **OD-MD-P7-REPORTING-TZ** | UTC only / Europe/Berlin | **Europe/Berlin** API default | storage UTC | P7-PR1 |
| **OD-MD-P7-BACKFILL** | forward-only / bounded backfill | bounded | 31d×500k rows | P7-PR4 |
| **OD-MD-P7-ROLLBACK-STRATEGY** | flag-off + truncate / migrate down | **flag-off** default | migration safety doc | P7-PR1 |

## G. P8 IA

| ID | Alternatives | Recommended | Blocks |
|----|--------------|-------------|--------|
| **OD-MD-P8-IA** | 3-hub / 2-hub / monolith | **3-hub** Overview default | P8-PR1 |

## H. External dependencies (policy)

| ID | Treatment |
|----|-----------|
| **OD-MD-BILLING-BILATERAL** | Authorize Billing producer amendment for KPI port v1 | reject / **authorize bilateral** | separate Billing WS | blocks P5 merge |
| **OD-MD-EXT-BILLING** | P5 merge frozen until gate script + producer contract — **not** Owner waiver |
| **OD-MD-EXT-HM** | P6-PR4 absent from manifest until HM admitted |
| **OD-MD-EXT-PPC** | P5-KPI-07 BLOCKED until catalog acceptance |

## I. Production (always DENIED in this workstream)

| ID | Status |
|----|--------|
| **OD-MD-RELEASE-AUTH** | DENIED |
| **OD-MD-PROD-PROM-COVERAGE** | read-only attestation only |

## J. Already approved (binding)

PAD-DEC-001..028, OD-P2C-01..04, OD-R2-01..05 — see FINDINGS_DISPOSITION §D.
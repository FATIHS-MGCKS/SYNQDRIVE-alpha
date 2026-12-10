# Master Dashboard V2 P3–P9 — Owner decision bundle (targeted seal)

**Status:** Proposals only — **no Owner approval fabricated.**  
**Production / deploy / OD-MD-PLAN-ADMIT:** separate; default **DENIED**.  
**Policy decision count (genuine Owner choices only):** **18** — see §K; technical obligations and external gates excluded.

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
11. `MASTER_DASHBOARD_V2_P3_P9_CI_GATE_CONTRACT.md`
12. `MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md`
13. `MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json`
14. `contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md`

Recorded only in `MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md` — **not** inside hashed files. Verify via `hash-master-dashboard-plan-bundle.sh` (**14** paths, single compute, no script recursion).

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

## H. External dependencies

| ID | Type | Recommended | Notes |
|----|------|-------------|-------|
| **OD-MD-BILLING-BILATERAL** | **Policy** | **HOLD** until Owner authorizes separate Billing WS amendment | Aligns with [`BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md`](../contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md); **PROPOSED**; no MFA exemption; read delegate only |
| **OD-MD-EXT-BILLING** | Technical obligation | fail-closed gate | Not an Owner waiver — P5 frozen until producer + `verify-billing-dashboard-kpi-gate.sh` |
| **OD-MD-EXT-HM** | Technical obligation | NOT_IN_MANIFEST until HM admitted | P6-PR4 optional track; P6 phase exit partial allowed |
| **OD-MD-EXT-PPC** | Technical obligation | BLOCKED until PPC catalog acceptance | P5-KPI-07 |

## I. Production (always DENIED in this workstream)

| ID | Status |
|----|--------|
| **OD-MD-RELEASE-AUTH** | DENIED |
| **OD-MD-PROD-PROM-COVERAGE** | read-only attestation only |

## J. Already approved (binding)

PAD-DEC-001..028, OD-P2C-01..04, OD-R2-01..05 — see FINDINGS_DISPOSITION §D.

## K. Final policy decision register (count = 18)

| ID | Recommended choice | Key parameters |
|----|-------------------|----------------|
| OD-MD-PLAN-ADMIT | **HOLD** | 2nd independent review PASS + pinned 14-file bundle SHA |
| OD-MD-MERGE-MATRIX | **DENIED** until ADMIT | per-phase AUTHORIZED after admission record |
| OD-MD-SIGNAL-TTL-BUNDLE | Approve §2 CI candidates | prod UNKNOWN until audit |
| OD-MD-CACHE-POLICY | §9 default | billing maxStale 30s |
| OD-MD-P3-POLL-BUDGET | measure P3-PR6 first | adopt only if PAD-DEC-025 passes |
| OD-MD-BACKUP-THRESHOLD-ALIGN | **A** code 48h | — |
| OD-MD-QUEUE-THRESHOLD-ALIGN | **A** code thresholds | delayed>50 crit |
| OD-MD-P4-DENOMINATOR | enum required | KNOWN/UNKNOWN/N/A |
| OD-MD-P5-BILLING-KPI-SCOPE | v1 subset | KPI P5-KPI-01..08 |
| OD-MD-P5-CURRENCY-DISPLAY | fail-closed CUR | — |
| OD-MD-STRIPE-MODE-DISPLAY | separate sums | TEST watermark |
| OD-MD-COMMERCIAL-VS-TECH | separate DTO channels | P6-SEP |
| OD-MD-P7-RETENTION | **24mo** operational aggregates | erasure hooks |
| OD-MD-P7-REPORTING-TZ | **Europe/Berlin** API default | storage UTC |
| OD-MD-P7-BACKFILL | bounded | 31d×500k rows |
| OD-MD-P7-ROLLBACK-STRATEGY | flag-off default | — |
| OD-MD-P8-IA | **3-hub** Overview default | — |
| OD-MD-BILLING-BILATERAL | **HOLD** (PROPOSED amendment) | separate Billing WS; no admitted-plan edit |

**Not Owner policy decisions (tracked elsewhere):** OD-MD-EXT-* technical fail-closed gates; OD-MD-RELEASE-AUTH / OD-MD-PROD-PROM-COVERAGE production authorization (§I, default DENIED); P2C holistic acceptance (distinct reviewer task).
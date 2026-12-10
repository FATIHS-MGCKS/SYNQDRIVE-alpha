# Master Dashboard V2 P3–P9 — Owner decision bundle (final seal)

**Status:** Owner decisions **recorded** 2026-12-10 — see §L.  
**Plan admission (`PLAN_ADMITTED`):** **NO** until PR #2585 merge + immutable bundle pin in admission record.  
**Autonomous merge:** **CONDITIONAL** — effective only after formal admission activation (§L).  
**Production / deploy:** **DENIED** (§I).  
**Policy decision count:** **18** — §K parameters, §L Owner disposition.

## A. Plan admission & execution

| ID | Alternatives | Recommended | Parameters | Risk | Blocks |
|----|--------------|-------------|------------|------|--------|
| **OD-MD-PLAN-ADMIT** | HOLD / CONDITIONAL / ADMIT | **OWNER_APPROVED_CONDITIONAL** — effective after plan merge + bundle pin | pin SHA bundle §B | scope creep | until admission record activated |
| **OD-MD-MERGE-MATRIX** | per-phase AUTHORIZED / DENIED | **OWNER_APPROVED_CONDITIONAL** after admission activation | 37 PR rows admission record | merge blast | until formal ADMIT |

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
| **OD-MD-CACHE-POLICY** | §9 default / load-reduction targets | **APPROVED_WITH_MODIFICATIONS** — see CACHE_SECURITY §7 | invalidation fail-closed | P3-PR4 |
| **OD-MD-P3-POLL-BUDGET** | internal only / provider change | **APPROVED** internal dashboard optimization; **non-goals:** DIMO/HM/telemetry/trip/provider cadence | PAD-DEC-025 | P3-PR6 |
| **OD-MD-BACKUP-THRESHOLD-ALIGN** | A / B / UNKNOWN | **APPROVED_WITH_CONSTRAINTS** — single authority; no silent healthy extension | §6 | P3-PR3 |
| **OD-MD-QUEUE-THRESHOLD-ALIGN** | A code / B alert | **APPROVED** warn delayed>10 or waiting>100; crit delayed>50 | §6 | P3-PR3 |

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
| **OD-MD-BILLING-BILATERAL** | **Policy** | **OWNER_APPROVED** — prepare separate Billing producer amendment | Handoff §L; admitted Billing plan unchanged; Dashboard P5 remains dependency-gated |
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
| OD-MD-PLAN-ADMIT | **OWNER_APPROVED_CONDITIONAL** | Independent PASS recorded; activate after merge + bundle pin |
| OD-MD-MERGE-MATRIX | **OWNER_APPROVED_CONDITIONAL** | Autonomous P3–P9 merges after admission; gates non-bypassable |
| OD-MD-SIGNAL-TTL-BUNDLE | **APPROVED** | §2 TTL candidates; UNKNOWN never HEALTHY |
| OD-MD-CACHE-POLICY | **APPROVED_WITH_MODIFICATIONS** | 60s financial/org/user/vehicle; 15–30s technical; incident/security immediate invalidation |
| OD-MD-P3-POLL-BUDGET | **APPROVED** | Internal polling/DB/cache only; provider non-goals listed §L |
| OD-MD-BACKUP-THRESHOLD-ALIGN | **APPROVED_WITH_CONSTRAINTS** | No weaken warnings; UNKNOWN if contradictory |
| OD-MD-QUEUE-THRESHOLD-ALIGN | **APPROVED** | warn delayed>10 or waiting>100; crit delayed>50 |
| OD-MD-P4-DENOMINATOR | **APPROVED** | KNOWN / UNKNOWN / NOT_APPLICABLE |
| OD-MD-P5-BILLING-KPI-SCOPE | **APPROVED** | P5-KPI-01..08; Billing authoritative calculations |
| OD-MD-P5-CURRENCY-DISPLAY | **APPROVED** | No dashboard conversion; fail-closed CUR |
| OD-MD-STRIPE-MODE-DISPLAY | **APPROVED** | LIVE/TEST separate; TEST watermark |
| OD-MD-COMMERCIAL-VS-TECH | **APPROVED** | Separate commercial vs technical channels |
| OD-MD-P7-RETENTION | **APPROVED** | 24mo operational aggregates; 12mo PII metrics; financial records Billing-only |
| OD-MD-P7-REPORTING-TZ | **APPROVED** | UTC storage; Europe/Berlin reporting default |
| OD-MD-P7-BACKFILL | **APPROVED** | 31d window; 500k rows/run; checkpointed idempotent |
| OD-MD-P7-ROLLBACK-STRATEGY | **APPROVED** | Feature-off forward recovery; no unauthorized destructive DB ops |
| OD-MD-P8-IA | **APPROVED** | Overview / Business / Technical; Overview default |
| OD-MD-BILLING-BILATERAL | **OWNER_APPROVED** | Separate Billing amendment WS + SHA pin; no silent admitted-plan edit |

**Not Owner policy decisions (tracked elsewhere):** OD-MD-EXT-* technical fail-closed gates; OD-MD-RELEASE-AUTH / OD-MD-PROD-PROM-COVERAGE (§I, DENIED).

## L. Owner approval record (2026-12-10)

| ID | Owner disposition |
|----|-------------------|
| OD-MD-SIGNAL-TTL-BUNDLE | **APPROVED** |
| OD-MD-CACHE-POLICY | **APPROVED_WITH_MODIFICATIONS** (§7 CACHE_SECURITY_CONTRACT) |
| OD-MD-P3-POLL-BUDGET | **APPROVED** — internal dashboard scope only |
| OD-MD-BACKUP-THRESHOLD-ALIGN | **APPROVED_WITH_CONSTRAINTS** |
| OD-MD-QUEUE-THRESHOLD-ALIGN | **APPROVED** |
| OD-MD-P4-DENOMINATOR | **APPROVED** |
| OD-MD-P5-BILLING-KPI-SCOPE | **APPROVED** |
| OD-MD-P5-CURRENCY-DISPLAY | **APPROVED** |
| OD-MD-STRIPE-MODE-DISPLAY | **APPROVED** |
| OD-MD-COMMERCIAL-VS-TECH | **APPROVED** |
| OD-MD-P7-RETENTION | **APPROVED** |
| OD-MD-P7-REPORTING-TZ | **APPROVED** |
| OD-MD-P7-BACKFILL | **APPROVED** |
| OD-MD-P7-ROLLBACK-STRATEGY | **APPROVED** |
| OD-MD-P8-IA | **APPROVED** |
| OD-MD-BILLING-BILATERAL | **OWNER_APPROVED** (amendment handoff) |
| OD-MD-PLAN-ADMIT | **OWNER_APPROVED_CONDITIONAL** |
| OD-MD-MERGE-MATRIX | **OWNER_APPROVED_CONDITIONAL** |

**OD-MD-P3-POLL-BUDGET explicit non-goals:** no DIMO polling changes; no High Mobility polling changes; no vehicle telemetry polling changes; no Trip Detection changes; no provider ingestion cadence changes.

**Billing bilateral handoff:** Billing workstream prepares reviewed producer contract amendment with immutable SHA and separate admission authorization. Dashboard financial implementation remains **BLOCKED_EXTERNAL** until canonical producer is certified.

## M. Independent acceptance attestation (recorded)

| Field | Value |
|-------|-------|
| Technical final verdict | **PASS** |
| Architecture final verdict | **PASS** |
| P2C holistic acceptance | **PASS** (certified scope only) |
| Canonical inventory | **37** PRs / **96** acceptance IDs |
| Bundle integrity | **14** normative files **PASS** |
| P2C main cert | run `48430379279` job `148786066906` **15/15** `EVIDENCE_COMPLETE_OK=YES` @ `e7c86ae2e` |
| Evidence | [`MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-10.md`](../evidence/MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-10.md) |
| P2C seal | [`MASTER_DASHBOARD_P2C_HOLISTIC_ACCEPTANCE_2026-12-10.md`](../evidence/MASTER_DASHBOARD_P2C_HOLISTIC_ACCEPTANCE_2026-12-10.md) |

Deferred P3 architectural items (F05, PAD-CON-001, prod partial observability) remain **out of P2C defect scope**. Historical P2C admission deviations **preserved**.

## N. Autonomous execution contract (post-admission only)

Preserves [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) governance. Independent tracks continue while Billing, HM, or Product Catalog dependencies are **BLOCKED_EXTERNAL**; partial track completion ≠ complete phase certification. No repetitive Owner approval between already-authorized phases after admission activation. **No scope expansion** without Owner approval. Production access, deployment, production migrations, and feature activation remain **DENIED** until separate Owner authorization.
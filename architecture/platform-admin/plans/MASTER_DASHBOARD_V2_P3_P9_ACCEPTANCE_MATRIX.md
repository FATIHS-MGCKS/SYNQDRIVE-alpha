# Master Dashboard V2 P3–P9 — acceptance matrix

Executable criteria use stable IDs. **P2 matrices are preserved** and must not regress (see `MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json`).

## P2 preserved gates (mandatory every phase PR)

| Suite | IDs | Gate |
|-------|-----|------|
| P2A safety | S01–S15, AC01–AC22, E01–E16 | `test:master-dashboard:certification:*` |
| P2B.1 | AUTH01–AUTH16 | backend certification |
| P2B.2 | CACHE01–CACHE20 | frontend certification |
| P2B.3 | TIME01–TIME24, ADV01–ADV12 | contract + jest |
| P2B.4 | SEC01–SEC20 | backend certification |
| P2B.5 | INT01–INT15 | integrated adversarial |
| P2C | CUR01–CUR05, L01+, contrast, refresh | phase tests + i18n |
| CI aggregate | 15 mandatory jobs | `EVIDENCE_COMPLETE_OK` |

## P3 — Canonical backend (new)

| ID | Criterion | Verification |
|----|-----------|--------------|
| P3-ARC-01 | Dedicated read-only composition module exists; `PlatformDashboardService` delegates without duplicate aggregations | jest module boundary + arch test |
| P3-ARC-02 | Section readers have internal contracts; no Rental/Core business services imported | dependency-cruiser / lint rules |
| P3-ARC-03 | PAD-CON-001 resolved — Ops does not import dashboard composition for evaluator ownership | static import scan |
| P3-MON-01 | PAD-DEC-011 live monitoring: freshness from authoritative observations, not fabrication | integration + adversarial |
| P3-COV-01 | PAD-DEC-012 platform-wide coverage; Redis backlog vs replica liveness separated | integration |
| P3-CACHE-01 | Auth-safe Redis keys; tenant/org isolation; invalidation on defined events | CACHE extension tests |
| P3-PERF-01 | Documented query budgets; N+1 eliminated on hot paths (Owner budget in PR) | PG integration + timing budget |
| P3-POLL-01 | Polling optimization does not violate P2B.3 admission (PAD-DEC-025) | TIME matrix regression |
| P3-LEG-01 | Legacy dashboard endpoints remain compatible or shimmed with deprecation headers | HTTP contract tests |

## P4 — Executive / organizational

| ID | Criterion | Verification |
|----|-----------|--------------|
| P4-EXE-01 | Executive overview DTO matches contract; no hardcoded org IDs | jest + OpenAPI snapshot |
| P4-ORG-01 | Lifecycle segmentation uses canonical org statuses | disposable PG |
| P4-ORG-02 | Attention items actionable; unknown denominator explicit (OD-MD-P4-DENOMINATOR) | jest |
| P4-ID-01 | Unique identities vs memberships distinguished | IAM read mock + PG |
| P4-FLT-01 | Vehicle/fleet stats from vehicle authority, not duplicated SQL | integration |
| P4-CON-01 | Connectivity readiness provider-neutral | contract tests |

## P5 — Financial / product

| ID | Criterion | Verification |
|----|-----------|--------------|
| P5-GATE-01 | **Billing phase dependency** satisfied for each KPI field exposed | precondition checklist |
| P5-FIN-01 | MRR / recurring metrics sourced from billing port only | integration + negative duplicate-SQL test |
| P5-FIN-02 | Commercial vs test/sandbox classification visible | jest |
| P5-FIN-03 | Currency: minor units + ISO; no dashboard FX | CUR regression + billing fixtures |
| P5-PRD-01 | Product attribution from catalog read APIs | integration |
| P5-IAM-01 | Billing delegate boundaries enforced on dashboard billing routes | AUTH extension |

## P6 — Action Center / technical

| ID | Criterion | Verification |
|----|-----------|--------------|
| P6-ACT-01 | Unified attention aggregation; stable source IDs (PAD-DEC-014) | jest |
| P6-INC-01 | Same-signal resolution (PAD-DEC-015) | integration |
| P6-SEP-01 | Commercial billing attention not elevating technical `overall` (PAD-CON-007) | regression |
| P6-QUE-01 | Queue/worker intelligence matches Scaling Process contract | integration |
| P6-BAK-01 | Backup success vs recoverability separated; no fake HEALTHY | resilience tests |
| P6-HM-01 | HM signals only when HM gate satisfied | skipped unless gate open |

## P7 — Historical

| ID | Criterion | Verification |
|----|-----------|--------------|
| P7-HIS-01 | Facts stored UTC; reporting TZ explicit | schema + API tests |
| P7-AGG-01 | Daily/monthly idempotent aggregation | disposable PG |
| P7-MISS-01 | Missing evidence → explicit unknown, not fabricated values | jest |
| P7-RET-01 | Retention policy enforced per OD-MD-P7-RETENTION | migration test |
| P7-SCHED-01 | Multi-replica scheduler leadership safe | worker integration |

## P8 — Frontend V2

| ID | Criterion | Verification |
|----|-----------|--------------|
| P8-IA-01 | Overview / Business / Technical routes per approved IA | Playwright |
| P8-UX-01 | Loading, empty, stale, unavailable states for all sections | Playwright + vitest |
| P8-I18N-01 | Nine locales complete for new keys | `i18n:check:ci` |
| P8-A11Y-01 | axe + keyboard on new surfaces | Playwright axe gate |
| P8-FEUX-01 | L0–L4 tokens; MAUX inventory updated | FEUX validator |
| P8-PERM-01 | Permission-aware nav/sections | AUTH Playwright extension |

## P9 — Independent final certification

| ID | Criterion | Verification |
|----|-----------|--------------|
| P9-CERT-01 | All P3–P8 acceptance IDs traced in evidence pack | independent review |
| P9-CERT-02 | Security + tenant isolation review PASS | security-review agent |
| P9-CERT-03 | Architecture integrity review PASS | governance review |
| P9-CERT-04 | Exact-head **15/15** + `EVIDENCE_COMPLETE_OK` on `main` after final merge | CI |
| P9-REL-01 | Lifecycle documented: `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` | admission record |
| P9-NO-01 | No production deploy claimed | DSRG attestation |

## Counts (plan baseline)

| Category | Count |
|----------|------:|
| P2 preserved gate families | 8 |
| P2 executable INT gates | 15 |
| New P3 criteria | 9 |
| New P4 criteria | 6 |
| New P5 criteria | 6 |
| New P6 criteria | 6 |
| New P7 criteria | 5 |
| New P8 criteria | 6 |
| New P9 criteria | 6 |
| **Total new acceptance IDs (P3–P9)** | **44** |
| **Total tracked IDs including P2 preservation** | **52+** (P2 suites counted as families; full P2 enumeration remains in P2B5 JSON) |
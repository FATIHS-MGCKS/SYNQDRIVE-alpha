# Master Dashboard V2 — P3–P9 execution plan (candidate)

| Field | Value |
|-------|-------|
| Status | `CANDIDATE` — **not admitted** until Owner pins immutable plan SHA |
| Repository | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| Plan branch (this document) | `cursor/master-dashboard-v2-p3-p9-execution-plan-90d9` |
| Plan document path | `architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_EXECUTION_PLAN.md` |
| Admitted SHA | **External only:** [`MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md`](MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md) |
| P2 merge baseline | `e7c86ae2e2fdc674622772a34f6a89d2719d08ca` (PR #2581 P2C.6) |
| Coordinator governance | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) |
| Companion docs | OWNER_DECISIONS · ACCEPTANCE_MATRIX · DEPENDENCY_MATRIX |

This document is an **execution contract proposal** for the Cursor Projects Coordinator. It **does not** authorize implementation, merge, deploy, or production access until Owner admission (**OD-MD-PLAN-ADMIT**).

---

## 1. Mission

Replace repetitive Owner-driven implementation prompts with a single **admitted**, independently reviewed Master Dashboard V2 **P3–P9** contract. Coordinator implements bounded PRs, verifies exact-head CI, remediates within scope, and merges only when explicitly authorized.

**Terminal state:** `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` — not deployed, not production-verified.

---

## 2. P2 baseline closure (verified on preparation)

| Item | Evidence |
|------|----------|
| P2A merged | #2547 @ `3f93ba937` — R3 certification |
| P2B merged | #2550–#2556 — governance closeout PAD-DEC-026 @ `19121e7c8` |
| P2C.1–P2C.5 merged | #2562, #2564, #2565, #2568, #2572 — ledger rows |
| P2C.6 merged | #2581 @ `e7c86ae2e2fdc674622772a34f6a89d2719d08ca` |
| P2C.6 pre-merge cert | `33295a252` run `48399407249` job `148721270068` — 15/15 `EVIDENCE_COMPLETE_OK` |
| CUR01–CUR05 | `master-dashboard-p2c2-currency-validation.test.ts` on `main` |
| Post-merge main cert | Run `48430379279` @ `e7c86ae2e` — **pending** at plan preparation (see lifecycle attestation) |

**P2C formal closeout:** Planning **allowed**; **execution admission blocked** until post-merge **15/15** on `e7c86ae2e` and holistic P2C independent acceptance seal (see [`evidence/MASTER_DASHBOARD_P2C_LIFECYCLE_ATTESTATION_2026-12-10.md`](../evidence/MASTER_DASHBOARD_P2C_LIFECYCLE_ATTESTATION_2026-12-10.md)).

**Preserved admission deviations:** P2C.4/P2C.5 cancelled merge-push runs documented — not rewritten.

---

## 3. Current-state delta audit (main @ `e7c86ae2e`)

| Topic | P0/P1 audit intent | Current main | Disposition |
|-------|-------------------|--------------|-------------|
| Monolithic composition | Flagged | `PlatformDashboardService` + satellites still compose large DTO | **P3** — extract read model |
| Dependency inversion PAD-CON-001 | Open | Ops imports dashboard projection helpers | **P3-ARC-03** |
| Live monitoring fabrication risk | PAD-DEC-011 defer P3 | Partial observation paths | **P3-MON-01** |
| Platform HEALTHY waiver | PAD-DEC-012 defer P3 | Fail-closed behavior preserved from P2A | **P3-COV-01** |
| Billing in technical critical | PAD-CON-007 | Override may remain | **P6-SEP-01** |
| Backup threshold drift | PAD-CON-003/004 | 26h/48h/72h documented | **OWNER** OD4/OD5 — align in P3/P6 |
| Token health shape | PAD-CON-006 | Map `developer.status` | **P3/P4** reader contract |
| Historical intelligence | Not implemented | No authoritative store | **P7** |
| Frontend V2 IA | Proposed | Single operational dashboard (P2) | **P8** |
| Canonical shared evaluator | PAD-DEC-003 | `shared/platform-operational-status/` on `main` | **RESOLVED** |
| P2B safety/CI | N/A at P0 | 15-gate permanent CI | **RESOLVED** |

**Verdict:** P2 **functional scope merged**; **architectural debt** for V2 backend authority, financial intelligence, historical facts, and final UI IA remains — addressed P3–P9. **No approved PAD-DEC reopened.**

---

## 4. Phase overview

| Phase | Scope summary | Exit condition |
|-------|---------------|----------------|
| **P3** | Canonical backend read model, monitoring, coverage, cache, polling, performance | P3 acceptance + 15/15 CI |
| **P4** | Executive & organizational intelligence | P4 acceptance + CI |
| **P5** | Financial & product intelligence (billing-gated) | P5 acceptance + billing gates |
| **P6** | Action Center & technical intelligence | P6 acceptance + CI |
| **P7** | Historical intelligence | P7 acceptance + retention OD |
| **P8** | Complete Master Dashboard V2 frontend | P8 acceptance + FEUX/i18n |
| **P9** | Independent final certification | `RELEASE_READY_*` on `main` |

---

## 5. P3 — Canonical backend architecture and operational authority

**Objectives:** Dedicated read-only composition module; section readers; remove duplicate aggregations and dependency inversions; query optimization; authorization-safe Redis caching; polling optimization without weakening P2 safety; PAD-DEC-011/012 resolved; legacy compatibility.

### Bounded PRs

| PR | Objective | Preconditions | Allowed modules | Non-goals |
|----|-----------|---------------|-----------------|-----------|
| **P3-PR1** | Scaffold `master-dashboard-read-model` module + composition interfaces | P2C exit; plan admitted | `backend/src/modules/master-dashboard-read-model/**`, platform-admin wiring | UI changes |
| **P3-PR2** | Extract health/queue/connectivity section readers | P3-PR1 on `main` | readers + tests | Billing/IAM logic |
| **P3-PR3** | Redis cache + invalidation (OD-MD-P3-CACHE-POLICY) | P3-PR2 | cache layer, R9 alignment | Global cache outside dashboard scope |
| **P3-PR4** | Live monitoring authority (PAD-DEC-011) | P3-PR2 | monitoring adapters, freshness matrix | Fabricated HEALTHY |
| **P3-PR5** | Platform-wide replica coverage (PAD-DEC-012) | P3-PR4 | coverage evaluator integration | Declare complete without Prometheus evidence |
| **P3-PR6** | Polling optimization (OD-P2C-04, PAD-DEC-025) | P3-PR3 | scheduler intervals, admission | Extra retries (PAD-DEC-021) |
| **P3-PR7** | N+1 / performance budgets | P3-PR2 | Prisma query plans, PG tests | Schema in billing tables |
| **P3-PR8** | Legacy endpoint compatibility | P3-PR1–PR5 stable | controller shims, deprecation | Breaking consumers without shim |

Each PR: independent architecture review; security review if auth/cache touched; **15/15** CI; rollback = revert merge commit; update Platform Admin authority + ledger append.

---

## 6. P4 — Executive and organizational intelligence

| PR | Objective | Dependencies |
|----|-----------|--------------|
| **P4-PR1** | Executive overview contract + reader | P3 exit |
| **P4-PR2** | Organization lifecycle segmentation | IAM read ports |
| **P4-PR3** | Organization health & attention | P4-PR2 |
| **P4-PR4** | Identities vs memberships / invites | Users & Invites consume |
| **P4-PR5** | Vehicle & fleet statistics | Vehicles authority |
| **P4-PR6** | Connectivity / telemetry readiness (neutral) | DIMO/HM consume only |

---

## 7. P5 — Financial and product intelligence

**Binding:** Coordinate with **admitted** Billing P3–P7. **Forbidden:** competing financial engine, duplicate counters, unsupported monetary assumptions.

| PR | Objective | External gate |
|----|-----------|---------------|
| **P5-PR1** | Billing KPI delegate wiring | Billing P3+ read contract exists |
| **P5-PR2** | MRR / recurring revenue surfaces | P5-GATE-01 |
| **P5-PR3** | Cash, receivables, usage estimates | Billing invoices/counters |
| **P5-PR4** | Commercial vs test/sandbox classification | OD7 alignment |
| **P5-PR5** | Product attribution & entitlements | Product catalog read APIs |

Unavailable upstream capability → **explicit dependency gate**; PR does not merge.

---

## 8. P6 — Action Center and technical intelligence

| PR | Objective |
|----|-----------|
| **P6-PR1** | Action Center aggregation contract |
| **P6-PR2** | Technical vs commercial attention separation |
| **P6-PR3** | Queue & worker intelligence |
| **P6-PR4** | Provider-neutral HM/DIMO signal consumption (gated) |
| **P6-PR5** | Backup vs recoverability presentation |
| **P6-PR6** | Incident identities & resolution (PAD-DEC-014/015) |

**Forbidden:** competing incident/task persistence.

---

## 9. P7 — Historical intelligence

| PR | Objective | Owner OD |
|----|-----------|----------|
| **P7-PR1** | Historical fact schema + UTC storage | P7-REPORTING-TZ |
| **P7-PR2** | Daily/monthly aggregation jobs | — |
| **P7-PR3** | Retention & privacy hooks | **OD-MD-P7-RETENTION** required |
| **P7-PR4** | Idempotent backfill | **OD-MD-P7-BACKFILL** |
| **P7-PR5** | Trend APIs + indexes | — |
| **P7-PR6** | Scheduler leadership / multi-replica safety | Scaling Process |

**Forbidden:** fabricating historical values.

---

## 10. P8 — Complete Master Dashboard V2 frontend

**Proposed IA (Owner review OD-MD-P8-IA):**

| Hub | Content |
|-----|---------|
| **Overview** | Executive KPIs, platform health summary, critical Action items |
| **Business** | Organizations, commercial segmentation, financial KPIs (P5 contracts) |
| **Technical** | Incidents, queues, workers, connectivity, resilience, historical charts |

| PR | Objective |
|----|-----------|
| **P8-PR1** | Route/shell IA + permission-aware nav |
| **P8-PR2** | Executive KPI presentation |
| **P8-PR3** | Action Center UI |
| **P8-PR4** | Business section |
| **P8-PR5** | Technical section |
| **P8-PR6** | Historical charts (P7 APIs) |
| **P8-PR7** | Responsive + a11y |
| **P8-PR8** | Nine-locale completion |

**Design acceptance:** MAUX screen inventory update; FEUX validators; no placeholder production KPIs.

---

## 11. P9 — Independent final certification

| PR | Objective |
|----|-----------|
| **P9-PR1** | Extend P2B.5 harness for P3–P8 acceptance IDs |
| **P9-PR2** | Independent acceptance evidence pack |
| **P9-PR3** | `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` seal + admission record update (still no production) |

Dimensions: functional correctness; architecture; security; tenant isolation; financial accuracy; operational truthfulness; performance; migration safety; a11y; 9-locale; cross-product regression.

---

## 12. PR contract template (all implementation PRs)

Each implementation PR description must include:

1. **Objective** · **Preconditions** · **Dependencies** (including external gates)
2. **Allowed files/modules** · **Explicit non-goals**
3. **Architectural invariants** (Core↔Rental, tenant scope, PAD-DEC citations)
4. **Acceptance IDs** from ACCEPTANCE_MATRIX
5. **Tests:** unit, integration, disposable PG, Playwright where UI
6. **Negative/adversarial** cases (tenant bleed, forged markers, timeout)
7. **Security review** when auth/cache/financial surfaces touched
8. **Independent review** required before merge authorization
9. **CI:** `master-dashboard-certification.yml` **15/15** + `EVIDENCE_COMPLETE_OK`
10. **Rollback:** revert merge; no data repair without Owner
11. **Documentation:** authority + ledger append same PR
12. **Phase exit:** Coordinator attests on `origin/main` before next phase PR merge sequencing

---

## 13. Cursor Projects autonomous execution model

Per [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md):

| Requirement | Implementation |
|-------------|----------------|
| Immutable approved plan SHA | Read plan only from admission record pin |
| Content integrity | SHA-256 of execution plan at admission |
| Phase-level merge authorization | Matrix in admission record — default **DENIED** |
| Worker / reviewer split | Non-overlapping write scopes per DEPENDENCY_MATRIX |
| Parallelization | Independent readers/branches per §collision rules |
| Model escalation | Coordinator may escalate review complexity |
| Remediation | Within admitted scope only |
| Exact-head CI | Mandatory before merge |
| Main sync | `BEHIND_MAIN=0` before merge PR |
| Resumable state | PROGRESS_LEDGER append-only rows per PR |
| Stop conditions | Owner decisions, gates, scope change, production request |

**Proposed autonomous merge eligibility:** All **P3-PR\*** … **P9-PR\*** **DENIED** until Owner sets **OD-MD-PLAN-ADMIT** and optionally per-phase **AUTHORIZED** lines in admission record (mirror Billing matrix).

---

## 14. Mandatory certification gates (preserved + extended)

| Gate | Source |
|------|--------|
| 15 mandatory P2B.5 jobs | `.github/workflows/master-dashboard-certification.yml` |
| `EVIDENCE_INGEST_OK gates=15` | Aggregate CI job |
| `EVIDENCE_COMPLETE_OK` | Fail-closed aggregate |
| Release isolation exact HEAD | Preserved |
| i18n authority protection | Preserved |
| Module registry validator | Preserved |
| P9 extensions | Additional jobs **only** via manifest version bump — never remove P2 gates |

---

## 15. Documentation obligations (each implementation PR)

- Update Platform Admin authority artifacts (relevant only)
- Append [`PROGRESS_LEDGER.md`](../../platform-reorientation/PROGRESS_LEDGER.md)
- Update [`EVIDENCE_INDEX.md`](../evidence/EVIDENCE_INDEX.md) when new evidence
- Master plan update **only** if platform ownership/roadmap facts change
- FEUX / i18n authorities when P8 copy or shells change
- **Registry:** remain `AUDIT_IN_PROGRESS` — no promotion

---

## 16. Plan validation checklist

| Check | Status at preparation |
|-------|----------------------|
| P3–P9 objectives covered | PASS |
| P0/P1 findings dispositioned in §3 | PASS |
| Approved decisions preserved | PASS |
| Unresolved decisions in OWNER_DECISIONS | PASS |
| Phase dependencies | PASS |
| Cross-workstream conflicts addressed | PASS |
| No competing authorities | PASS |
| No implicit production / merge authorization | PASS |
| Acceptance criteria executable | PASS |
| Gates cannot be bypassed | PASS |
| Docs-only plan PR | PASS |
| Synchronized to `e7c86ae2e` | PASS |
| Independent review | **READY** — not self-certified |

---

## 17. PR counts (planned implementation)

| Phase | PR count |
|-------|----------:|
| P3 | 8 |
| P4 | 6 |
| P5 | 5 |
| P6 | 6 |
| P7 | 6 |
| P8 | 8 |
| P9 | 3 |
| **Total implementation PRs** | **42** |

(Plan pack PR is separate docs-only.)
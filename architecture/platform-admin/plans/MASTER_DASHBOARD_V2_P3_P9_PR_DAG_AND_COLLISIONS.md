# Master Dashboard V2 P3–P9 — PR DAG, collisions, parallel tracks

**Resolves:** R05-001 · **Revised implementation PR count:** 34  
**Coherent P3 choice:** **P3-PR3 combines monitoring + coverage** (PAD-DEC-011/012) in **one merge**; internal dev may parallelize spec vs tests, not partial merges.

## 1. Revised PR list (34)

### P3 (7)

| PR | Scope | Predecessors |
|----|-------|--------------|
| P3-PR1 | Scaffold read-model + contracts v1 + `master-dashboard-arch-boundary.spec.ts` | P2C closeout criteria for *execution*; plan admitted |
| P3-PR2 | Section readers (health, queue, connectivity) | P3-PR1 |
| P3-PR3 | **Operational authority** (PAD-DEC-011/012, signals §2, PROM coverage) | P3-PR2 |
| P3-PR4 | Redis cache §9 | P3-PR3 |
| P3-PR5 | Performance budgets §8 | P3-PR2 |
| P3-PR6 | Polling optimization | P3-PR4 |
| P3-PR7 | Legacy API compatibility | P3-PR3,P3-PR6 |

### P4 (5)

| PR | Scope |
|----|-------|
| P4-PR1 | Executive overview + P4-KPI-01 |
| P4-PR2 | Org lifecycle + attention |
| P4-PR3 | Identities / memberships |
| P4-PR4 | Fleet + telemetry readiness (merged old PR5+PR6) |

### P5 (4)

| PR | Scope | External |
|----|-------|----------|
| P5-PR1 | BillingDashboardKpiPort + gate script | Billing phase gate |
| P5-PR2 | MRR + invoiced recurring UI/API | |
| P5-PR3 | Cash + receivables + usage | |
| P5-PR4 | Classification + product attribution |

### P6 (5)

| PR | Scope |
|----|-------|
| P6-PR1 | Action Center contract |
| P6-PR2 | Commercial vs technical separation |
| P6-PR3 | Queues + workers |
| P6-PR4 | HM/DIMO consume (**BLOCKED** until gate) |
| P6-PR5 | Backup / recoverability presentation |

### P7 (5)

| PR | Scope |
|----|-------|
| P7-PR1 | Historical schema expand + contracts |
| P7-PR2 | Daily/monthly aggregation |
| P7-PR3 | Retention + erasure hooks |
| P7-PR4 | Bounded backfill |
| P7-PR5 | Trend APIs + scheduler safety |

### P8 (6)

| PR | Scope | FEUX rows |
|----|-------|-----------|
| P8-PR1 | IA routes Overview/Business/Technical | MAUX `master.dashboard.v2.*` |
| P8-PR2 | Executive KPIs | `master.dashboard.v2.overview` |
| P8-PR3 | Action Center | `master.dashboard.v2.actions` |
| P8-PR4 | Business hub | `master.dashboard.v2.business` |
| P8-PR5 | Technical hub + charts hook | `master.dashboard.v2.technical` |
| P8-PR6 | Responsive + a11y + nine-locale (merged old PR7+PR8) |

### P9 (2)

| PR | Scope |
|----|-------|
| P9-PR1 | Certification harness extensions + phase manifest rollup |
| P9-PR2 | Independent acceptance evidence + RELEASE_READY seal |

---

## 2. Parallel execution tracks (Coordinator)

| Track | May run in parallel (branch) | Merge serialization |
|-------|------------------------------|---------------------|
| **T3-core** | P3-PR1→PR2→PR3→PR4→PR6→PR7 | strict |
| **T3-perf** | P3-PR5 after PR2 | merge after PR2; before PR7 |
| **T4-exec** | P4-* after P3-PR7 exit | serial per collision table |
| **T5-fin** | prep contracts while P4 | merge only if billing gate green |
| **T6-tech** | P6-PR1/PR2 after P3 | HM PR BLOCKED |
| **T7-hist** | P7-* after P6-PR3 | schema lock file owner |
| **T8-ui** | i18n scaffolding while P7 | merge after P7-PR5 APIs exist |
| **Blocked billing** | P4 org work continues | P5 merges frozen |
| **Blocked HM** | P6-PR1..3,5 | P6-PR4 not started |

---

## 3. File-level collision ownership

| File / area | Owner PR sequence | Rule |
|-------------|-------------------|------|
| `platform-dashboard.service.ts` | P3-PR1→PR2→thin | After P3-PR2 only delegates |
| `platform-dashboard.types.ts` | P3-PR1 then section PRs | additive fields; breaking → v2 schema |
| `platform-operational-status.projection.ts` | P3-PR3 | single writer per sprint |
| `frontend/.../master/dashboard/*` | P8 tracks | no P8 until P7 APIs unless stub BLOCKED |
| `master-dashboard-p2b5-gate-suite-manifest.json` | phase exit PRs | append-only gates |

---

## 4. Cross-workstream dependencies

| External | Dashboard handling |
|----------|---------------------|
| Billing P3–P7 ADMITTED | P5 blocked; script gate |
| HM NOT_ADMITTED | P6-PR4 `BLOCKED_EXTERNAL` |
| PPC acceptance hold | P5-KPI-07 BLOCKED |
| IAM | read-only APIs; no writes |

---

## 5. Mermaid DAG (merge order)

```mermaid
flowchart LR
  P3e[P3 exit]
  P4e[P4 exit]
  P5e[P5 exit]
  P6e[P6 exit]
  P7e[P7 exit]
  P8e[P8 exit]
  P9e[P9 RELEASE_READY]
  P3e --> P4e
  P3e --> P6e
  P4e --> P5e
  P4e --> P8e
  P5e --> P8e
  P6e --> P7e
  P7e --> P8e
  P8e --> P9e
```

P5 may **start merge sequencing** only after P4-PR1 executive contract on `main` (denominator enums) **and** billing gate.
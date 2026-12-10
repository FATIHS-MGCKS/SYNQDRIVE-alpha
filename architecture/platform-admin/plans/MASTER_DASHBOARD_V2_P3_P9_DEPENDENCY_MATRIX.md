# Master Dashboard V2 P3–P9 — dependency matrix

**Legend:** **GATE** = hard prerequisite on `origin/main` or admitted external plan · **SERIAL** = must not parallel writes · **PARALLEL** = independent write scopes allowed · **CONSUME** = read-only port · **FORBIDDEN** = must not write

## Cross-workstream map

| Workstream | Relationship | Phases | Gate condition |
|------------|--------------|--------|----------------|
| **Billing P3–P7** (`billing-saas`, **ADMITTED** `9993e654…`) | **CONSUME** KPI contracts | P5 | Billing phase exit per [`BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](../../billing-saas/plans/BILLING_P3_P7_PLAN_ADMISSION_RECORD.md) |
| **High Mobility P1–P8** (`high-mobility`, **NOT_ADMITTED**) | **CONSUME** ops signals when available | P6 | HM plan admission + phase exposing neutral telemetry contract |
| **Vehicles V2B** | **CONSUME** fleet counts / health summaries | P4, P6 | Vehicle registry APIs stable on `main` |
| **Users & Invites / IAM** | **CONSUME** membership/invite metrics | P4 | No IAM mutation from dashboard modules |
| **Platform Operations** | **SHARED** status evaluation | P3, P6 | PAD-CON-001 resolution — evaluator ownership in P3 |
| **Observability** | **CONSUME** Prometheus/Alertmanager | P3, P6 | PAD-DEC-007/009; no new registry row without OD9 |
| **Scaling Process** | **CONSUME** replica/worker topology | P3, P6 | Replica liveness vs Redis backlog (PAD-DEC-012) |
| **Product Catalog & Entitlements** | **CONSUME** product attribution | P5 | PPC acceptance gates; no catalog write |
| **Master Admin FEUX** | **OWN** presentation | P8 | MAUX inventory + 9-locale rules |
| **Internationalization** | **BINDING** all user copy | P8 | `npm run i18n:check` / `i18n:check:ci` |
| **CI / Coordinator** | **BINDING** all phases | P3–P9 | `master-dashboard-certification.yml` 15 gates |

## Phase dependency graph

**Authoritative DAG + inventory:** [`MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json`](MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json) (**37** PRs, **96** acceptance IDs, `acceptanceOwnership` primaries) and [`MASTER_DASHBOARD_V2_P3_P9_PR_DAG_AND_COLLISIONS.md`](MASTER_DASHBOARD_V2_P3_P9_PR_DAG_AND_COLLISIONS.md). **P3 exit:** `GATE_PHASE_P3_EXIT` only on **P3-PR7** (requires **P3-PR5** perf). **P6 exit:** **P6-PR6** lists **P6-PR4** HM predecessor (optional when `BLOCKED_EXTERNAL`). **P7 exit:** **P7-PR6** requires **P7-PR3** retention. **P9:** `mandatoryExternalCapabilities` on **P9-PR2**.

```mermaid
flowchart LR
  P3e[P3 exit]
  P4e[P4 exit]
  P5e[P5 exit]
  P6e[P6 exit]
  P7e[P7 exit]
  P8e[P8 exit]
  P9e[RELEASE_READY]
  P3e --> P4e --> P5e
  P3e --> P6e --> P7e --> P8e --> P9e
  P4e --> P8e
  P5e --> P8e
```

**P5 ↔ Billing:** P5 implementation PRs **SERIAL** with billing phase merges that alter KPI contracts dashboard consumes. Use **dependency gates** in execution plan PR preconditions.

**P8 ‖ prep:** i18n key scaffolding and FEUX wireframes may **PARALLEL** on feature branches while P7 merges; **P8-PR1** merges only after P7 phase exit.

## Per-phase ownership and write scope

| Phase | Owning authority | Permitted write | Forbidden write |
|-------|------------------|-----------------|-----------------|
| P3 | Platform Admin | `master-dashboard-read-model/*`, composition refactor in `platform-admin`, cache/monitoring adapters, tests, cert extensions | Billing business services; IAM; HM integration internals; Rental modules |
| P4 | Platform Admin + **CONSUME** org/IAM/vehicle | Section readers, DTO contracts, disposable PG tests | Org lifecycle mutations; fleet CRUD |
| P5 | Platform Admin + **CONSUME** billing | Dashboard billing projection, delegates | Pricebook mutations; Stripe workers; duplicate counters |
| P6 | Platform Admin + **CONSUME** ops/HM/DIMO | Action center aggregation, incident contracts | New incident DB; task system duplication |
| P7 | Platform Admin + shared scheduler | Historical tables/jobs (if approved), aggregation workers | Fabricated backfill without OD-MD-P7-BACKFILL |
| P8 | Master Admin FEUX + Platform Admin API contracts | `frontend/src/master/dashboard/*`, master routes | Rental/operator shells; competing design system |
| P9 | Platform Admin | Cert harness, evidence docs, admission updates | Weakening P2 gates |

## Collision prevention

| Risk | Mitigation |
|------|------------|
| Two PRs touch `platform-dashboard.service.ts` | P3 serializes extraction PRs; Composer becomes thin facade |
| Billing + Dashboard same migration | **SERIAL** — billing owns financial schema |
| HM webhook schema change during P6 | **GATE** on HM contract version in PR precondition |
| PROGRESS_LEDGER merge conflicts | Coordinator merges ledger append-only rows; rebase before push |

## Parallel execution opportunities (post-admission)

| Track A | Track B | Constraint |
|---------|---------|------------|
| P3-PR2 section reader (health) | P3-PR2 section reader (queues) on separate branches | Merge serial if same file overlap; prefer single PR if high conflict |
| P8 i18n key prep branch | P7 aggregation on `main` | P8 merge after P7 exit |
| P9 cert harness spec branch | P8 UI on `main` | P9-PR1 merges after P8 feature complete |

## Escalation

Coordinator **STOPS** for: unresolved **OWNER_DECISION_REQUIRED**; external **GATE** not satisfied; scope outside admitted plan SHA; production authorization request; authority promotion attempt; test/gate weakening.
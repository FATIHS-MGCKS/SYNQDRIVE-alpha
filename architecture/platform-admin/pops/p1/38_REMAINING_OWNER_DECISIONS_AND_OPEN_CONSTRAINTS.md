# POPS-P1 — Remaining Owner decisions and open constraints

**Explicit boundary:** Only **11** decisions are approved. Items below require **future Owner mandate** — not assumed in P1.

## Open decision topics (eight)

| # | Topic | Approved constraints already | Owner vs technical | Findings | Architecture | Blocking | Safe gate |
|---|--------|------------------------------|------------------|----------|--------------|----------|-----------|
| 1 | **Incident retention duration** | INC-01 retention policy placeholder in `07_` | **Owner** (compliance/cost) | F23 | Purge/archival jobs | Implementation purge | Before production data volume |
| 2 | **Resolved incident reopen policy** | Lifecycle FSM in `06_` allows admin_reopen concept | **Owner** policy | F07, F13 | `RECURRENCE` vs reopen | Operator UX edge cases | P2 plan admission |
| 3 | **Exact IAM permission slugs** | SEC-01 matrix pattern in `29_` | **Technical** names need **Owner** catalog alignment | — | Rollout of ops permissions | RBAC rollout | Before P3+ IAM wiring |
| 4 | **Diagnostic export (CSV/PDF)** | SEC-01 minimization; no export in P1 | **Owner** (exfiltration risk) | — | Optional export action | Sensitive data export | Separate Owner decision |
| 5 | **Investigation progress team sharing** | `22_` per-operator progress default | **Owner** privacy | — | Multi-user investigations | Collaboration scope | P2 plan or later |
| 6 | **Maintenance suppression windows** | HEALTH-01 maintenance dimension sketched | **Owner** ops policy | F25, F18 | Overall health during maintenance | False critical during maintenance | HEALTH rollout |
| 7 | **M1 dual-read duration / threshold** | `33_` metrics defined | **Technical** proposal; **Owner** cutover approval | F07 | Migration safety | Premature M2 | Owner cutover (#8) |
| 8 | **Production cutover authorization** | DSRG deploy separate | **Owner** mandatory | AF06 | M2+ deploy | Production truth | RELEASE phase |

**P1 documentation certification:** **Not blocked** — deferred to gates above.

## Technical constraints (binding without new Owner decision)

| Constraint | Source |
|------------|--------|
| No Prisma in P1 | `00_` |
| No auto remediation | RUN-01, SEC-01 |
| No new VPS/monitoring SKU | OBS-01 |
| Nine locales | I18N-01 |
| DIMO segments trip authority | `AGENTS.md` |
| P2 = implementation **plan** only | `00_WORKSTREAM_PHASE_BOUNDARIES.md` |

## Candidate register superseded

`p0b/24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` proposals outside the approved 11 remain **candidates only**.

## Deliverable status

| Deliverable | File | Status |
|-------------|------|--------|
| 9 Ingestion / idempotency | `09_INCIDENT_INGESTION_AND_IDEMPOTENCY_SPECIFICATION.md` | **AUTHORED** (P1 certification pass) |
| 41 Final certification | `41_P1_FINAL_ARCHITECTURE_CERTIFICATION_MERGE_READINESS.md` | **AUTHORED** |
| 43 Findings inventory | `43_FINDINGS_INVENTORY_RECONCILIATION.md` | **AUTHORED** |
# POPS-P1 — Remaining Owner decisions and open constraints

**Explicit boundary:** Only **11** decisions are approved. Items below require **future Owner mandate** — not assumed in P1.

## Open decision topics

| Topic | Why open | Blocking impact |
|-------|----------|-----------------|
| Incident retention duration | Compliance + storage cost | Purge jobs |
| Resolved incident reopen policy | Operational policy | `06_` admin_reopen |
| Exact IAM permission slug list | Central IAM catalog | `29_` rollout |
| Diagnostic export (CSV/PDF) | Data exfiltration risk | Optional action in `11_` |
| Investigation progress team sharing | Privacy | `22_` |
| Maintenance suppression windows | Health overall false negatives | `16_` exception |
| M1 dual-read duration / threshold | Cutover risk | `33_` |
| Production cutover authorization | DSRG | Deploy |

## Technical constraints (binding without new Owner decision)

| Constraint | Source |
|------------|--------|
| No Prisma in P1 | `00_` |
| No auto remediation | RUN-01, SEC-01 |
| No new VPS/monitoring SKU | OBS-01 |
| Nine locales | I18N-01 |
| DIMO segments trip authority | `AGENTS.md` |

## Candidate register superseded

Proposals in `p0b/24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md` not in the approved 11 remain **candidates only**.

## Documentation deliverables not in this batch

| Deliverable # | Planned filename | Status |
|---------------|------------------|--------|
| 9 | `09_INCIDENT_INGESTION_AND_IDEMPOTENCY_SPECIFICATION.md` | **Not authored** — ingest rules distributed across `05_`, `08_`, `26_` |
| 40–41 | Reserved coordinator slots | **Undefined** in repository |
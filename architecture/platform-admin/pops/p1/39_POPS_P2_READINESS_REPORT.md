# POPS-P1 — POPS P2 readiness report

**Status:** **READY_FOR_BINDING_PLAN** (documentation prerequisites met)  
**Not ready for:** Production cutover, Prisma migration execution, MAD merge without bilateral tests

## Readiness checklist

| Criterion | Status |
|-----------|--------|
| 11 Owner Decisions reconciled in specs | ✅ `02_`, `03_` |
| Target architecture narrative | ✅ `01_` |
| Incident logical model | ✅ `05_`–`08_`, `10_` |
| Dashboard conflict resolution | ✅ `13_`, `14_` |
| Health canonical design | ✅ `15_`, `16_` |
| UX IA + drawer + a11y | ✅ `18_`–`20_` |
| Runbooks + i18n + observability | ✅ `21_`–`25_` |
| API + NFR + security | ✅ `26_`–`31_` |
| Migration + dependencies | ✅ `32_`, `33_` |
| Findings traceability (53 rows) | ✅ `34_` |
| Acceptance criteria | ✅ `36_` |
| Evidence reconciliation | ✅ `35_` |

## Recommended P2 workstream order

1. Incident schema + ingestion adapters (billing, monitoring, support).
2. Read API v1 + Ops UI behind flags.
3. M1 dual-read telemetry.
4. Health Authority publisher + deprecate `computeGlobalState`.
5. Diagnostic providers (billing, monitoring).
6. RUN-01 registry + safe delivery.
7. MAD consumer adapter (XWS gates).
8. M2 cutover + certification (`36_`).

## Resource dependencies

| Dependency | Owner |
|------------|-------|
| Billing KPI bilateral | Shared |
| IAM slug approval | Owner |
| Grafana dashboard UIDs | Infra |

## Branch / governance

Implementation branch from `main` after P1 docs merge; follow module authority updates on substantive code.

## Out of scope for P2 without new mandate

ITSM integration, auto-remediation bots, external M2M ops API.
# POPS-P2 — Release dependency and safety register

**Gates:** OD-19 Owner-gated release; OD-18 direct migration (no mandatory multi-day production parallel).

## Pre-RELEASE dependencies

| Gate ID | Requirement | Subphase / artifact |
|---------|-------------|-------------------|
| REL-01 | POPS-P13.2 terminal evidence PASS | `41_`, `48_` |
| REL-02 | BIL-POPS-BILLING-01 PASS | `29_` |
| REL-03 | BIL-POPS-MAD-01 PASS | `29_` |
| REL-04 | POPS-P12.1 migration drill PASS | `31_`, `32_` |
| REL-05 | POPS-P12.2 rollback / forward-fix PASS | `33_` |
| REL-06 | Exact-head CI on release candidate SHA | DSRG |
| REL-07 | Owner `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` | OD-19 |
| REL-08 | IAM enum merged if new slugs armed in prod | `21_` |

## Safety interlocks

- Feature flags: `PLATFORM_OPS_INCIDENT_PERSISTENCE`, `PLATFORM_OPS_LEGACY_PROJECTION` — legacy flag remains **on** until REL-02/03 complete.
- Database: migrate forward-only; backups per DSRG runbook.
- No automatic deploy from P2 planning PR merges.

## POPS-RELEASE.1 autonomy flags

| Flag | Value |
|------|-------|
| AUTONOMOUS_EXECUTION_ELIGIBLE | **NO** |
| AUTONOMOUS_MERGE_ELIGIBLE | **NO** |
| OWNER_DECISION_REQUIRED | **YES** |
| PRODUCTION_MUTATION_REQUIRED | **YES** |

## Coupled workstreams

Billing KPI production changes may ship on independent cadence but **cutover** waits for REL-02.
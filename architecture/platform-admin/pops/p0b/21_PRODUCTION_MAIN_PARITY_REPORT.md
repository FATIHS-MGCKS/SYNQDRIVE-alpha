# POPS-P0B — Production / main parity report

## Baselines

| Label | SHA / release |
|-------|----------------|
| P0A production (historical) | `1f8e09136a367354eb57c309d3b20152e50e30f5` @ `20261207204716_v4994` |
| P0B audit baseline (`main`) | `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f` (P0A merge) |
| P0A discovery baseline | `a75cd36a743d362789b9a49f17cb3dede5dfebad` |

## P0B refresh status

| Check | Result |
|-------|--------|
| Production SHA re-verified via SSH | **NO** (not in P0B pass) |
| Production UI reproduction | **NOT_PERFORMED** |
| Main ahead of production | **LIKELY** (P0A AF06; unchanged assumption) |

## Finding classification guide

Material findings in `03_` use:

- **CODE_VERIFIED**
- **OWNER_REPORTED** (billing counts, some UI)
- **NOT_REFRESHED** for production-only claims

## Obligations

Owner or follow-up pass: read-only production UI verification for F24, billing webhook/discrepancy counts, Grafana/runbook navigation.

## Merge implication

Defects fixed on `main` since production release remain **undeployed** until standard DSRG deploy — out of scope for P0B.
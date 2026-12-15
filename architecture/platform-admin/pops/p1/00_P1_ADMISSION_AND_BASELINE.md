# POPS-P1 — Admission and baseline report

**Recorded:** 2026-12-15 (Europe/Berlin)  
**Operation:** `SYNQDRIVE_POPS_P1_CANONICAL_TARGET_ARCHITECTURE_AND_OWNER_DECISION_RECONCILIATION`  
**Mode:** Documentation-only target architecture

## P1 admission status

**ADMITTED** — Owner mandate includes `POPS_P1_AUTHORIZED: YES` and **11/11** approved Owner Decisions.

## Predecessor verification

| Predecessor | PR | Merge on `main` | Final PR HEAD | Certification note |
|-------------|-----|-----------------|---------------|---------------------|
| P0A | [#2712](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2712) | `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f` | `70151fed604af1d7b3db430e397b4ef20ffa68fc` | Exact-head CI **partial** at closeout — **not recertified** |
| P0B | [#2716](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2716) | `2594e8e30de78d75679bd8497e2180003f43106b` | `fc3d373f4d83206fca00b3b7b028258ffa3a0cd8` | Exact-head CI **incomplete** before merge — **not recertified** |

Both merges **verified** as ancestors of P1 baseline. Historical CI gaps do **not** invalidate merged discovery/audit evidence.

## Baselines

| Label | SHA |
|-------|-----|
| Original P0A discovery baseline | `a75cd36a743d362789b9a49f17cb3dede5dfebad` |
| P0B audit baseline (`main` at P0B) | `6d84fec88dfb85afda4ad5e947ba5ae1e37bb23f` |
| P0B merge | `2594e8e30de78d75679bd8497e2180003f43106b` |
| **P1 architecture baseline** (`main` at branch creation) | `ef8dbcf6264a0a10d3dd814bb501cd6c12638ee6` |
| P1 branch | `cursor/pops-p1-target-architecture-4548` |

## Material `main` drift since P0B (bounded reconciliation)

| Area | Change | P1 impact |
|------|--------|-----------|
| HM-P3 | #2713, #2720 — exclusivity, disconnect scope docs | Integration lifecycle §17; no POPS ownership of HM onboarding |
| Billing CBE-P2 | #2718 — STI+SUB integration audit | Billing diagnostic provider defers to Billing authority |
| Master Dashboard | MAD integrated certification **in progress** (Owner handoff) | XWS-01 migration adapters **gated** on Dashboard bilateral acceptance |

No bounded reconciliation **closes** inherited findings without implementation evidence.

## Production

| Item | Status |
|------|--------|
| P0A historical production SHA | `1f8e09136a367354eb57c309d3b20152e50e30f5` @ `20261207204716_v4994` |
| P1 production re-verification | **NOT_PERFORMED** (read-only deploy not authorized) |

## Governance

Coordinator V1/V1.1/V1.2 conventions apply via `AGENTS.md` and `CURSOR_PROJECTS_COORDINATOR.md`. No new orchestration mechanisms introduced in P1.

## Authorization boundaries (P1)

| Authorized | Prohibited |
|------------|------------|
| Target architecture docs | Application code |
| Logical persistence design | Prisma migrations |
| Contracts & acceptance criteria | Production mutations |
| Owner Decision reconciliation | P2 binding plan / implementation |
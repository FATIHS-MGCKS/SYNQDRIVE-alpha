# MOI P0 — Findings reconciliation vs Owner decisions

**Date:** 2026-12-11

## Root causes (preserved)

| RC | Finding | Owner decision coverage |
|----|---------|-------------------------|
| RC-1 | Monolithic `PROGRESS_LEDGER.md` merge conflicts | MOI-OD-006 event fragments + generated view |
| RC-2 | No technical merge exclusivity | MOI-OD-001, OD-002, OD-008, OD-004 |
| RC-3 | Stale green CI on non-mergeable candidates | MOI-OD-003, OD-015, Coordinator §8 alignment |
| RC-4 | High `main` advancement / contention | MOI-OD-001 queue, OD-010 scheduling, OD-015 CI governance |
| RC-5 | Branch reconciliation invalidates exact-HEAD cert | MOI-OD-003 dual attestation, OD-005 coordinated sync |
| RC-6 | `allow_update_branch` disabled | MOI-OD-005 enable only post-admission + Owner admin |

## Additional P0 observations (reconciled)

| Observation | Reconciliation |
|-------------|----------------|
| Incomplete branch protection visibility (403) | MOI-OD-009 Owner export prerequisite |
| Native MQ constraints (user account) | MOI-OD-002 modular path; not default |
| No persistent merge queue | MOI-OD-001, OD-002 P3+ |
| Missing controller recovery / durable state | P1 blockers; MOI-OD-007, OD-013 |
| Unverified Cursor autonomous wake | MOI-OD-007 honest limitation |
| Shared Prisma / manifest write hotspots | Out of MOI scope; MOI reduces ledger hotspot via OD-006 |
| CI utilization / redundant certification | MOI-OD-015; baseline in P8 — **do not** claim all 143/38 runs were waste |
| Governance V1.1 | **MERGED** #2617 @ `dbe573fb3` on `main`; binding activation closeout pending (coordinator header); MOI-OD-011 |

Historical incident evidence files remain **immutable**; this document is **current reconciliation** only.
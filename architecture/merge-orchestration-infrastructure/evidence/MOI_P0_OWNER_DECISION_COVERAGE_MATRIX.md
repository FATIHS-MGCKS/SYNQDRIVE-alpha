# MOI P0 — Owner decision coverage matrix

**Operation:** `SYNQDRIVE_MOI_P0_OWNER_DECISION_CONSOLIDATION_AND_FINAL_CERTIFICATION` · **Date:** 2026-12-11

| Decision | Binding requirement (summary pointer) | P0 finding / RC | Future phase | Acceptance criterion | Required evidence |
|----------|--------------------------------------|-----------------|--------------|---------------------|-------------------|
| MOI-OD-001 | Central enforced merge authority; Normal Mode exclusivity | RC-2, incidents | P1 demo; P3/P8 cert | No concurrent competing merges in Normal Mode during certified operation | Load test + audit log; negative merge attempt blocked |
| MOI-OD-002 | Repo-native controller; modular MQ path | MQ ineligible on user account (observed) | P1 feasibility; P3 foundation | Exclusive merge demonstrated on free tier | P1 report; permission matrix |
| MOI-OD-003 | Dual PR-HEAD + integration-SHA attestation | RC-3, RC-5, stale green CI | P4 certification engine | Equivalence certified integration ≡ merged content | Attestation records; diff/hash proof |
| MOI-OD-004 | Autonomous merge via central authority only | RC-2 | P3/P4 | Machine-verifiable auth; default deny | Auth token audit; denied unauthorized merge |
| MOI-OD-005 | `allow_update_branch` post-admission only | RC-6 | P7 after Owner admin | HEAD freeze honored; no gate weakening | Ruleset export; before/after tests |
| MOI-OD-006 | Event ledger + generated view | RC-1 | P5; P1 mode contract | Zero manual edits to generated view in Normal Mode | CI ledger validator; event fragments |
| MOI-OD-007 | Watchdog detect/recover/notify | Unverified Cursor wake | P6 | Recovery funnel classified; no direct watchdog merges | Runbook; simulated stall drill |
| MOI-OD-008 | Free MOI App; EUR 0 budget | Cost policy | P1 billing verify; P7 | No incremental charges; fail-closed on cost risk | Billing snapshot; budget guard tests |
| MOI-OD-009 | Ruleset audit via Owner export | Protection API 403 gap | P1 prerequisite | Positive/negative enforcement tests | Owner export + agent reconciliation |
| MOI-OD-010 | ≥10 workstream design target | CI fan-out #2615 | P8 load cert | Measured concurrency on free resources | Load test report |
| MOI-OD-011 | V1.1 via #2617; V1.2 proposed | V1.1 **ACTIVE** on main | V1.2 draft only | No V1.2 activation in P0 | #2617 `dbe573fb3`; #2627 `f223169f5`; closeout evidence |
| MOI-OD-012 | Master plan before implementation | — | P2 admission | 100% OD + findings in admitted plan SHA | Admitted plan hash; Owner sign-off |
| MOI-OD-013 | Normal vs Legacy Fallback | Business continuity | P1/P9 transition | Single active merge authority; safe revert | Mode transition drill |
| MOI-OD-014 | Existing infra only | — | P1 | No prohibited external services | Architecture compliance checklist |
| MOI-OD-015 | CI efficiency governance | Redundant runs hypothesis | P8 baseline | Measurable avoidable CI reduction without gate drop | Telemetry baseline; matrix enforcement |

**Coverage:** 15 / 15 decisions mapped.
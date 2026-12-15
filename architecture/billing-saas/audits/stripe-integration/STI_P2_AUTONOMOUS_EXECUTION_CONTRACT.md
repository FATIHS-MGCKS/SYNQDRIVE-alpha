# STI-P2 — Autonomous execution contract (future phase)

**Status:** Planning + MP closeout — `AUTONOMOUS_MERGE_AUTHORIZED=NO`, `IMPLEMENTATION_AUTHORIZED=NO`, `AUTONOMOUS_EXECUTION_ACTIVE=NO`

## Authorization layers (MP-F02)

| Layer | Granted by this closeout? | Notes |
|-------|---------------------------|-------|
| Master planning | Prior operation + this closeout | Documentation only |
| Owner Plan Admission | **NO** — separate explicit step | Once per admitted plan SHA |
| Autonomous implementation eligibility | **Defined, not activated** | Per-PR predicates after admission |
| Autonomous repository merge eligibility | **Defined, not activated** | CI exact-head + independent review |
| External Stripe Test Mode **mutation** | **NO** | Owner authorization per cert **run** |
| Production deploy / live Stripe | **NO** | DSRG + Owner |
| OPD-04 production catalog consumer | **NO** | Owner only |

Ordinary implementation PRs in `STI_P2_EXECUTION_PHASE_REGISTER.json` v2 are **eligible** for Coordinator autonomous execution and merge **after** Owner Plan Admission and satisfaction of PR dependencies — **without** repeated Owner approval per slice.

## SF1 vs PR-003 (MP-F01)

- **PR-003** merge admission: OWNER_PLAN_ADMISSION + PR-002 + sealed contracts + SUB ingress milestone. **Does not** require completed `CBE-GATE-SF1`.
- **SF1 certification** follows PR-003 (+ peer CAT evidence) at repository level; **no production deploy** required.
- **PR-010+** implementation merge admission requires **SF1 certified**.

## PR-024 harness distinction

- Implementing harness code: autonomous-eligible after Owner Plan Admission.
- Executing harness against Stripe API: **SEPARATE_OWNER_AUTHORIZATION** (`STRIPE_TEST_MODE_WRITE`).

## Coordinator responsibilities

- Pin admitted plan commit SHA after Owner Plan Admission
- Delegate Workers per PR `filesInScope` in execution register v2
- Exact-head CI attestation (V1.2 §24) including P2B.5 when applicable
- Fail-closed if SF1 bypass attempted for financial slices

## Merge eligibility (fail-closed)

- Scope matches PR register file boundaries
- Critical CI success on exact PR head
- SF1 respected for gated PRs
- Peer review for PR-003, PR-010
- No live Stripe without authorization

## Cross-workstream

SUB sign-off on PR-003, PR-010, PR-016 per `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md`.
# POPS-P2 — SUPPLEMENTARY ARCHITECTURE DECISION AMENDMENTS

**Operation:** `SYNQDRIVE_POPS_P2_MASTER_IMPLEMENTATION_PLAN`  
**Status:** Planning artifact — implementation **not** authorized.

## Authority

Canonical P1 specification: [`../p1/`](../p1/). This P2 document adds **implementation sequencing**, **subphase ownership**, and **OD-12…19** obligations.

## Implementation mapping

See [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) and [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md).

## Reconciliation matrix (supplementary decisions)

| OD | P1 anchor | Binding change | Contracts affected |
|----|-----------|----------------|-------------------|
| OD-12 | `07_` retention placeholder | Tiered worker + 12mo/90d/36mo | Persistence, investigation, diagnostics |
| OD-13 | `06_`, `08_`, `09_` | Scenarios A–D + admin reopen | Lifecycle API, ingestion, metrics |
| OD-14 | `29_` slug sketch | Full `21_` capability map | All ops routes |
| OD-15 | SEC export deferred | Three profiles + step-up | Export service, audit |
| OD-16 | `22_` per-user progress | Shared canonical checklist | Investigation tables |
| OD-17 | HEALTH maintenance sketch | Scoped suppression without monitoring off | Health read + attention |
| OD-18 | `33_` M1 parallel periods | **Direct cutover** after cert | Migration, flags, adapters |
| OD-19 | DSRG separate | Autonomy stops before deploy | RELEASE operation |

Historical P1 certification files (`40_`, `41_`) remain **immutable** evidence.

## Acceptance

Terminal requirements: [`41_TERMINAL_CERTIFICATION_REQUIREMENTS.md`](41_TERMINAL_CERTIFICATION_REQUIREMENTS.md). Per-phase tests: [`37_MASTER_TEST_AND_REGRESSION_PLAN.md`](37_MASTER_TEST_AND_REGRESSION_PLAN.md).

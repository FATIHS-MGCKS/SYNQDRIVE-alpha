# POPS-P2 — DATABASE MIGRATION MASTER PLAN

**Operation:** `SYNQDRIVE_POPS_P2_MASTER_IMPLEMENTATION_PLAN`  
**Status:** Planning artifact — implementation **not** authorized.

## Authority

Canonical P1 specification: [`../p1/`](../p1/). This P2 document adds **implementation sequencing**, **subphase ownership**, and **OD-12…19** obligations.

## Implementation mapping

See [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) and [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md).


## P2 bounded implementation scope

**Subphases:** POPS-P4.1,POPS-P12.1

Expand-only Prisma migrations, representative data drill OD-18

**Migration DAG (acyclic):** POPS-P12.1 drills run with **legacy projection still authoritative in production**; POPS-P12.2 closes cutover certification after bilateral PASS; **POPS-P11.5 production activation** follows P12.2 — no `P11.5 → P12.1` hard edge.

## Acceptance

Terminal requirements: [`41_TERMINAL_CERTIFICATION_REQUIREMENTS.md`](41_TERMINAL_CERTIFICATION_REQUIREMENTS.md). Per-phase tests: [`37_MASTER_TEST_AND_REGRESSION_PLAN.md`](37_MASTER_TEST_AND_REGRESSION_PLAN.md).

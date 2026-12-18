# VSN P1 — dependency and certification gates

Inherits P0 [`P0_DEPENDENCY_GATES.md`](../p0-reconciliation/P0_DEPENDENCY_GATES.md). **P1 design does not close blockers.**

## G1 — Conceptual P1 architecture (this deliverable)

| Item | Post-P1-design status |
|------|------------------------|
| Target architecture document | **DELIVERED** — [`VSN_P1_TARGET_ARCHITECTURE.md`](../../plans/VSN_P1_TARGET_ARCHITECTURE.md) |
| Two-tab IA | **DESIGNED** — Owner **VSN-OD-01** |
| Single authority model | **DESIGNED** |
| HM alignment | **BOUND** — no reopen |
| Owner decision register | **DELIVERED** — choices open |

**G1 verdict:** **READY_FOR_OWNER_REVIEW** (not implementation).

## G2 — P1 final certification (unchanged blockers)

| Item | Notes |
|------|-------|
| Native OBSERVED production proof | Still **BLOCKER** |
| Consumer bypass remediation plan | **PARTIAL** — migration phases defined |
| CH production counts | **BLOCKER** |
| HM production parity | **BLOCKER** |
| UI runtime verification | **BLOCKER** until impl + Clerk test env |

**G2 verdict:** **NOT_READY**

## G3 — Catalog scope freeze (unchanged)

Requires **VSN-OD-03**, **VSN-OD-07**, **VSN-OD-08** Owner decisions + imports.

**G3 verdict:** **NOT_READY** — explicit: **no freeze in P1 design PR**.

## G4 — P2 master plan admission

Requires: Owner **P1 architecture sign-off**, G2/G3 progress per Owner scope, **VSN-OD-10**.

**G4 verdict:** **NOT_READY**

## G5 — Implementation start

**DENIED** — `IMPLEMENTATION_AUTHORIZED=NO`.

## G6 — Production certification

**NOT_STARTED** — HM deploy + DSRG attestation.

## P1-specific gate extensions

| Gate | Criterion | Owner? |
|------|-----------|--------|
| **G1a** | Owner approves VSN-OD register subset needed for first impl slice | Yes |
| **G1b** | FEUX sign-off on two-tab redesign (Master Admin product authority) | Yes |
| **G2a** | Consumer registry matches runtime tracing for pilot modules | No (engineering) |
| **G3a** | Mapping registry covers Owner-selected catalog scope | Yes |

## HM workstream coupling (read-only)

| HM milestone | VSN dependency |
|--------------|----------------|
| HM-P4 on production | HM empirical paths testable |
| HM-P5 connectivity | VSI current availability for HM |
| HM-P8 | Production HM baseline reconciliation |
| HM-P6 | Separate from VSN/VSI tabs — no nav conflict per **VSN-OD-01** |
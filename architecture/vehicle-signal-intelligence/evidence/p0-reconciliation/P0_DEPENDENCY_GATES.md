# P0 reconciliation — explicit dependency gates

Each row: unresolved item, evidence on hand, gap, owner decision, milestone.

Legend: **BLOCKER** = must close before gate; **DEFERRAL** = may proceed with documented constraint.

## Gate G1 — Conceptual P1 architecture design

| Item | Status | Evidence | Remaining | Workstream | Milestone | Owner? |
|------|--------|----------|-----------|------------|-----------|--------|
| Canonical 21-key model | **CLOSED** | `canonical-signal-keys.ts` | — | VSN | P0 recon | No |
| Two-tab Master target vs 7-tab UI | **OPEN** | `VsiMasterIntelligenceView.tsx:288-320` | IA / routing design | VSN + FEUX | P1 design | **Yes** |
| One-provider semantics | **CLOSED (docs)** | `P0_HM_ARCHITECTURE_ALIGNMENT.md` + HM-OWN-04/10 | Reopen HM-OWN rows | **Denied** — admitted plan | P1 design must conform | **Yes** |
| Legacy multi-link / dual HM app code | **TRACKED** | Same + HM-P2/P3 | Production cohort repair | HM workstream | Pre impl | **Yes** |
| HM official matrix | **DEFERRAL** | Seed + docs inventory | Authorized Airtable/export | HM + VSN | Pre catalog freeze | **Yes** |
| Fleet `availableSignals` union | **DEFERRAL** | Per-link P3A (8 natives prod) | Authorized discovery or sweep | VSN | P1 design OK with bounds | Optional |
| FSD OBSERVED semantics | **CLOSED** | Zero native OBSERVED prod | — | VSN | P0 recon | No |

**G1 verdict:** **MAY_PROCEED** for conceptual P1 architecture **with documented constraints** (no catalog freeze, no implementation).

## Gate G2 — P1 final certification

| Item | Status | Blocks |
|------|--------|--------|
| Native OBSERVED production proof | **BLOCKER** | Certifying “proven capability” |
| Exhaustive consumer bypass map | **BLOCKER** | Normalization cutover safety |
| Production CH row counts | **BLOCKER** | Mirror / HF claims |
| Production vs `main` HM deploy parity | **BLOCKER** | HM runtime claims |
| Master UI runtime verification | **BLOCKER** | UX / contract bugs |

**G2 verdict:** **NOT_READY**

## Gate G3 — VSN catalog scope freeze

| Item | Status |
|------|--------|
| HM versioned reference import | **BLOCKER** |
| Fleet DIMO declared union at scale | **BLOCKER** |
| Duplicate normalization retirement plan | **BLOCKER** |

**G3 verdict:** **NOT_READY**

## Gate G4 — P2 master plan admission

Depends on G2 + G3 + Owner VSN target architecture sign-off.

**G4 verdict:** **NOT_READY**

## Gate G5 — Implementation start

`IMPLEMENTATION_AUTHORIZED=NO` until Owner admits P1 implementation + gates G2/G3 for in-scope slices.

**G5 verdict:** **DENIED**

## Gate G6 — Production certification

Requires deployed HM-P4 (or scoped feature), reconciliation SQL/CH on **post-deploy** SHA, and Owner production attestation per DSRG.

**G6 verdict:** **NOT_STARTED**
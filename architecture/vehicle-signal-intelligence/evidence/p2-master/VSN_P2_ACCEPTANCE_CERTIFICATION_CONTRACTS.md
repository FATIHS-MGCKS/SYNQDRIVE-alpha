# VSN P2 — acceptance and certification contracts

Uses **existing gates only**. Autonomy reconciliation: [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md).

## Unified admission (replaces per-phase G5)

| Contract | When | Owner? |
|----------|------|--------|
| Independent **P2 plan** review | Before charter | Reviewer |
| **G4 + G5** unified charter | PH0.2 | **Yes (once)** |
| Autonomous merge to `main` | Per phase merge gate + §9 | No (Coordinator) |
| **G3** catalog freeze | Separate milestone | **Yes** |
| **G6** / deploy | PH8.5 | **Yes** |

## Per-phase exit contracts

| Phase | Must pass before phase merge |
|-------|------------------------------|
| PH0 | Charter template filed; 48-subphase matrix; MOI fragment |
| PH1 | HM closeout attestation; prod recon; exclusivity owner; no HM code diff |
| PH2 | Full PH2 subphases; G3b; **VSN-P1R-06** verified on tooling |
| PH3 | Migrate local; VSN tests; **VSN-P1R-04/08**; independent tech+security review |
| PH4 | VSI + registry guard tests |
| PH5 | Per module G2a; **VSN-P1R-01** before M4 merge |
| PH6 | `i18n:check`; E2E; **G1b**; independent UI/FEUX review |
| PH7 | Exact-HEAD CI; RBAC specs |
| PH8 | Four G5 bindings rollup; P0 G2 per scope; PH8.3 review; **not** deploy |

## G5 binding conditions (define → verify)

| ID | Define by | Verify before merge / cutover |
|----|-----------|-------------------------------|
| VSN-P1R-01 | PH1.3 | PH5 M4; PH8.1 |
| VSN-P1R-04 | PH3.5 design | PH3 merge |
| VSN-P1R-06 | PH2.4 | PH2 tooling merge |
| VSN-P1R-08 | PH3.4 | PH3 merge |

## G3 catalog freeze (separate Owner milestone)

- **OD-08** subset approved.
- **G3a** + **G3b** on subset.
- Does **not** require full G2 OBSERVED for declared metadata.

## Independent review touchpoints (not PH8-only)

| Touchpoint | Trigger | Blocking for merge? |
|------------|---------|---------------------|
| P2 plan | This reconciliation | Before unified admission |
| PH2 import tooling | Executable import merged | **Yes** |
| PH3 | First VSN schema/API merge | **Yes** |
| PH5 | First M4 cutover PR | **Yes** |
| PH6 | Master intelligence UI phase | **Yes** (incl. G1b outcome) |
| PH8.3 | Program closeout | **Yes** for final cert PR |

Uses existing **G1c** class reviews; **no new gate IDs**.

## G6 production certification

- Owner deploy per DSRG with CI on requested SHA.
- Post-deploy read-only reconciliation (PH1.4 pattern).
- **MERGED ≠ DEPLOYED ≠ PRODUCTION_VERIFIED**.
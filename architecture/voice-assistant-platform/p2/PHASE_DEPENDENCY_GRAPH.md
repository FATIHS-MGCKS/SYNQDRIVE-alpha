# VAI P2 — Phase dependency graph

**Constraint:** Acyclic. Planning phases do not require unimplemented runtime proofs.

```mermaid
flowchart TB
  subgraph admit [Admission gates]
    B[VAI-OD-PLAN-ADMIT lifecycle B]
  end
  A[VAI-P2-PH-A Foundation]
  Bp[VAI-P2-PH-B Provider]
  C[VAI-P2-PH-C Master Admin]
  D[VAI-P2-PH-D Commercial]
  E[VAI-P2-PH-E Communication Center]
  F[VAI-P2-PH-F MCP Tools]
  G[VAI-P2-PH-G Security Privacy]
  H[VAI-P2-PH-H Analytics Ops]
  I[VAI-P2-PH-I Migration Cert]
  J[VAI-P2-PH-J Production Release]
  B --> A
  A --> Bp
  A --> C
  A --> D
  Bp --> E
  D --> E
  A --> F
  Bp --> F
  E --> F
  A --> G
  C --> G
  D --> G
  D --> H
  C --> H
  G --> H
  Bp --> I
  C --> I
  E --> I
  F --> I
  G --> I
  H --> I
  I --> J
```

## Parallel execution (post-admission)

| Parallel track | Phases | Constraint |
|----------------|--------|------------|
| Track 1 | **C** Master (FE-heavy) | After **A**; **DEFERRAL-06 baseline** before **C-01..C-02,C-04** implementation; **C-05** target UX |
| Track 2 | **B** Provider | After **A**; **RO-VAI-03** before **B-05** binding cutover implementation |
| Track 3 | **D** Commercial | After **A**; **DEFERRAL-05** + **RO-VAI-04** before **D-05 admission**; free **D-02/E-02** parallel |
| Track 4 | **E** Org UX | After **B** webhook stable + **D** entitlement contracts drafted |
| **I** | Integration | Joins all tracks before **J** |

**MOI:** Each admitted subphase = isolated branch + exact-head CI; no cross-phase branch sharing without Coordinator integration commit.

## Subphase partial order (not shown as phase cycles)

- **F-03** may start after **F-02** but **cannot exit** until **G-01** passes (protection enforcement for tool writes).
- **C-03** requires **D-01** contract design lock before Pricebook editor integration (see execution matrix).
- **C-01..C-02,C-04** require **DEFERRAL-06 baseline** evidence (RO-VAI-05) before Master Voice redesign **implementation** starts.
- **D-05** requires **DEFERRAL-05** closed + **RO-VAI-04** before paid commercial **implementation** is admitted.
- **E-02** paid checkout requires **D-05** completion + **DEFERRAL-05** (cannot bypass mapping gate).

Phase-level **F** and **G** remain parallel after **A**/**E**/**D** prerequisites; the Coordinator must honor partial-order rows in [`PHASE_EXECUTION_MATRIX.md`](PHASE_EXECUTION_MATRIX.md) when scheduling subagents.

## Voice CI bootstrap (non-circular)

**A-05** introduces a path-filtered Voice workflow; **VAI-OD-PLAN-ADMIT** (lifecycle **B**) does **not** require **A-05** completion. Until **A-05** ships, **P2B.5** remains the merge certification authority. Plan admission does not create a circular dependency on Voice CI existing before admission.

## Production topology / PSTN (phase J — acyclic)

```text
I-04 (non-prod cert) → J-03 (productive PSTN canary, scoped routing) → J-04 (final binding topology) → J-05 (general release)
```

**J-04** must not precede **J-03** (DEFERRAL-04 before binding activation per ODC-VAI-001 F+).
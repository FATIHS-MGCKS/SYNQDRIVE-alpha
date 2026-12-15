# POPS workstream — phase boundaries (binding vocabulary)

| Phase | Purpose | Authorized outputs |
|-------|---------|-------------------|
| **P0A** | Discovery | Findings, authority matrix, candidate scope |
| **P0B** | Independent deep audit | Verified IST state, traceability, candidate P1 decisions |
| **P1** | Target architecture + approved Owner Decisions | Specs, logical models, contracts, acceptance criteria |
| **P2** | **Master implementation plan only** | Phased plan, sequencing, estimates, admission gates — **no product code** |
| **Plan admission** | Explicit Owner authorization | Binds which P3+ phases may execute |
| **P3+** | Authorized implementation | Code, migrations, tests per admitted plan |
| **FINAL** | Terminal certification | Evidence package |
| **RELEASE** | Production deploy | Separate DSRG Owner deploy instruction |

## Wording rule (P1 docs)

| Avoid (ambiguous) | Prefer |
|-------------------|--------|
| “Implement in P2” | “**Planned in P2** master plan; **implement in authorized P3+**” |
| “P2 migration” | “**Migration architecture**; execution in authorized implementation phase” |
| “ADDRESS_IN_P2” (disposition) | “**COVERED_BY_ARCHITECTURE**; **implement + verify in P3+** per admitted plan” |

Traceability matrix `34_` dispositions will use phased obligation columns in the certification pass (`41_`).
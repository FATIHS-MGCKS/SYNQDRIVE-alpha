# MOI P0 — Cross-decision consistency review (C01–C20)

**Date:** 2026-12-11 · **Owner decisions:** 15/15 APPROVED (modified options)

| ID | Tension | Reconciliation | P1 blocker |
|----|---------|----------------|------------|
| C01 | Central exclusivity vs Legacy Fallback autonomous merges | **Mutually exclusive modes** (MOI-OD-013): Normal = central only; Legacy = MOI off + prior Coordinator model; never both active | MOI-P1-BLK-MODE-EXCLUSIVITY if dual authority possible |
| C02 | Fail-closed vs business continuity | Legacy Fallback is the **approved** continuity path — not gate weakening | — |
| C03 | Normal ledger via controller vs Fallback ledger | **Explicit P1 contract** required (MOI-OD-006); preserve append-only fragments both modes | **MOI-P1-BLK-LEDGER-MODE** |
| C04 | PR HEAD vs integration SHA evidence | **Dual attestation** (MOI-OD-003); selective recert matrix (MOI-OD-015) | P4 design |
| C05 | Evidence reuse vs mandatory CI/review | Reuse only when matrix + technical validation allow; otherwise renew | P4/P15 matrix implementation |
| C06 | HEAD freeze vs recovery branch updates | Frozen only during final certification; coordinated recovery outside window (OD-005, OD-007) | — |
| C07 | GitHub App privileges vs no admin self-auth | Least privilege app; **no** ruleset self-mutation; Owner for admin (OD-008, OD-009) | Permission matrix P1 |
| C08 | Ruleset enforcement vs gate preservation | Positive **and** negative tests; fail-closed (OD-009) | Owner export prerequisite |
| C09 | Autonomous recovery vs Owner admin changes | Recovery **requests** only; admin remains Owner-required (OD-004, OD-011) | — |
| C10 | Watchdog vs Cursor wake-up | Document limitation; notification/escalation if wake unavailable (OD-007) | **MOI-P1-BLK-WAKE** if assumed |
| C11 | 10 WS target vs free capacity | Design target ≠ paid expansion; measure in P8 | **MOI-P1-BLK-CAPACITY** if <10 infeasible without cost |
| C12 | Zero cost vs Actions/API/Cursor limits | Cost guard + existing entitlement only (OD-008, OD-014, OD-015) | **MOI-P1-BLK-COST** |
| C13 | V1.1 (#2617) vs MOI V1.2 | V1.1 activation **after** cert merge; V1.2 **proposed** only in P0 (OD-011) | — |
| C14 | Immutable plans vs governance updates | Admitted SHA frozen; additive Coordinator/MOI amendments via Owner (OD-012) | — |
| C15 | Exclusive merge vs crash/stale lease | Durable queue + lease fencing + idempotent merge (P1/P3) | **MOI-P1-BLK-DURABLE-STATE** |
| C16 | Integration candidate vs merged content | Demonstrated equivalence (OD-003) | P4 acceptance tests |
| C17 | Controller auth vs self-modifying governance | Controller **cannot** amend governance or install self without Owner (OD-004, OD-012) | — |
| C18 | Workstream migration vs historical evidence | Preserve frozen ledger rows + certification artifacts (OD-012, OD-013) | Migration plan P9 |
| C19 | Repo-native state vs concurrency/recovery | Repository-native durable state feasibility in P1 (OD-002, OD-014) | **MOI-P1-BLK-DURABLE-STATE** |
| C20 | Privileged credentials vs untrusted PR code | Execution isolation; no PR code in privileged context (OD-008) | P7 security review |

**Unresolved architectural contradictions:** **NONE** at P0 documentation level — technical feasibility items classified as **P1 blockers** where noted.
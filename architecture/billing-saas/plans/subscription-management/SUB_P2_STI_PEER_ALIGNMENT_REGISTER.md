# SUB-P2 — STI peer alignment register

**Peer plan HEAD verified:** `0397638a10f555261248bcfb0b6c435bc79877cc` (branch `cursor/sti-p2-master-implementation-plan-76b8`, PR [#2730](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2730)).  
**SUB does not edit STI-owned planning files.**

## Confirmed aligned

| Topic | SUB artifact | STI register evidence | Status |
|-------|--------------|----------------------|--------|
| SF1 producers | `SUB_P2_SF1_FOUNDATION_EXECUTION_PLAN.md` | `sf1AdmissionReconciliation` — PR-003 not blocked by completed SF1 | ALIGNED |
| Sync listener + adapter | Combined graph | STI-P2-PR-003 only (no STI-P2-PR-004) | ALIGNED |
| Discount command before projection | SUB-P2-PR-029 → `MILESTONE-SUB-DISCOUNT-COMMAND` → STI-P2-PR-010 | `SUB-discount-command-contract` dependency | ALIGNED |
| Exclusive ownership | `SUB_P2_COMPONENT_OWNERSHIP_MATRIX.md` | STI scope exclusions | ALIGNED |
| OPD-04 prod catalog | Release plan | STI-P2-PR-022 `opd04Disposition` | ALIGNED |

## Remaining discrepancies (peer action required)

| ID | Issue | Responsible | Required peer action | Blocks Owner Plan Admission |
|----|-------|-------------|----------------------|----------------------------|
| PA-01 | Bilateral sign-off on combined graph | STI | Confirm edges in STI_P2_FOUNDATION_DEPENDENCY_GRAPH.json match `SUB_P2_COMBINED_SUB_STI_DEPENDENCY_GRAPH.json` | YES |
| PA-02 | CAT-01/02 vs ACC-CAT naming in STI PR-003 | STI | Map acceptance IDs to canonical CAT-01..05 in STI certification rows | NO (documentation) |
| PA-03 | STI-P2 #2730 merge to `main` | Owner | Merge peer planning PR | YES |

## Invalid references corrected in SUB pack (MP-SUB-01)

- Removed **STI-P2-PR-004** sync consumer reference → **STI-P2-PR-003** per STI execution register v2.

**`JOINT_SUB_STI_PLAN_READINESS`:** PENDING — PA-01, PA-03 open.  
**`INTERNAL_SUB_PLAN_READINESS`:** PASS_WITH_PEER_ALIGNMENT_PENDING (see `SUB_P2_FINAL_PLAN_CERTIFICATION.md`).
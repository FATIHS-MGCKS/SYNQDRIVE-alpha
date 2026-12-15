# SUB-P2 — STI peer alignment register

**Peer plan merge verified:** `ef8c38bb77603bcb98df0c3b2737ede39ab2c791` on `main` ([#2730](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2730), merged).  
**SUB does not edit STI-owned planning files.**

## Confirmed aligned

| Topic | SUB artifact | STI register evidence (post-merge) | Status |
|-------|--------------|--------------------------------------|--------|
| SF1 producers | `SUB_P2_SF1_FOUNDATION_EXECUTION_PLAN.md` | `sf1AdmissionReconciliation` — PR-003 not blocked by completed SF1 | ALIGNED |
| Sync listener + adapter | Combined graph v3 | STI-P2-PR-003 only (no STI-P2-PR-004) | ALIGNED |
| Discount command before projection | SUB-P2-PR-029 → `MILESTONE-SUB-DISCOUNT-COMMAND` → STI-P2-PR-010 | STI-P2-PR-010 `dependencies`: `SUB-discount-command-contract` | ALIGNED |
| Financial activation vs merge | `GATE-FINANCIAL-ACTIVATION-CAT-03` | STI provider projection + ACC-CAT-03; no reverse edge to SUB-P2-PR-029 | ALIGNED |
| Exclusive ownership | `SUB_P2_COMPONENT_OWNERSHIP_MATRIX.md` | STI scope exclusions | ALIGNED |
| OPD-04 prod catalog | Release plan | STI-P2-PR-022 `opd04Disposition` | ALIGNED |
| Lifecycle ingress handoff | `MILESTONE-SUB-LIFECYCLE-INGRESS` | `SUB_INGRESS_MILESTONE` → STI-P2-PR-003 in `STI_P2_FOUNDATION_DEPENDENCY_GRAPH.json` | ALIGNED |

## Peer alignment actions

| ID | Issue | Status | Evidence |
|----|-------|--------|----------|
| PA-01 | Bilateral sign-off on combined graph | **OPEN** (structural cross-read PASS; no bilateral attestation row in-repo) | SUB `SUB_P2_COMBINED_SUB_STI_DEPENDENCY_GRAPH.json` v3 ↔ STI `STI_P2_FOUNDATION_DEPENDENCY_GRAPH.json` @ `ef8c38bb…` |
| PA-02 | CAT vs ACC-CAT naming in STI PR-003 | OPEN (documentation) | STI `ACC-CAT-*` maps to canonical CAT-01..05 in SUB pack |
| PA-03 | STI-P2 #2730 merge to `main` | **MERGED** | `ef8c38bb77603bcb98df0c3b2737ede39ab2c791` |

## PA-01 structural verification (not bilateral sign-off)

| Check | Result |
|-------|--------|
| STI-P2-PR-010 admission requires `SUB-discount-command-contract` | Matches SUB milestone `MILESTONE-SUB-DISCOUNT-COMMAND` producer SUB-P2-PR-029 |
| STI-P2-PR-003 peer ingress | Matches `MILESTONE-SUB-LIFECYCLE-INGRESS` acceptance edge |
| No STI-P2-PR-004 in either pack | PASS |
| Combined graph acyclic (implementation + gate evidence) | `completeGraphAcyclic=true` in graph v3 |

**`JOINT_SUB_STI_PLAN_READINESS`:** PENDING — **PA-01 bilateral sign-off** remains open (PA-03 satisfied).  
**`INTERNAL_SUB_PLAN_READINESS`:** PASS_WITH_PEER_ALIGNMENT_PENDING (see `SUB_P2_FINAL_PLAN_CERTIFICATION.md`).
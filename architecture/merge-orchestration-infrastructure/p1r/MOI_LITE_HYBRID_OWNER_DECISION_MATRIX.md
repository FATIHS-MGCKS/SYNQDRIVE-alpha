# MOI Lite Hybrid — Owner decision matrix (effective architecture)

**15/15 original decisions preserved.** **MOI-AMD-001 APPROVED.** Counts verified from rows below.

## Summary (must equal row totals)

| Classification | Count |
|----------------|-------|
| COMPLIANT_UNCHANGED | **7** |
| COMPLIANT_WITH_SIMPLIFIED_MECHANISM | **7** |
| CONDITIONAL_FEASIBILITY | **1** |
| OWNER_AMENDMENT_REQUIRED | **0** |
| NOT_FEASIBLE | **0** |
| **Total** | **15** |

---

| OD | Classification | Effective Lite mechanism |
|----|----------------|--------------------------|
| MOI-OD-001 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | App + ruleset + single merge workflow |
| MOI-OD-002 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | Repository-native workflows + intents |
| MOI-OD-003 | COMPLIANT_UNCHANGED | Dual attestation in merge job |
| MOI-OD-004 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | App executor + intent audit |
| MOI-OD-005 | COMPLIANT_UNCHANGED | LITE-01 + Owner `allow_update_branch` |
| MOI-OD-006 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | Same fragment contract; cert-before-merge |
| MOI-OD-007 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | Coordinator + minimal schedule |
| MOI-OD-008 | CONDITIONAL_FEASIBILITY | App + zero budget; runtime verify LITE-04 |
| MOI-OD-009 | COMPLIANT_UNCHANGED | O-01 reconciled; enforcement tests LITE-04 |
| MOI-OD-010 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | **MOI-AMD-001** intents + Actions queue |
| MOI-OD-011 | COMPLIANT_UNCHANGED | V1.1 active; V1.2 before Normal activation |
| MOI-OD-012 | COMPLIANT_UNCHANGED | **Lite** master plan admission (not full P2) |
| MOI-OD-013 | COMPLIANT_WITH_SIMPLIFIED_MECHANISM | Kill switch + ruleset profiles |
| MOI-OD-014 | COMPLIANT_UNCHANGED | Actions + repo-native only |
| MOI-OD-015 | COMPLIANT_UNCHANGED | Mutex + supersede cancel + matrix |

Approved amendment: [`../decisions/MOI_AMD_001_QUEUE_AND_INTENT.md`](../decisions/MOI_AMD_001_QUEUE_AND_INTENT.md)
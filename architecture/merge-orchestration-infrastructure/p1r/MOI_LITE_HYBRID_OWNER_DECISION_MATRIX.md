# MOI Lite Hybrid — Owner decision review matrix (15/15)

**No decisions amended in this review.** Classifications guide Lite Hybrid feasibility only.

## Summary counts (Lite Hybrid)

| Classification | Count |
|----------------|-------|
| COMPLIANT_UNCHANGED | 6 |
| COMPLIANT_WITH_SIMPLIFIED_MECHANISM | 7 |
| CONDITIONAL_FEASIBILITY | 2 |
| OWNER_AMENDMENT_REQUIRED | 0 (1 optional proposal) |
| NOT_FEASIBLE | 0 |

---

### MOI-OD-001 (C+) Central merge authority

| | |
|--|--|
| **Full MOI** | App + controller + queue engine |
| **Lite Hybrid** | App + ruleset + single merge workflow (concurrency mutex) |
| **Reuse** | Rulesets, App install |
| **Eliminated** | Separate controller process SM |
| **Equivalence** | Yes if negative merge tests pass |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** |

### MOI-OD-002 (B+) Repository-native controller

| | |
|--|--|
| **Full MOI** | Multi-file state + long-running controller |
| **Lite Hybrid** | Repository-native **workflows** + intent files — still no external service |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** |

### MOI-OD-003 (C+) Dual attestation

| | |
|--|--|
| **Full MOI** | Dedicated certification engine service |
| **Lite Hybrid** | Same gates inside merge job; reuse existing CI |
| **Classification** | **COMPLIANT_UNCHANGED** (mechanism simpler, requirements unchanged) |

### MOI-OD-004 (B+) Autonomous merge execution

| | |
|--|--|
| **Full MOI** | Controller executor + audit jsonl |
| **Lite Hybrid** | App merge in workflow; audit via intents + Actions logs |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** |

### MOI-OD-005 (A+) Smart branch sync

| | |
|--|--|
| **Lite Hybrid** | LITE-01; `allow_update_branch` Owner admin unchanged |
| **Classification** | **COMPLIANT_UNCHANGED** |

### MOI-OD-006 (B+) Event ledger

| | |
|--|--|
| **Lite Hybrid** | Same fragment schema as P1; merge workflow writes generated tail |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** |

### MOI-OD-007 (B+) Watchdog

| | |
|--|--|
| **Full MOI** | Broad detector matrix |
| **Lite Hybrid** | Coordinator V1.1 + scheduled reconciliation + notifications |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** (recovery depth reduced, detection preserved) |

### MOI-OD-008 (A++) GitHub App + zero cost

| | |
|--|--|
| **Lite Hybrid** | Same App; fewer moving parts |
| **Classification** | **CONDITIONAL_FEASIBILITY** (billing verify still required) |

### MOI-OD-009 (A+) Rulesets

| | |
|--|--|
| **Lite Hybrid** | Same Owner export prerequisite |
| **Classification** | **COMPLIANT_UNCHANGED** |

### MOI-OD-010 (B+) Ten workstreams

| | |
|--|--|
| **Full MOI** | Custom queue depth + backpressure |
| **Lite Hybrid** | Admit ≤10 active; native queue + intent overflow policy |
| **Classification** | **CONDITIONAL_FEASIBILITY** — see optional **MOI-AMD-001** |

### MOI-OD-011 (A+) Governance V1.1 / V1.2

| | |
|--|--|
| **Lite Hybrid** | V1.1 active; V1.2 additive proposal deferred |
| **Classification** | **COMPLIANT_UNCHANGED** |

### MOI-OD-012 (A+) Master plan admission

| | |
|--|--|
| **Lite Hybrid** | Requires **Lite** master plan (not full P2) before implementation |
| **Classification** | **COMPLIANT_UNCHANGED** |

### MOI-OD-013 (A++) Legacy fallback

| | |
|--|--|
| **Lite Hybrid** | Disable merge workflow + ruleset profile B; Coordinator merges |
| **Classification** | **COMPLIANT_WITH_SIMPLIFIED_MECHANISM** |

### MOI-OD-014 (A+) Existing infrastructure only

| | |
|--|--|
| **Lite Hybrid** | Actions + App only |
| **Classification** | **COMPLIANT_UNCHANGED** |

### MOI-OD-015 (B+) CI efficiency

| | |
|--|--|
| **Lite Hybrid** | Strong fit — integration mutex + supersede cancel |
| **Classification** | **COMPLIANT_UNCHANGED** |

---

## Optional Owner amendment proposal (not auto-approved)

```
AMENDMENT_ID=MOI-AMD-001
AFFECTED_OWNER_DECISION=MOI-OD-010
ORIGINAL_REQUIREMENT=persistent merge queue with fair scheduling
PROPOSED_REQUIREMENT=persistent **merge intent** records plus GitHub Actions concurrency queue for execution ordering (max 100 pending); overflow handled by reconciliation not silent loss
REASON=Native Actions queue is not a durable application FIFO store
BENEFIT=Eliminates custom queue engine while preserving intent survivability
TRADE_OFF=Best-effort ordering; 100 pending cap
SECURITY_IMPACT=Neutral if intents are trusted-write only
COST_IMPACT=EUR 0
RECOMMENDATION=Owner approve if adopting Lite Hybrid
STATUS=PENDING_OWNER_APPROVAL
```
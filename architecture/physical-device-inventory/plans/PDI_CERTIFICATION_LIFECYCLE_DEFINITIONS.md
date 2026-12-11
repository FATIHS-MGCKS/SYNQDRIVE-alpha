# PDI — Partial delivery vs terminal certification (binding vocabulary)

Coordinator **may merge independent implementation slices** when applicable per-PR gates pass. Terminal workstream claims must use the definitions below — **no unqualified COMPLETE or CERTIFIED** while mandatory admitted requirements remain unresolved.

| Term | Meaning | Allowed merge? | Allowed “PDI V2 complete” claim? |
|------|---------|----------------|----------------------------------|
| **IMPLEMENTATION_PARTIAL** | Admitted scope implemented for a phase/PR; gates for **that slice** pass (e.g. P5 hub merged, intel still fail-closed). | Yes, if admitted + CI + review | **No** |
| **DEPENDENCY_HOLD** | Capability intentionally **fail-closed** or **disabled in UX** pending `PDI-TD-*` or Owner scope (e.g. intel without step-up, install picker without search). | Yes for non-dependent slices | **No** for that capability |
| **IMPLEMENTATION_COMPLETE** | All **13** unique tasks in [`PDI_IMPLEMENTATION_TASK_INVENTORY.md`](PDI_IMPLEMENTATION_TASK_INVENTORY.md) **IMPLEMENTED** and **TESTED** at repository level; dependencies either satisfied **or** explicitly documented fail-closed shippers that do not waive final acceptance. | P8 merge candidate | **No** until P8 review |
| **CERTIFIED_REPOSITORY_SCOPE** | P8 closeout: independent final review **PASS** + mandatory exact-HEAD CI on closeout PR; all blocking findings closed **in repository**; cert matrix executed; ledger/authority updated. | PDI-PR-008 only | **Repository certified** — not production |
| **PRODUCTION_VERIFIED** | Separate read-only (or authorized write) production evidence per F-016 / DSRG — **not** implied by merge. | N/A | Required for operational claims |

## Mandatory dependency vs “complete”

| Capability | Until dependency resolved | Repository claim allowed |
|------------|---------------------------|---------------------------|
| Sensitive Intelligence reads | PDI-T-402 + IAM action mapped | **DEPENDENCY_HOLD** only — not “intelligence MFA complete” |
| Vehicle install picker | PDI-T-404 + VO contract | **DEPENDENCY_HOLD** — not “typeahead complete” |
| License plate visibility | PDI-T-303 + PDI-T-401 | **Default-deny** — never “plates available” without IAM proof |

## P7 vs P8 gates

- **PDI-P7 exit:** No open **blocking** findings in admitted implementation scope; cert matrix scenarios run; phase-specific holds **documented** with explicit vocabulary above.
- **PDI-P8 exit:** `CERTIFIED_REPOSITORY_SCOPE` for admitted plan only. **PRODUCTION_VERIFIED** remains **NOT_STARTED** until separate operation.

## Forbidden verdicts

- Equating fail-closed intel with finished MFA policy.
- Equating disabled/guarded install UI with finished vehicle search.
- Marking workstream **CERTIFIED** with open `DEPENDENCY_HOLD` on mandatory admitted requirements without Owner-approved scope deferral (recorded in decision register — **not** inferred here).
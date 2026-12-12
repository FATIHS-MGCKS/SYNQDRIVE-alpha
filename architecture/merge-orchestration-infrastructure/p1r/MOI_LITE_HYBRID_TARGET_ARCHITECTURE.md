# MOI Lite Hybrid — Owner-approved target architecture (binding direction)

| Field | Value |
|-------|-------|
| **ARCHITECTURE_DECISION** | `MOI_LITE_HYBRID_A_PLUS_C` |
| **STATUS** | **OWNER_APPROVED** (2026-12-12) |
| **IMPLEMENTATION_ADMISSION** | **NOT_ADMITTED** |
| **Supersedes** | Full-MOI P1 **implementation path** only — P1 docs remain historical evidence |

## Principles

`NATIVE_CAPABILITIES_FIRST` · `REUSE_BEFORE_DEVELOPMENT` · `MINIMUM_NECESSARY_CUSTOM_LOGIC` · `ZERO_ADDITIONAL_COST` · `MANDATORY_GATE_PRESERVATION` · `FAIL_CLOSED`

## Components (minimum)

| Component | Role |
|-----------|------|
| Merge intent store | Append-only trusted records — authorization durability |
| `moi-merge-integration.yml` | Dual attestation, App merge, audit |
| Actions `concurrency` | `group: synqdrive-main-integration`, `queue: max` |
| MOI GitHub App | Exclusive merge execution (Normal Mode, post-certification) |
| Ruleset profiles | Normal vs Legacy |
| Ledger fragments + render | MOI-OD-006; certified before merge |
| Coordinator V1.1 | Conflict recovery |
| Minimal schedule reconcile | Stalls, overflow intents, notifications |

**Eliminated (design direction):** custom queue engine; `controller.json` lease/fencing; standalone controller state machine runtime.

**Proof still required:** exclusive merge, cancellation safety, stale privilege, crash-after-merge, mode transitions (LITE-04).

## Integration and ledger sequence (CORRECTION-007)

1. Build **integration candidate ref** (branch or merge ref) including **finalized generated ledger tail** for this integration.
2. Run mandatory CI / dual attestation on **integration ref**.
3. **Merge** integration ref to `main` via App — **no** uncertified post-merge `main` edits.
4. Verify merged tree equals certified integration tree.

Legacy Mode: deterministic render CI updates generated view without merge authority.

## Governance V1.2

**Not activated** in documentation closeout. **LITE-04** Normal Mode activation **requires** binding Governance V1.2 integration before exclusive enforcement (may be deferred during LITE-01–03 shadow work).

## Next planning gate

`SYNQDRIVE_MOI_LITE_MASTER_IMPLEMENTATION_PLAN` — **not** created in this operation.
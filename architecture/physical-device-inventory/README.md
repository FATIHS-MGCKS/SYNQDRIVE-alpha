# Physical Device Inventory (PDI)

| Field | Value |
|-------|-------|
| **Module key** | `PHYSICAL_DEVICE_INVENTORY` |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` — PDI-P0 full discovery audit (2026-12-10) |
| **Domain** | **Core** — Master Admin operational hardware inventory |
| **Runtime** | `backend/src/modules/physical-device-inventory/` · Master UI `frontend/src/master/physical-device-inventory/` |
| **Product surface** | Master Admin → Fleet → **Physical Device Inventory** (`view=device-inventory`) |

Physical Device Inventory tracks **warehouse/hardware units** (Ruptela R1 and related models): intake, identity verification against DIMO serial mirrors, vehicle install assignments, lifecycle (uninstall, return, defective, lost, retire), and Master Admin identity-monitoring for R1 drift.

It is **not** the Vehicle & Device Connectivity runtime projection (`PhysicalDeviceState` on fleet connectivity) and **not** OEM/cloud provider onboarding (Vehicle Onboarding / HM / Smartcar).

## Mandatory entry documents

| Document | Role |
|----------|------|
| [AUDIT_MANIFEST.md](AUDIT_MANIFEST.md) | Scope, baseline SHA, audit phases |
| [CURRENT_STATE.md](CURRENT_STATE.md) | Repository current-state summary |
| [AGENT_CONTRACT.md](AGENT_CONTRACT.md) | Agent read-first and change duties |
| [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) | Owner decisions (OD-PDI-001–005) |
| [PDI_V2_TARGET_ARCHITECTURE.md](PDI_V2_TARGET_ARCHITECTURE.md) | P1 target architecture index |
| [plans/PDI_MASTER_IMPLEMENTATION_PLAN.md](plans/PDI_MASTER_IMPLEMENTATION_PLAN.md) | **P2 Master Implementation Plan V1.1** (merged `main` @ `eda00ed23`) |
| [plans/PDI_PLAN_ADMISSION_RECORD.md](plans/PDI_PLAN_ADMISSION_RECORD.md) | **Owner admission record** (effective `main` @ `eda00ed23`) |
| [evidence/PDI_P8_IMPLEMENTATION_EVIDENCE_INDEX.md](evidence/PDI_P8_IMPLEMENTATION_EVIDENCE_INDEX.md) | P3–P8 implementation evidence index |
| [evidence/PDI_P8_PRODUCTION_HANDOFF.md](evidence/PDI_P8_PRODUCTION_HANDOFF.md) | F-016 production handoff (no prod audit) |
| [governance/AUTHORITY_BOUNDARIES.md](governance/AUTHORITY_BOUNDARIES.md) | Cross-module ownership |
| [evidence/PDI_P0_FINDINGS_REGISTER.md](evidence/PDI_P0_FINDINGS_REGISTER.md) | P0 findings (canonical register) |
| [evidence/PDI_P0_FINAL_AUDIT_SEAL.md](evidence/PDI_P0_FINAL_AUDIT_SEAL.md) | P0 final audit seal |
| [evidence/PDI_P1_COMPLETION_EVIDENCE.md](evidence/PDI_P1_COMPLETION_EVIDENCE.md) | P1 closeout evidence |

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
```
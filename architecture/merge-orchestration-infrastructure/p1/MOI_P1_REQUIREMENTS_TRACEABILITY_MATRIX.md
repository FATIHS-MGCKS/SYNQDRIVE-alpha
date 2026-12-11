# MOI P1 — Requirements traceability (15 Owner decisions + P0)

| OD | Decision summary | P1 artifact |
|----|------------------|-------------|
| MOI-OD-001 | Repository-native MOI | `TARGET_ARCHITECTURE.md` |
| MOI-OD-002 | Custom controller vs native MQ | ADR-P1-001 (custom + App) |
| MOI-OD-003 | Dual attestation | `INTEGRATION_CERTIFICATION_CONTRACT.md` |
| MOI-OD-004 | Independent review gates | Certification contract §2 |
| MOI-OD-005 | Event ledger | `EVENT_LEDGER_CONTRACT.md` |
| MOI-OD-006 | Legacy fallback | `DUAL_MODE_TRANSITION.md` |
| MOI-OD-007 | Kill switch | Dual mode + Owner O-09 |
| MOI-OD-008 | Zero incremental cost | Feasibility F09; Owner O-02 |
| MOI-OD-009 | GitHub App merge identity | `GITHUB_APP_PERMISSION_MATRIX.md` |
| MOI-OD-010 | ≥10 workstreams | Target arch §9; blocker CAPACITY |
| MOI-OD-011 | Coordinator V1.1 integration | `GOVERNANCE_V1_2_PROPOSAL.md` (additive) |
| MOI-OD-012 | Durable queue/lease | `QUEUE_LEASE_MODEL.md` |
| MOI-OD-013 | Watchdog liveness | `WATCHDOG_RECOVERY_MATRIX.md` |
| MOI-OD-014 | No production MOI runtime | P1 hard boundary |
| MOI-OD-015 | CI efficiency | `CI_EFFICIENCY_AND_RESOURCE_GOVERNANCE.md` |

P0 findings RC-1…RC-20: covered in blocker register + P0 reconciliation doc (unchanged on `main`).
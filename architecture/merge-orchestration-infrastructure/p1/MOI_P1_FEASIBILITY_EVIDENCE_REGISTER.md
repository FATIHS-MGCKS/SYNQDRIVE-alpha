# MOI P1 — Feasibility evidence register (F01–F10)

| ID | Topic | Class | Evidence pointer |
|----|-------|-------|------------------|
| F01 | Exclusive merge | `OWNER_CONFIGURATION_REQUIRED` | ADR-P1-001; P0 GitHub audit |
| F02 | Durable state | `LOCAL_FEASIBILITY_PROVEN` | `MOI_P1_LOCAL_FEASIBILITY_NOTES.md` |
| F03 | Certification engine | `LOCAL_FEASIBILITY_PROVEN` + `IMPLEMENTATION_TEST_REQUIRED` | `INTEGRATION_CERTIFICATION_CONTRACT.md` |
| F04 | Event ledger | `CONDITIONAL` | `EVENT_LEDGER_CONTRACT.md` |
| F05 | Watchdog | `BLOCKED` (persistent wake); `REPOSITORY_CAPABILITY_VERIFIED` (API poll) | `WATCHDOG_RECOVERY_MATRIX.md` |
| F06 | 10 WS capacity | `CONDITIONAL` | P0 CI baseline; mutex integration design |
| F07 | GitHub App | `DOCUMENTED_CAPABILITY` (not installed) | `GITHUB_APP_PERMISSION_MATRIX.md` |
| F08 | Dual mode | `DESIGN_COMPLETE` | `DUAL_MODE_TRANSITION.md` |
| F09 | Zero cost | `CONDITIONAL` | Owner billing verify O-02 |
| F10 | Gov V1.2 | `DOCUMENTED_CAPABILITY` (proposal only) | `GOVERNANCE_V1_2_PROPOSAL.md` |
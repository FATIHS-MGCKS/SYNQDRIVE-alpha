# PDI-P0 — Open Owner decisions

| ID | Decision | Options | Default recommendation | Blocks |
|----|----------|---------|------------------------|--------|
| OD-PDI-001 | Target IA for stock vs identity monitoring | A unified hub · B split routes · C minimal patch | **Option A** | PDI-P1 target architecture |
| OD-PDI-002 | Show `licensePlate` on stock/detail for Master Admin | Yes (monitoring parity) · No (UUID + make/model only) · Masked partial | Make/model + link; plate on drawer only if org policy allows | F05/F07 |
| OD-PDI-003 | MFA step-up on PDI intelligence **read** APIs | Align with writes · Keep read-only without step-up | Security review — document risk acceptance | F07 / PDI-P0-F-013 |
| OD-PDI-004 | Enable P1B1/P1B2 writes in production | Remain default-off · Pilot org list · Global on | Remain default-off until V2 UX + audit | Operations |
| OD-PDI-005 | Register module promotion path | Stay `AUDIT_IN_PROGRESS` until Production read-only audit · Fast-track after P1 | Production audit before `AUTHORITY_ACTIVE` | Governance |

No decision recorded in P0 — await Owner review on audit PR.
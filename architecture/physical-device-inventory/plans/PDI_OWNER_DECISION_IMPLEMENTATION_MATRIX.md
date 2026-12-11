# PDI — Owner decision → implementation → acceptance matrix

| Decision ID | Policy (immutable) | Implementation requirements | Verification evidence | Phase |
|-------------|-------------------|----------------------------|----------------------|-------|
| OD-PDI-001 | Unified hub | Remove tab split; single table + KPI; identity columns | Playwright hub; parity matrix | P5 |
| OD-PDI-002 | Permission-based visibility | Server projections vehicle/org; no duplicate stores | BE integration tests; UI chips | P3, P5, P6 |
| OD-PDI-003 | Risk-based MFA | Reuse iam-mfa; no PDI auth stack | MFA security specs | P4 |
| OD-PDI-004 | Writes default-off | No prod flag activation in PDI PRs | Negative mutation tests | P4, P7 |
| OD-PDI-005 | No premature AUTHORITY_ACTIVE | Stay AUDIT_IN_PROGRESS until prod audit | Governance report only | P8 |
| PDI-VDC-BOUNDARY | PDI vs VDC split | No PhysicalDeviceState in PDI tables; firewall tests | Existing module firewall specs | P7 |
| PDI-SEC-GAP-001 | Plate default-deny | PDI-T-303 (P3 minimum) + PDI-T-401 (full surfaces) | Field omission tests; no intermediate exposure | P3, P4 |
| PDI-SEC-GAP-002 | Intel step-up | Sensitive routes guarded; fail-closed until mapped | intel controller security spec | P4 |
| PDI-SEC-GAP-003 | Server typeahead | `vehicle-install-search`; mutation revalidation | Search + install negative tests | P4, P6 |

**OPEN_OWNER_DECISIONS:** None — new material decisions require explicit Owner approval before plan amendment.
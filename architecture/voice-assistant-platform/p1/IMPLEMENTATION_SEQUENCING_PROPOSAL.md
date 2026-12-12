# VAI P1 — Implementation sequencing (non-binding P2 input)

**NOT** Master Implementation Plan — **NOT AUTHORIZED**.

| Phase | Scope | Depends |
|-------|-------|---------|
| P2a Security foundations | Entitlement guard, org-scoping tests, webhook fail-closed | ODC-VAI-003 partial |
| P2b Provider consolidation | COL-03/04, adapter SSOT | ODC-VAI-001 direction |
| P2c Telephony lifecycle | Topology F hybrid, provisioning guards | DEFERRAL-03, Owner ODC-001 |
| P2d Commercial | Pricebook SKUs, trial caps, state machine | Billing WS, DEFERRAL-05, COM-* |
| P2e Master Control Center UX | Replace M01 shell | ODC-VAI-004 |
| P2f Org Voice Center | Onboarding refactor | ODC-VAI-008 |
| P2g CC integration | COL-01 projection hardening | CC WS |
| P2h MCP tool gateway | ODC-VAI-007 | Rental ports for writes |
| P2i Privacy/ops hardening | Retention, compliance controls | ODC-VAI-006 |
| P2j Certification + PSTN | Voice CI workflow, staging canary | DEFERRAL-04 |
| P2k Production admission | ODC-VAI-002, DSRG deploy | All critical ODC |

Parallel safe: P2a + P2e docs-driven FE scaffolding only after admission; **no parallel** Billing schema changes without Billing WS.
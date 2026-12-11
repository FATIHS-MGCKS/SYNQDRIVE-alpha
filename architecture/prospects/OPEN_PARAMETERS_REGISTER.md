# PRS — open parameters register

Parameters **not** approved as Owner strategic decisions. Classifications per P1 mandate.

| ID | Topic | Class | Proposal / options |
|----|-------|-------|---------------------|
| PRS-OP-001 | Mistral model IDs for PRS flows | TECHNICAL_DESIGN_PARAMETER | Default `mistralJsonModel` for structured research |
| PRS-OP-002 | Live web fetch mechanism | RUNTIME_VERIFICATION_REQUIRED + TECHNICAL | SSRD-hardened fetcher; gap documented in MISTRAL contract |
| PRS-OP-003 | Approved external research sources | OWNER_DECISION_REQUIRED | Allowlist domains vs open web |
| PRS-OP-004 | Mistral monthly budget cap | OWNER_DECISION_REQUIRED | Platform AI budget extension |
| PRS-OP-005 | Max AI batch size | TECHNICAL_DESIGN_PARAMETER | Default 25 prospects/job |
| PRS-OP-006 | CSV contract version semver policy | TECHNICAL_DESIGN_PARAMETER | Semver + `minReaderVersion` |
| PRS-OP-007 | CSV file/row limits | TECHNICAL_DESIGN_PARAMETER | 10MiB / 500 rows |
| PRS-OP-008 | Lead score v1 weights | TECHNICAL_DESIGN_PARAMETER | See LEAD_SCORING_CONTRACT |
| PRS-OP-009 | Retention periods | LEGAL_APPROVAL_REQUIRED | Per purpose table |
| PRS-OP-010 | Lawful basis per processing | LEGAL_APPROVAL_REQUIRED | Legal review |
| PRS-OP-011 | AI DPA / processor terms | LEGAL_APPROVAL_REQUIRED | Mistral enterprise terms |
| PRS-OP-012 | Channel outreach rules | OWNER_DECISION_REQUIRED | B2B cold contact policy |
| PRS-OP-013 | New IAM permission slugs | TECHNICAL + IAM coordination | SECURITY_COMPLIANCE_CONTRACT list |
| PRS-OP-014 | Geocode cache TTL | TECHNICAL_DESIGN_PARAMETER | 30d |
| PRS-OP-015 | Performance SLO thresholds | TECHNICAL_DESIGN_PARAMETER | INFRASTRUCTURE_CONTRACT |
| PRS-OP-016 | Production migration cutover | OWNER_DECISION_REQUIRED | P9 admission |

**AI provider selection:** Closed — Mistral only (PRS-OD-018).
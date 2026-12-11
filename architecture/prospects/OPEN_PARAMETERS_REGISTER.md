# PRS — open parameters register (reconciled)

**Strategic Owner decisions (PRS-OD-001…020):** **APPROVED** — not reopened here.

**Owner parameter approvals still pending (distinct from strategic decisions):**

| ID | Topic | Class | Blocking scope | Phase |
|----|-------|-------|----------------|-------|
| PRS-OP-003 | Approved external research sources | **OWNER_DECISION_REQUIRED** | CAPABILITY-C discovery | P2/P6 admission |
| PRS-OP-004 | Mistral budget cap (platform acquisition) | **OWNER_DECISION_REQUIRED** | Live AI jobs in production | Pre-prod activation |
| PRS-OP-012 | Channel-specific outreach policy | **OWNER_DECISION_REQUIRED** | Assisted outreach go-live | P7/legal |
| PRS-OP-016 | Production migration cutover | **OWNER_DECISION_REQUIRED** | P9 deploy | P9 |

**Legal approvals pending:** PRS-OP-009 (retention periods), PRS-OP-010 (lawful basis), PRS-OP-011 (AI processor terms).

**Runtime verification:** PRS-OP-002 (web fetcher), PRS-OP-015 (SLOs), deferred PRS-DV-*.

**Technical parameters (P2 defaults proposed — not Owner approvals):**

| ID | Default proposal | Safe disabled state |
|----|------------------|---------------------|
| PRS-OP-001 | Reuse `mistralJsonModel` for structured research | Fall back to configured json model |
| PRS-OP-005 | Max 25 prospects per AI batch job | Reject batch with explicit error |
| PRS-OP-006 | Semver `1.1.0` contract with `minReaderVersion` | Import rejects unsupported version |
| PRS-OP-007 | 10 MiB / 500 rows | HTTP 413 |
| PRS-OP-008 | See [LEAD_SCORING_CONTRACT.md](LEAD_SCORING_CONTRACT.md) v1.1.0 weights | Score job no-op |
| PRS-OP-013 | Permission slugs per [SECURITY_COMPLIANCE_CONTRACT.md](SECURITY_COMPLIANCE_CONTRACT.md) | IAM coordination PR |
| PRS-OP-014 | Geocode cache TTL 30d | Always re-fetch if unset |

**External module dependency:** Organizations deterministic duplicate API (see [CUSTOMER_CONVERSION_CONTRACT.md](CUSTOMER_CONVERSION_CONTRACT.md)) — P2 coordination, does not block P3–P5 docs-only phases.

**AI provider:** Closed — Mistral only (PRS-OD-018).
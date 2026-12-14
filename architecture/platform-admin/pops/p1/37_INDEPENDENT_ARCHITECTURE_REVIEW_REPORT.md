# POPS-P1 — Independent architecture review report

**Reviewer role:** P1 documentation workstream (self-review against P0B evidence and Owner decisions)  
**Date:** 2026-12-15  
**Verdict:** **APPROVED_FOR_P2_PLANNING** — target architecture internally consistent; implementation not started.

## Scope reviewed

- 11 Owner Decisions binding coverage (`02_`, `03_`)
- P0B conflict XWS-01..04 resolution path (`14_`)
- Findings traceability completeness (`34_`)
- Monorepo guardrails (Core incident authority; no Rental coupling)

## Strengths

| Area | Assessment |
|------|------------|
| Incident hybrid model | Clear split central lifecycle vs federated diagnostics |
| Dashboard Bestandsschutz | Explicit preservation + shared contracts |
| Temporal contract | Directly addresses P0B compose-clock defects |
| Security | Fail-closed IAM alignment with existing guards |
| Migration | Phased rollback credible |

## Risks / gaps

| Risk | Severity | Mitigation in specs |
|------|----------|---------------------|
| Billing bilateral delay | High | `32_` gate |
| Permission slug ambiguity | Medium | `38_` open list |
| Production not re-audited | Medium | `35_` tier E3 deferred |
| Deliverable 09 ingestion spec not authored | Low | Covered partially by `05_`, `08_`, `26_` — P2 may add `09_` |
| Scope creep into remediation | Medium | RUN-01, SEC-01 prohibitions repeated |

## Contradictions checked

| Check | Result |
|-------|--------|
| P1 Prisma migration vs INC-01 persistence | Resolved — P2 only (`00_`) |
| Three health narratives | Addressed HEALTH-01 + `16_` |
| English-only i18n | Addressed I18N-01 |

## Recommendation

Proceed to P2 binding implementation plan with **M1 dual-read first** and **XWS billing/support adapters** on critical path.

## Limitations

This review does not substitute Owner formal sign-off or external security audit.
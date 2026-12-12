# WBI-P0 — Owner decision coverage matrix

| Field | Value |
|-------|-------|
| **Register** | [`../decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **Findings** | 36 (`WBI_P0_FINDINGS_REGISTER.md`) |
| **Capabilities** | 50 (`WBI_CAPABILITY_COVERAGE_MATRIX.md`) |
| **Approved ODs** | 7 / 7 |

## Decision → findings (primary)

| Decision | Findings addressed (target architecture) | Runtime resolved in P0 |
|----------|------------------------------------------|-------------------------|
| OD-WBI-001 | 004, 008, 009 | **NO** |
| OD-WBI-002 | 006, 022, 023 | **NO** |
| OD-WBI-003 | 002, 007, 012 | **NO** |
| OD-WBI-004 | 025, 026 | **NO** |
| OD-WBI-005 | 026, legacy paths | **NO** |
| OD-WBI-006 | 003, 004, 009, 013, 030 | **NO** |
| OD-WBI-007 | 001, 005, 013, 014, 015, 016 | **NO** |

## Decision → capabilities

| Decision | Capabilities |
|----------|--------------|
| OD-WBI-001 | CAP-05, CAP-11, CAP-20, CAP-21 |
| OD-WBI-002 | CAP-13, CAP-14 |
| OD-WBI-003 | CAP-01, CAP-06, CAP-07, CAP-27, CAP-28, CAP-47, CAP-48 |
| OD-WBI-004 | CAP-23, CAP-24, CAP-25, CAP-42 |
| OD-WBI-005 | CAP-20, CAP-22, CAP-45, CAP-46 |
| OD-WBI-006 | CAP-11, CAP-39, CAP-40, CAP-49 |
| OD-WBI-007 | CAP-18, CAP-40, CAP-41, CAP-50 |

## Findings without direct OD (defer / hygiene)

| Finding | Disposition |
|---------|-------------|
| WBI-P0-010–011, 017–021, 024, 027–029, 031–036 | P1+ hygiene, FEUX/i18n, provider/parser, test gaps — trace to relevant OD where applicable (006→010 webhook parse; 004→024 ports) |
| WBI-P0-028 | CAP-34 remains **PARTIAL** until policy window aligned with Meta |

## Producer-consumer handoffs (approved)

| Producer | Consumer | Contract topic |
|----------|----------|------------------|
| WBI | Communication Center | Conversation/message projection; canonical inbox (OD-005) |
| Billing/Pricebook | WBI | `addon.whatsapp` entitlement signal (OD-002) |
| IAM/Organizations | WBI | RBAC, org lifecycle, offboarding (OD-001, OD-002) |
| WBI | Future Mistral AI IC | Optional AI consumer port only (OD-004) |
| WBI | VAI | WhatsApp Calling handoff boundary — **N/A** messaging (CAP-32) |
| EMI | — | Parallel channel; no WBI coupling |
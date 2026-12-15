# STI-P2 — Genuine Stripe Test Mode certification plan

**Package:** STI-PLAN-A07 (certification track)  
**PR:** STI-P2-PR-024  
**Findings:** STI-F024, STI-F025

## Authorization gates

| Gate | Status in STI-P2 planning |
|------|---------------------------|
| Master planning | YES (this document) |
| Stripe Test Mode **writes** | **NO** — separate Owner authorization required before execution |
| Production | **NO** |

**No Test Mode writes during planning** (strict prohibition).

## Certification harness objectives

- Repeatable scripts or CI job (gated secret) executing joint scenarios in `STI_P2_TEST_AND_ACCEPTANCE_MATRIX.md`
- Capture immutable evidence bundle: timestamps, Stripe object ids (redacted logs), API request ids
- Validate STI-F024/F025 cleanup and financial safety behaviors under real Stripe semantics

## Pre-requisites

- STI-P2-PR-001, PR-003, PR-010, PR-012, PR-014 merged to implementation branch
- SUB peers available for joint scenarios 06 and discount lifecycle
- API version pin aligned with Test Mode dashboard webhook version

## Failure handling

- Harness fails closed on any unexpected charge or missing fail-closed discount path
- Partial runs documented; no certification PASS until full matrix green

## Production read-only (distinct)

Historical F.S Mobility Services symptoms (SUB-F-030 context) remain **production read-only** Owner-authorized activity — not proof substitute for Test Mode certification.
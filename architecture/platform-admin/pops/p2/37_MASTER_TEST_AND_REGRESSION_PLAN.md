# POPS-P2 — MASTER TEST AND REGRESSION PLAN

**Operation:** `SYNQDRIVE_POPS_P2_MASTER_IMPLEMENTATION_PLAN`  
**Status:** Planning artifact — implementation **not** authorized.

## Authority

Canonical P1 specification: [`../p1/`](../p1/). This P2 document adds **implementation sequencing**, **subphase ownership**, and **OD-12…19** obligations.

## Implementation mapping

See [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) and [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md).

## Mandatory categories (mapped to phases)

| Category | Primary phases | Blocking |
|----------|----------------|----------|
| Backend persistence + lifecycle | P4, P12 | YES |
| Ingestion idempotency + replay | P4, P5 | YES |
| API contracts | P6 | YES |
| Frontend five-tab + drawer | P7 | YES |
| **F10 visual regression** | P7.8 | YES |
| Security negative auth | P6, P9, P13 | YES |
| i18n nine locales | P7.7, P13 | YES |
| MAD + Billing bilateral | P11 | YES for cutover |
| Migration + rollback drills | P12 | YES |
| Performance budgets | P10, P13 | YES |

Inherited harnesses: `test:master-dashboard:certification`, `platform-ops-url.test.ts`, operational-status regression specs.


## P2 bounded implementation scope

**Subphases:** POPS-P13.1

57-finding regression matrix, Playwright scenarios 36_, security negatives

## Acceptance

Terminal requirements: [`41_TERMINAL_CERTIFICATION_REQUIREMENTS.md`](41_TERMINAL_CERTIFICATION_REQUIREMENTS.md).

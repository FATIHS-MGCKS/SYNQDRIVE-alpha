# EMI — Owner plan admission package

## Plan identity

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_EMI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Workstream** | EMI — Email Infrastructure & Resend Integration |
| **Plan branch** | `cursor/emi-p2-master-implementation-plan-6faf` |
| **Content hub** | [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) |
| **Integrity** | Git merge commit SHA of P2 PR on `main` (recorded post-merge by Owner) |
| **Predecessors** | PR #2621 (P0), PR #2625 (P1) on `main` @ admission gate |

## Status flags (P2 delivery)

| Flag | State |
|------|-------|
| **PLAN_COMPLETE** | YES (upon P2 PR merge) |
| **PLAN_CERTIFIED** | YES when `evidence/P2_PLAN_CERTIFICATION_REPORT.md` PASS + CI terminal |
| **OWNER_ADMISSION_PENDING** | YES until Owner signs below |
| **AUTONOMOUS_IMPLEMENTATION_NOT_YET_AUTHORIZED** | YES |

## Owner decision coverage checklist

- [x] EMI-OD-001 … EMI-OD-010 documented in plan — **10/10**
- [x] Communication Center amendment (sole org email surface)
- [x] Backend-only `RESEND_API_KEY` (no FE credentials)
- [x] EUR 0 add-on path via Billing/Catalog (no auto paid conversion)
- [x] Resend Free initial; no auto provider upgrade
- [x] CUSTOM_DOMAIN fail-closed
- [x] Transactional-only (no marketing channel)

## Findings coverage

- [x] EMI-F-001 … EMI-F-014 in [`REQUIREMENTS_TRACEABILITY_MATRIX.md`](REQUIREMENTS_TRACEABILITY_MATRIX.md)
- [x] EMI-SEC-001 … EMI-SEC-010 mapped to phases and tests

## Phase boundaries for autonomous eligibility (Owner fills on admission)

| Phase | Autonomous implementation | Autonomous merge |
|-------|---------------------------|------------------|
| EMI-P3 | ☐ Authorized | ☐ Authorized |
| EMI-P4 | ☐ Authorized (incl. PV-G1 if checked) | ☐ Authorized |
| EMI-P5 | ☐ Authorized | ☐ Authorized |
| EMI-P6 | ☐ Authorized after SKU approval | ☐ Authorized |
| EMI-P7 | ☐ Authorized | ☐ Authorized |
| EMI-P8 | ☐ Cert only | ☐ Authorized |

## Cross-workstream admission conditions

Owner acknowledges gates in [`CROSS_WORKSTREAM_ADMISSION_MATRIX.md`](CROSS_WORKSTREAM_ADMISSION_MATRIX.md), especially **G-BILL-01**, **G-IAM-03**, **G-MA-04**, **G-CC-05**.

## Technical parameter delegation

Owner delegates **class A** parameters in [`IMPLEMENTATION_PARAMETER_REGISTER.md`](IMPLEMENTATION_PARAMETER_REGISTER.md) to Coordinator unless overridden in writing.

## Remaining commercial parameters (Owner action required before P6 domain writes)

1. Approve add-on **feature slug** and Billing catalog identifiers (not `ProductSlug` enum addition unless separately decided).  
2. Approve or revise **initial per-org quota** defaults at GA.  
3. Record **provider validation** authorization level (PV-G1/G2) per pilot.

## Explicit exclusions

- **Production deployment** — not authorized by this package (DSRG separate).  
- **Paid Resend upgrade** — excluded unless Owner explicit task.  
- **OWNER_PLAN_ADMISSION** — Coordinator must **not** self-record; Owner comment or signed attestation required.

## Owner signature block

```
Owner Plan Admission: ______________________  Date: __________
Authorized phases: _______________________
Provider validation level: PV-G0 / PV-G1 / PV-G2 (circle)
SKU / feature slug approved: _______________
```
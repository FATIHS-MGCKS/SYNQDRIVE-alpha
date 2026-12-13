# Cross-workstream handoff — Billing KPI producer → Master Dashboard MD-P5

| Field | Value |
|-------|-------|
| **From** | Billing workstream — `BILLING-DASHBOARD-KPI-AMENDMENT` |
| **To** | Platform Admin / Master Dashboard V2 — **MD-P5** |
| **Owner decision** | **OD-MD-BILLING-BILATERAL** |
| **Last updated** | **2026-12-13** (final certification refresh) |
| **Admission** | [`../plans/BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../plans/BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) — **`NOT_ADMITTED`** |

## Normative port contract (integrity)

| Tier | SHA-256 |
|------|---------|
| Historical @ `ab9b07f36…` | `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |
| **Operational `main` (binding)** | **`e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81`** |

`BILLING_KPI_CONTRACT_SHA256` must match operational pin. Gate: `backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh` (`consumer_prep` PASS today; `producer_required` after BILLING-KPI-PR6).

## Integration sequencing (current)

| Milestone | State |
|-----------|--------|
| Billing P3–P7 | **`RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`** ([#2628](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2628)) |
| MD-P5-PR1 consumer + gate | **Merged** [#2667](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2667) |
| MD-P5-PR2 MRR/recurring | **Merged** [#2669](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2669) |
| MD-P5-PR3 cash/receivables/drift | **Merged** [#2672](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2672) — bilateral KPI-08 contract |
| MD-P5-PR4 commercial | **Merged** [#2679](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2679) |
| MD-P5-PR5 attribution | **Open** [#2682](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2682) |
| BILLING-KPI-PR1 earliest | After amendment **`ADMITTED`** (P3–P7 baseline satisfied) |
| Live KPI values | After **BILLING-KPI-PR6** + `producer_required` gate |

## Billing producer PR IDs

BILLING-KPI-PR1 → PR6 (see amendment plan). **Not** Billing P5 phase IDs.

## Consumer compatibility

Fail-closed `BLOCKED_EXTERNAL` until producer; no billing Prisma in read-model; IAM P5-IAM-02/03 per dictionary.

## Interface gaps

None on operational port @ `e8387693…` for KPI 01–08. Producer implementation remains **pending admission**.

## References

- Certification findings: [`../plans/evidence/BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md`](../plans/evidence/BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md)
- Draft Owner package: [`../plans/evidence/BILLING_DASHBOARD_KPI_OWNER_ADMISSION_PACKAGE_DRAFT_2026-12-13.md`](../plans/evidence/BILLING_DASHBOARD_KPI_OWNER_ADMISSION_PACKAGE_DRAFT_2026-12-13.md)
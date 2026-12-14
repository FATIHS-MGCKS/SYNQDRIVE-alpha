# BillingDashboardKpiPort — `getBillingIncidentProjection()` scope disposition

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_BILLING_DASHBOARD_KPI_FINAL_ADMISSION_DELTA_CLOSURE` |
| **Consumer merge** | Master Dashboard [#2697](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2697) @ `59104ebfe9104411796b87252a06c114444284a6` |
| **Live port SHA-256** | `74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7` |
| **Frozen amendment bundle** | **`139df069…` unchanged** — plan @ `ef0fc20d…` not edited |

## Finding

`billing-dashboard-kpi-port.v1.md` on `origin/main` defines **nine** producer methods. Frozen [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](../BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) §6 phase table names **P5-KPI-01…08** only; it does **not** allocate a dedicated BILLING-KPI-PR*n* row to `getBillingIncidentProjection()`.

## Disposition (mutable — does not reopen frozen digest)

| Item | Binding |
|------|---------|
| **Implementation ownership** | **Billing (SynqDrive SaaS)** producer — sole financial authority for commercial incident inputs |
| **Consumer** | Platform Admin `MasterDashboardActionCenterSectionReader` ([#2697](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2697)); **no** billing Prisma in read-model |
| **Normative contract** | Method table @ live port SHA above; bilateral terms in [`BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md`](../../../platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md) § P6-PR2 |
| **Producer phases (post-admit)** | **BILLING-KPI-PR1** — Nest port interface mirrors **full** live contract (all 9 methods). **BILLING-KPI-PR2** — implement monetary KPIs **and** `getBillingIncidentProjection()` with commercial scope + fail-closed semantics aligned to P6-SEP-01…03. **BILLING-KPI-PR6** — certification evidence must include incident projection integration tests |
| **Dependencies** | Admission **ADMITTED**; P3–P7 RELEASE_READY; consumer #2697 on `main`; operational `BILLING_KPI_CONTRACT_SHA256=74b238ff…` |
| **Acceptance** | Producer returns `Result<BillingDashboardBillingIncidentProjection, BillingKpiError>`; `BLOCKED_EXTERNAL` when not certified; no fabricated incidents; maps dictionary commercial attention inputs |

## Owner decisions

| ID | Required for this disposition? |
|----|-------------------------------|
| **OD-MD-BILLING-BILATERAL-ADMIT** | **YES** — admits producer workstream binding to **live** operational port (9 methods) |
| **OD-MD-BILLING-KPI-INCIDENT-PROJECTION** | **NO** — covered under bilateral admit + this disposition; separate OD only if Owner later splits a **new** admitted amendment SHA |

## Independent review continuity

Normative plan digest **`ef0fc20d…`** / bundle **`139df069…`** **unchanged** — financial and security renewal reviews (2026-12-14) remain **valid**; no re-attestation required for this delta.

## Related evidence

- [`BILLING_DASHBOARD_KPI_AMENDMENT_SCOPE_INTEGRITY_DISPOSITION_2026-12-14.md`](BILLING_DASHBOARD_KPI_AMENDMENT_SCOPE_INTEGRITY_DISPOSITION_2026-12-14.md) §B
- Platform Admin: [`P6_PR2_COMMERCIAL_SEPARATION_2026-12-14.md`](../../../platform-admin/evidence/P6_PR2_COMMERCIAL_SEPARATION_2026-12-14.md)
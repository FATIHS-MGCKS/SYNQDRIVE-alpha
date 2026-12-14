# BILLING-KPI-PR1…PR6 — autonomous implementation / merge matrix

**Effective** — Owner **`GRANTED`** ([#2704](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2704) @ `c379b6df6`), Coordinator post-merge attestation complete, [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) **`ADMITTED`** with admitted amendment merge SHA **`063940c27efac99b7bd80c5956a72040442ec9e8`**.

**`AUTONOMOUS_EXECUTION_ACTIVE=YES`** · **`IMPLEMENTATION_AUTHORIZED=YES`** for BILLING-KPI-PR1…PR6 rows below (production deploy / Stripe LIVE still **DENIED**).

| PR class | Autonomous merge | Preconditions |
|----------|------------------|---------------|
| **Owner admission prep PR** (this docs bundle) | **DENIED** | Owner merge only; does not activate execution |
| **BILLING-KPI-PR1** | **AUTHORIZED** (post-admit) | Admitted SHA on `main`; P3–P7 RELEASE_READY baseline; contract SHA gate; independent review PASS |
| **BILLING-KPI-PR2** | **AUTHORIZED** (post-admit) | PR1 exit; disposable PG / billing CI; no Stripe LIVE |
| **BILLING-KPI-PR3** | **AUTHORIZED** (post-admit) | PR2 exit; P5-KPI-07 acceptance |
| **BILLING-KPI-PR4** | **AUTHORIZED** (post-admit) | PR3 exit; `getReconciliationDriftCount` → `{ driftCount }` |
| **BILLING-KPI-PR5** | **AUTHORIZED** (post-admit) | PR4 exit; HTTP read + P5-IAM-02/03 specs |
| **BILLING-KPI-PR6** | **AUTHORIZED** (post-admit) | PR5 exit; producer terminal cert artifact + independent review **PASS**; then guarded `producer_required` PASS (see scope disposition §E — `BILLING_KPI_PRODUCER_ADMITTED=1` env **not** sufficient alone) |
| Amendment plan body change | **DENIED** | New Owner decision + new admitted SHA + digest refresh |
| Parent Billing P3–P7 plan body | **DENIED** | Immutable `9993e654…` |
| Master Dashboard admitted bundle body | **DENIED** | Immutable `ab9b07f3…` |
| Normative port edits | **Bilateral Owner path** | Producer binds **operational** SHA on `main` |
| Production deploy / Stripe LIVE / KPI production values | **DENIED** | Separate Owner authorization |

Coordinator: [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../../CURSOR_PROJECTS_COORDINATOR.md) §2 merge authorization defaults **DENIED** until this matrix is effective.
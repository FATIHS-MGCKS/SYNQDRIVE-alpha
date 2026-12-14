# BILLING-KPI-PR1…PR6 — autonomous implementation / merge matrix

**Effective only after** Owner **`GRANTED`** (**OD-MD-BILLING-BILATERAL-ADMIT**) is recorded, Owner merges the **Owner authorization PR**, Coordinator completes post-merge verification attestation, and [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) reads **`ADMITTED`** with admitted amendment merge SHA **`063940c27efac99b7bd80c5956a72040442ec9e8`**.

Until effective **`ADMITTED`**: **`AUTONOMOUS_EXECUTION_ACTIVE=NO`** · **`IMPLEMENTATION_AUTHORIZED=NO`** · BILLING-KPI-PR1…PR6 merge **DENIED**.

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
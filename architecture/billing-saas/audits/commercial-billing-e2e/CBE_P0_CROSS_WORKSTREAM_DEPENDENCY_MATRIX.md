# CBE P0 — Cross-workstream dependency matrix

| Workstream | Admission / evidence | Impl status | Billing dependency | Shared artifacts | Conflict risk |
|------------|---------------------|-------------|-------------------|------------------|---------------|
| **Billing P3–P7** | `BILLING_P3_P7_PLAN_ADMISSION_RECORD.md` @ `9993e654…` | **COMPLETE** on `main` (#2571–#2628) | Self | `modules/billing`, pricebook migrations | None — frozen plan |
| **Billing Dashboard KPI amendment** | `BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md` | **PENDING_EFFECTIVE**; Owner **GRANTED** 2026-12-14; #2707 open | Producer port on billing read models | `verify-billing-dashboard-kpi-gate.sh`, port contract v1 | **DTO drift** (HF-008) |
| **Master Dashboard V2** | `MASTER_DASHBOARD_V2_P3_P9_DEPENDENCY_MATRIX.md` | P3–P9 in progress (#2620 merged P3-PR4) | **CONSUMES** billing projections | `platform-admin` read model | Sequencing: KPI admission before PR1–PR6 |
| **Organization Management** | `organizations/` authority | P6D offboarding etc. | Org profile not subscription SSOT | `OrganizationDetailView` | Low |
| **Users & IAM** | `users-and-invites/` | P3B MFA for billing delegate | Guards on billing admin | `MasterBillingGuard` | Low |
| **Product Entitlements** | `platform-product-catalog/` | P2 foundation | Parallel to billing contract | `OrganizationProduct`, guards | **HIGH** — OBS-002/003 |
| **Vehicle-based billing** | VO5B + billing quantity integration | Implemented bridge | Quantity events, billable vehicles | `BillingQuantityVehicleIntegration` | Medium — worker cross-module |
| **Notifications** | outbound-email | Billing email consumer | Outbox `billing.email` | Resend rail | Low — out of commercial E2E core |
| **HM / PDI / MOI** | Various plans | Active parallel streams | Serialization notes vs billing | Ledger only | Low collision per PDI matrix |

### PR seeds — verified status

| PR | Claim | Verified |
|----|-------|----------|
| #2571 | Plan on `main` | **MERGED** |
| #2573 | Admission | **MERGED** |
| #2628 | P7 release-ready cert | **MERGED** |
| #2602 | KPI docs cert | **MERGED** |
| #2701 | KPI final prep | **MERGED** |

**PRICEBOOK_PLAN_INTEGRITY:** **INTACT** — admission SHA unchanged in discovery read.

**DASHBOARD_PLAN_INTEGRITY:** **INTACT** — MD V2 matrix references billing consume-only.

**KPI_AMENDMENT_PLAN_INTEGRITY:** **INTACT** with **PENDING_EFFECTIVE** — no implementation authorized until effective admission + Phase B.
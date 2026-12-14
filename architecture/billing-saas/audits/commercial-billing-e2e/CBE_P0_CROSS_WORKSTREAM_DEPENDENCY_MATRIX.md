# CBE P0 — Cross-workstream dependency matrix

| Workstream | Admission / evidence | Impl status | Billing dependency | Shared artifacts | Conflict risk |
|------------|---------------------|-------------|-------------------|------------------|---------------|
| **Billing P3–P7** | `BILLING_P3_P7_PLAN_ADMISSION_RECORD.md` @ `9993e654…` | **ADMITTED**; implementation **COMPLETE** on `main` through P7-PR2 ([#2628](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2628) @ `c274ab90…`); `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` | Self | `modules/billing`, pricebook migrations | None — frozen plan |
| **Billing Dashboard KPI amendment** | `BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md` | **`PENDING_EFFECTIVE`** (Owner **GRANTED** 2026-12-14); docs #2602/#2701 merged; runtime **DENIED** until effective **ADMITTED**; open [#2707](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2707) | Producer port on billing read models | `verify-billing-dashboard-kpi-gate.sh`, port `74b238ff…` | **DTO drift** (HF-008); no new CBE authorization |
| **Master Dashboard V2** | `MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md` | **ADMITTED** ([#2596](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2596)); autonomous P3–P9 **ACTIVE**; P3-PR4 merged [#2620](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2620) | **CONSUMES** billing KPI port when admitted | `platform-admin` read model | KPI **PENDING_EFFECTIVE** gates BILLING-KPI-PR1–PR6 |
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
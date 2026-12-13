# Billing Dashboard KPI producer — separate amendment execution plan (OD-MD-BILLING-BILATERAL)

| Field | Value |
|-------|-------|
| **Workstream ID** | `BILLING-DASHBOARD-KPI-AMENDMENT` |
| **Owner decision** | **OD-MD-BILLING-BILATERAL** — Owner approved **preparation** of this separate amendment (`OWNER_APPROVED_PREP`); **not** implementation authorization until [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) is **ADMITTED** |
| **Parent billing plan** | [`BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md`](BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md) @ **`9993e65488c151a2612f809ce45091c00ade1635`** — **unchanged / not amended** |
| **Dashboard consumer plan pin** | Master Dashboard V2 bundle @ **`ab9b07f36bb72ed04df53322f328a6945b381d35`** (admission context [#2596](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2596) / plan merge [#2585](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2585)) |
| **Normative KPI port (consumer contract)** | [`architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md`](../../platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md) |
| **KPI definitions** | [`architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md`](../../platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md) — **MD-P5** financial rows (`P5-KPI-*`); Dashboard phase IDs use **MD-P5**, never Billing P5 |
| **Bilateral terms** | [`architecture/platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md`](../../platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md) |
| **Status** | `PROPOSED` — final certification **2026-12-13** (PR [#2602](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2602)) |
| **Certification** | [`evidence/BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md`](evidence/BILLING_DASHBOARD_KPI_AMENDMENT_FINAL_CERTIFICATION_FINDINGS_2026-12-13.md) |
| **Production / Stripe LIVE** | **DENIED** for this workstream |
| **Coordinator** | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) |

## 1. Objective and non-goals

### Objective

Implement the **Billing sole financial authority** read producer for `BillingDashboardKpiPort` v1 inside `backend/src/modules/billing/`, exposing versioned, read-only KPI adapters that satisfy the Master Dashboard **MD-P5** dictionary without duplicating billing SQL/Prisma in Platform Admin.

### Non-goals

- Amending the admitted Billing P3–P7 plan body or SHA (`9993e654…`)
- Amending the admitted Master Dashboard plan bundle body @ `ab9b07f36…`
- Nest/HTTP producer implementation in **this** documentation PR
- Platform Admin Prisma imports of billing models in `master-dashboard-read-model`
- IAM expansion beyond OWN-04 (no MFA exemption on billing mutations; no write APIs on KPI port)
- Stripe LIVE, production deploy, worker LIVE, or fabricated KPI zeros when blocked

## 2. Producer architecture (binding)

| Principle | Requirement |
|-----------|-------------|
| **Financial authority** | Billing module is the **only** producer of contracted MRR, invoiced recurring, usage estimates, cash, receivables, commercial classification, product attribution, and reconciliation drift counts for dashboard consumption |
| **Read-only port** | `BillingDashboardKpiPort` exposes **read** methods only; no pricebook/Stripe/catalog mutations via dashboard KPI routes |
| **DIY location** | Nest binding: `BillingDashboardKpiPort` token + `BillingDashboardKpiService` (name TBD) registered in `billing.module.ts`; **exported** for in-process consumer injection — not reimplemented in Platform Admin |
| **Consumer** | `master-dashboard-read-model` (Dashboard **MD-P5-PR1+**) imports port via existing composition/DI patterns; **never** `@prisma` billing models in read-model (`p5-no-billing-prisma.spec.ts`) |
| **Blocking** | `Result<T, BillingKpiError>` with `BLOCKED_EXTERNAL` when billing phase prerequisites fail (aligned with bilateral proposal) |
| **Legacy aggregate** | `BillingAdminService.getOverview()` remains internal ops surface; dashboard KPIs **must not** copy its ad hoc shapes — producer maps domain read models to port DTOs |
| **Monthly normalization** | Window parameters use explicit UTC month boundaries for MRR/recurring displays; document `asOf` vs `window` semantics per method in implementation PR |
| **Currency** | ISO 4217 minor units in port returns; consumer applies `formatDashboardMoneyFromIsoMinorUnits` / `isDashboardIso4217Currency` only |
| **Stripe LIVE \| TEST** | Every monetary aggregate includes `stripeEnvironment: LIVE \| TEST \| UNKNOWN`; **never** sum LIVE and TEST in one producer response |

## 3. Normative interface binding and integrity

### 3.1 Contract file pins (historical bundle vs operational `main`)

| Tier | Pin |
|------|-----|
| Historical @ `ab9b07f36bb72ed04df53322f328a6945b381d35` | SHA-256 `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |
| **Operational (`main` producer binding)** | SHA-256 **`e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81`** (MD-P5-PR3 [#2672](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2672)) |
| Path | `architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md` |
| Env | `BILLING_KPI_CONTRACT_SHA256=e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81` |

### 3.2 Verification procedure (mandatory)

```bash
# Producer-side contract integrity (run in billing KPI CI and admission verification)
EXPECTED="${BILLING_KPI_CONTRACT_SHA256:?set pin}"
ACTUAL="$(sha256sum architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md | awk '{print $1}')"
test "$EXPECTED" = "$ACTUAL"
```

### 3.3 Gate script (`verify-billing-dashboard-kpi-gate.sh`)

| Mode | Pass when |
|------|-----------|
| `consumer_prep` (default) | Contract SHA + bilateral `OWNER_APPROVED` markers |
| `producer_required` | Above + `BILLING_KPI_PRODUCER_ADMITTED=1` (after amendment **ADMITTED** + BILLING-KPI-PR6) |

### 3.4 Interface v1 reconciliation vs KPI dictionary

| KPI ID | Dictionary source column | Port v1 @ pin | Resolution |
|--------|-------------------------|---------------|------------|
| P5-KPI-01 | `getContractedMrr` | ✅ | Implement in **BILLING-KPI-PR2** |
| P5-KPI-02 | `getInvoicedRecurring` | ✅ | **BILLING-KPI-PR2** |
| P5-KPI-03 | `getUsageEstimate` | ✅ | **BILLING-KPI-PR2** |
| P5-KPI-04 | `getCollectedCash` | ✅ | **BILLING-KPI-PR2** |
| P5-KPI-05 | `getReceivables` | ✅ | **BILLING-KPI-PR2** |
| P5-KPI-06 | `getCommercialClassification` | ✅ | **BILLING-KPI-PR2** |
| P5-KPI-07 | “port extension” / product attribution | ✅ `getProductAttribution(window)` **already in port v1** | **BILLING-KPI-PR3** — allocate by `productCode` using commercial scope from P5-KPI-06; coordinate product catalog codes (no Platform Admin billing Prisma) |
| P5-KPI-08 | `getReconciliationDriftCount(asOf)` | ✅ on operational `main` | **BILLING-KPI-PR4** implement `{ driftCount }`; contract already amended #2672 |

### 3.5 P5-KPI-01…08 traceability (MD-P5 → port → producer PR)

| KPI | Port method | Producer PR | Consumer on `main` |
|-----|-------------|-------------|---------------------|
| 01 | `getContractedMrr` | PR2 | MD-P5-PR2 #2669 merged |
| 02 | `getInvoicedRecurring` | PR2 | #2669 merged |
| 03 | `getUsageEstimate` | PR2 | MD-P5-PR3 #2672 merged |
| 04 | `getCollectedCash` | PR2 | #2672 merged |
| 05 | `getReceivables` | PR2 | #2672 merged |
| 06 | `getCommercialClassification` | PR2 | MD-P5-PR4 #2679 merged |
| 07 | `getProductAttribution` | PR3 | MD-P5-PR5 #2682 open |
| 08 | `getReconciliationDriftCount` | PR4 | #2672 merged |

## 4. IAM (OWN-04) — read delegate, no MFA exemption

| Rule | Detail |
|------|--------|
| OWN-04 | No IAM policy expansion; pricebook mutations stay `MASTER_ADMIN` / existing MFA matrix |
| KPI HTTP routes (producer) | New **read-only** routes under billing module; `master-billing` delegate **allowed** when grant active (**P5-IAM-02**) |
| MFA | **No MFA exemption** for dashboard KPI reads; billing **mutation** routes retain `MASTER_BILLING` MFA — dashboard read does not bypass MFA on delegated billing UI deep links (**P5-IAM-03**) |
| Negative tests | Delegate denied on billing write routes (existing matrices); new tests for KPI read allow/deny in **BILLING-KPI-PR5** |

## 5. Dependency DAG

```mermaid
flowchart TD
  ADMIT[BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD ADMITTED]
  B_P37[Billing P3-P7 RELEASE_READY on main]
  KPI_PR1[BILLING-KPI-PR1 Port binding + gate wiring]
  KPI_PR2[BILLING-KPI-PR2 Core financial KPIs 01-06]
  KPI_PR3[BILLING-KPI-PR3 Product attribution 07]
  KPI_PR4[BILLING-KPI-PR4 Reconciliation drift 08]
  KPI_PR5[BILLING-KPI-PR5 HTTP read + IAM tests]
  KPI_PR6[BILLING-KPI-PR6 Producer certification evidence]
  MD_P5_PR1[Dashboard MD-P5-PR1 consumer stub + failing gate]
  MD_P5_PR2[Dashboard MD-P5-PR2+ live KPI section]

  ADMIT --> KPI_PR1
  B_P37 --> KPI_PR1
  KPI_PR1 --> KPI_PR2 --> KPI_PR3 --> KPI_PR4 --> KPI_PR5 --> KPI_PR6
  KPI_PR6 --> MD_P5_PR2
  MD_P5_PR1 -. parallel prep .-> KPI_PR1
  KPI_PR6 -. unblock .-> MD_P5_PR2
```

| Predecessor | Successor | Notes |
|-------------|-----------|-------|
| Owner admission of **this** amendment SHA | BILLING-KPI-PR1+ | Merge auth **DENIED** until admitted |
| Billing P3–P7 **RELEASE_READY** ([#2628](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2628)) | BILLING-KPI-PR1 baseline after **ADMITTED** | P5-PR3 [#2599](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2599) merged |
| BILLING-KPI-PR6 + `producer_required` gate | Live KPI values for Dashboard | Consumer DTOs merged MD-P5-PR1…PR4; #2682 open |

## 6. Phased delivery — BILLING-KPI-PR*

Linear phase IDs are **BILLING-KPI-PRn** (not Billing P5-PRn).

| Phase | Scope | Exit criteria |
|-------|--------|---------------|
| **BILLING-KPI-PR1** | Nest `BillingDashboardKpiPort` interface mirroring normative contract; DI registration in `billing.module.ts`; contract SHA check in billing CI; re-export strategy for consumer module; **no** fabricated values | Interface compile; integrity script PASS; independent review PASS |
| **BILLING-KPI-PR2** | Implement P5-KPI-01…06 read logic (commercial scope, stripeEnvironment separation, minor units) | Jest integration against disposable Postgres; P5-FIN-01…06 mapped tests; no LIVE Stripe |
| **BILLING-KPI-PR3** | `getProductAttribution(window)` — revenue allocation by `productCode` respecting commercial classification | P5-PRD-01 / P5-KPI-07 acceptance; product code catalog contract documented |
| **BILLING-KPI-PR4** | `getReconciliationDriftCount(asOf)` → `{ driftCount }` | P5-KPI-08; port on `main` already includes method |
| **BILLING-KPI-PR5** | Versioned HTTP read routes for dashboard consumer; `master-billing` read delegate tests (P5-IAM-02/03) | HTTP security specs PASS; OWN-04 negative matrix unchanged for writes |
| **BILLING-KPI-PR6** | Producer certification artifact; update handoff doc; enable consumer `verify-billing-dashboard-kpi-gate.sh` PASS on `main` | Gate exit 0; cross-workstream handoff signed; blocks Dashboard MD-P5 financial section go-live |

## 7. Collision boundaries

| Path / concern | Owner | Rule |
|----------------|-------|------|
| `backend/src/modules/billing/**` | Billing amendment | KPI producer PRs only after admission |
| `backend/src/modules/platform-admin/master-dashboard-read-model/**` | Dashboard | Consumer only; no billing Prisma |
| Billing KPI branches | `cursor/billing-kpi-pr*` only | Do not reuse closed P5 feature branch names |
| Port file on `main` | Bind operational SHA | Further edits need bilateral Owner path |

## 8. Mandatory CI gates (implementation phases)

| Gate | When |
|------|------|
| `bash architecture/scripts/validate-module-registry.sh` | Every PR |
| `pricebook-publish-postgres-ci.yml` / `production-database-guard` | Billing-touched PRs (unchanged baseline) |
| Contract SHA integrity step (`BILLING_KPI_CONTRACT_SHA256`) | BILLING-KPI-PR1+ |
| Billing KPI jest suite (new) | BILLING-KPI-PR2+ |
| HTTP security / IAM specs | BILLING-KPI-PR5 |
| `verify-billing-dashboard-kpi-gate.sh` | BILLING-KPI-PR6 (mandatory green) |
| `frontend` `npm run i18n:check` | Only if user-visible billing copy added (prefer none on producer HTTP) |

## 9. Independent review requirements

| Review | Artifact |
|--------|----------|
| Amendment plan admission | [`evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md`](evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md) |
| Per implementation PR | Distinct reviewer from author; PASS required before merge per Coordinator §9 |
| Interface compatibility | Explicit P5-KPI-07/08 findings documented |

## 10. Autonomous merge matrix (default DENIED)

| PR class | Autonomous merge |
|----------|------------------|
| This documentation bundle (plan + admission `NOT_ADMITTED` + review + handoff) | **COORDINATOR_DISCRETION** docs-only — does **not** activate producer execution |
| **BILLING-KPI-PR1 … PR6** | **DENIED** until Owner sets admission record to **`ADMITTED`** and merge matrix row **AUTHORIZED** |
| Normative port edits on `main` | **DENIED** — bilateral Owner path (producer binds current operational SHA) |
| Parent Billing / Dashboard plan bodies | **DENIED** — immutable SHAs |

## 11. Immutable amendment admission procedure

1. Owner reviews this plan + independent review + handoff.
2. Owner decision **OD-MD-BILLING-BILATERAL-ADMIT** (or equivalent) recorded in admission record.
3. Merge admission-record PR; append **Owner admitted amendment commit SHA** (40-char) to [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) **only** — plan body hash pinned separately.
4. Coordinator may execute BILLING-KPI-PR1+ only against pinned amendment SHA on `main`.
5. Scope expansion (new KPI IDs, mutation APIs, IAM waiver) → new Owner decision + new amendment SHA; **fail closed**.

## 12. Acceptance criteria (workstream exit)

- All BILLING-KPI-PR1…PR6 merged on `main` with CI green and independent review PASS
- `BILLING_KPI_CONTRACT_SHA256` matches normative port file on `main`
- `verify-billing-dashboard-kpi-gate.sh` exit 0
- Handoff evidence updated for Dashboard MD-P5 consumer team
- Parent billing plan SHA `9993e654…` still valid and untouched
- No Stripe LIVE, no production deploy claims

## 13. Related evidence

- [`../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md`](../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md)
- [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md)
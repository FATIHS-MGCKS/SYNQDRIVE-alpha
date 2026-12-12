# Cross-workstream handoff — Billing KPI producer → Master Dashboard MD-P5

| Field | Value |
|-------|-------|
| **From** | Billing workstream — `BILLING-DASHBOARD-KPI-AMENDMENT` |
| **To** | Platform Admin / Master Dashboard V2 — **MD-P5** (financial KPI phase) |
| **Owner decision** | **OD-MD-BILLING-BILATERAL** |
| **Date** | 2026-12-10 |
| **Billing plan amendment** | [`../plans/BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](../plans/BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) |
| **Admission** | [`../plans/BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../plans/BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) — **`NOT_ADMITTED`** |

## Normative port contract (integrity)

| Item | Value |
|------|-------|
| File | `architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md` |
| Pin commit (Dashboard admitted bundle) | `ab9b07f36bb72ed04df53322f328a6945b381d35` |
| **SHA-256** | `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |
| CI env var | `BILLING_KPI_CONTRACT_SHA256=6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |
| Gate script | `backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh` (Dashboard-owned; mandatory MD-P5 phase exit) |

## Earliest safe integration point (Billing ↔ Dashboard)

| Milestone | Guidance |
|-----------|----------|
| **Do not depend on producer before** | Billing **P5-PR3** [#2599](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2599) **merged** on `origin/main` |
| **Dashboard MD-P5-PR1** | May proceed in **parallel** with consumer port interface + **fail-closed** gate (no fabricated KPIs) per bilateral proposal |
| **Dashboard MD-P5-PR2+** (live financial section) | **After** Billing **BILLING-KPI-PR6** certified and `verify-billing-dashboard-kpi-gate.sh` exit **0** |
| **Billing P6** | Parallel **prep only** if file collisions avoided; producer implementation should not stack on open P5-PR3 branch |

## Billing producer PR IDs (implementation — not yet authorized)

| Phase ID | Delivers |
|----------|----------|
| BILLING-KPI-PR1 | Port interface + DI + contract SHA CI |
| BILLING-KPI-PR2 | P5-KPI-01…06 methods |
| BILLING-KPI-PR3 | P5-KPI-07 `getProductAttribution` |
| BILLING-KPI-PR4 | P5-KPI-08 `getReconciliationDriftCount` (+ contract v1.1 SHA if required) |
| BILLING-KPI-PR5 | HTTP read routes + P5-IAM-02/03 tests |
| BILLING-KPI-PR6 | Producer certification; gate green |

> Use **MD-P5** for Dashboard phase names in coordination meetings. **Never** label these as “Billing P5”.

## Collision boundaries

| Area | Rule |
|------|------|
| `backend/src/modules/billing/` | Billing amendment owns producer code |
| `backend/src/modules/platform-admin/master-dashboard-read-model/` | Consumer only — **no** `@prisma` billing models (`p5-no-billing-prisma.spec.ts`) |
| Active **#2599** | Do not rebase KPI branches onto `cursor/billing-p5-pr3-*` |
| Contract file edits | Platform Admin + Owner bilateral — new `BILLING_KPI_CONTRACT_SHA256` when v1.1 adds drift method |

## Consumer compatibility

| Topic | Expectation |
|-------|-------------|
| Port binding | Nest interface in read-model `ports/` mirrors normative markdown @ SHA pin |
| Blocked state | `null` DTO fields + `moduleErrors.billing` + `availability=BLOCKED_EXTERNAL` — never zero fabrication |
| Money display | `formatDashboardMoneyFromIsoMinorUnits` / `isDashboardIso4217Currency` on consumer only |
| Stripe modes | Separate `stripeEnvironment: LIVE \| TEST \| UNKNOWN`; never mixed sums |
| Delegate IAM | `master-billing` read on KPI routes; MFA unchanged on billing mutations |

## Dashboard MD-P5 unblock conditions

| Condition | Required for |
|-----------|----------------|
| `BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD` → **`ADMITTED`** | Any BILLING-KPI-PR* merge |
| BILLING-KPI-PR6 on `main` | MD-P5-PR2+ live KPI data |
| `verify-billing-dashboard-kpi-gate.sh` PASS | MD-P5 phase exit / certification |
| `BILLING_KPI_CONTRACT_SHA256` matches port on `main` | CI on both workstreams |
| Bilateral contract v1.1 (if P5-KPI-08) | Before BILLING-KPI-PR4 merge |

## Interface gaps (action items)

| KPI | Status | Owner |
|-----|--------|-------|
| P5-KPI-07 product attribution | ✅ `getProductAttribution` in port @ pin | Billing BILLING-KPI-PR3 |
| P5-KPI-08 reconciliation drift | ❌ Method missing in port v1 @ pin — propose `getReconciliationDriftCount(asOf)` | Dashboard contract + Owner, then Billing BILLING-KPI-PR4 |

## References

- Bilateral proposal: `architecture/platform-admin/contracts/master-dashboard-v2/BILLING_DASHBOARD_KPI_BILATERAL_AMENDMENT_PROPOSAL.md`
- KPI dictionary: `architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_KPI_DICTIONARY.md` @ Dashboard pin
- Dashboard admission context: [#2596](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2596)
- Independent review: [`../plans/evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md`](../plans/evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md)
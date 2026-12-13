# Master Dashboard V2 — KPI dictionary (P4 executive · P5 financial)

**Resolves:** R04-001 … R04-005  
**Rule:** Dashboard **never** computes billing counters in SQL/Prisma — only via `BillingDashboardKpiPort` v1.

## BillingDashboardKpiPort v1

| Field | Type |
|-------|------|
| Location | `architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md` (normative); Nest binding in `master-dashboard-read-model/ports/` at P5-PR1 |
| Version | `1.0.0` |
| Methods | `getContractedMrr`, `getInvoicedRecurring`, `getUsageEstimate`, `getCollectedCash`, `getReceivables`, `getCommercialClassification` |
| Billing dependency gate | Script `backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh` — checks billing plan phase ≥ required + contract hash env `BILLING_KPI_CONTRACT_SHA256` |

If port unavailable → DTO fields `null` + `moduleErrors.billing` + `availability=BLOCKED_EXTERNAL` (never zero fabrication).

---

## P4 — Executive / organizational KPIs

| KPI ID | Meaning | Owner | Source | Formula / window | Denominator | Unknown / incomplete | Permissions | Acceptance |
|--------|---------|-------|--------|------------------|-------------|---------------------|-------------|------------|
| P4-KPI-01 | Active organizations | Core org registry | `Organization` count query via org reader | `status=ACTIVE` count | all active orgs | `unknownCount` if query fails | MASTER_ADMIN | P4-KPI-01 jest + PG |
| P4-KPI-02 | Orgs needing attention | Platform Admin | attention heuristics | list length | active orgs | empty list + error flag | MASTER_ADMIN | P4-ORG-02 |
| P4-KPI-03 | Unique platform users | Users & Invites | IAM read API | distinct `userId` | — | BLOCKED if IAM API fails | MASTER_ADMIN | P4-ID-01 |
| P4-KPI-04 | Memberships vs invites | Users & Invites | IAM read | counts split | — | explicit `notApplicable` for N/A | MASTER_ADMIN | P4-ID-02 |
| P4-KPI-05 | Fleet vehicles active | Vehicles | vehicle registry | `lifecycle=ACTIVE` | total vehicles | BLOCKED_EXTERNAL | MASTER_ADMIN | P4-FLT-01 |
| P4-KPI-06 | Telemetry-ready vehicles | Vehicles + DIMO | connectivity reader | ready/total | total with telematics expected | `unknownDenominator` enum | MASTER_ADMIN | P4-CON-01 |

**Denominator enum (OD-MD-P4-DENOMINATOR proposal):** `KNOWN` | `UNKNOWN` | `NOT_APPLICABLE` — required on every ratio KPI.

---

## P5 — Financial KPIs

| KPI ID | Meaning | Owner | Source (port method) | Formula | Commercial scope | Stripe mode | Currency | Acceptance |
|--------|---------|-------|----------------------|---------|------------------|-------------|----------|------------|
| P5-KPI-01 | Contracted MRR | Billing | `getContractedMrr` | Sum active subscription list prices (minor units) | exclude `SANDBOX` orgs | **metadata only**; separate from LIVE/TEST | ISO + minor int | P5-FIN-01 |
| P5-KPI-02 | Invoiced recurring revenue | Billing | `getInvoicedRecurring` | Sum invoice lines recurring in period | commercial only | display `stripeMode` field | ISO | P5-FIN-02 |
| P5-KPI-03 | Usage estimate (uninvoiced) | Billing | `getUsageEstimate` | metered usage × price estimate | commercial only | TEST data labeled | ISO | P5-FIN-03 |
| P5-KPI-04 | Collected cash | Billing | `getCollectedCash` | payments succeeded in window | commercial only | — | ISO | P5-FIN-04 |
| P5-KPI-05 | Outstanding receivables | Billing | `getReceivables` | open invoice balances | commercial only | — | ISO | P5-FIN-05 |
| P5-KPI-06 | Commercial classification | Billing | `getCommercialClassification` | enum per org | `COMMERCIAL`/`INTERNAL`/`TEST`/`UNKNOWN` | does not gate display | — | P5-FIN-06 |
| P5-KPI-07 | Product attribution revenue | Product catalog + Billing | port extension | allocated by product code | per P5-KPI-06 | — | ISO | P5-PRD-01 |
| P5-KPI-08 | Reconciliation drift count | Billing | `getReconciliationDriftCount` | open drift count | commercial | — | — | P5-KPI-08 |

**Stripe LIVE vs TEST:** separate field `stripeEnvironment: LIVE|TEST|UNKNOWN` on financial section DTO — **never** mix in single sum. TEST KPIs may show with watermark in UI (P8-PR4).

**Currency:** display via `formatDashboardMoneyFromIsoMinorUnits` only when `isDashboardIso4217Currency` true; else `—`.

---

## IAM / delegate (no IAM policy expansion)

| Test ID | Requirement | Verification |
|---------|-------------|--------------|
| P5-IAM-01 | `master-billing` delegate denied on write routes | existing AUTH matrix |
| P5-IAM-02 | `master-billing` delegate **allowed** read-only KPI port routes when grant active | new HTTP test P5-PR1 |
| P5-IAM-03 | MFA MASTER_BILLING for billing-mutating routes (billing module) — dashboard **read** does not bypass billing MFA on delegated billing UI deep links | jest contract |

**Duplicate calculation guard:** `master-dashboard-arch-boundary.spec.ts` + `p5-no-billing-prisma.spec.ts` forbid `@prisma` billing models in read-model module.

---

## Automation: billing dependency verification

```bash
# verify-billing-dashboard-kpi-gate.sh (P5-PR1)
# Exit 1 unless:
# - billing-saas admission record phase >= P5 prerequisite
# - billing-dashboard-kpi-port.v1.md hash matches pinned env
# - billing read API version header >= minimum
```

Runs in Master Dashboard certification workflow as optional job until P5-PR1; **mandatory** from P5 phase exit onward.
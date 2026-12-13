# Billing Dashboard KPI producer amendment — independent INTERFACE / BILATERAL review

| Field | Value |
|-------|-------|
| **Verdict** | **HOLD** |
| **Reviewer class** | Independent INTERFACE / BILATERAL (distinct from 2026-12-10 architecture review) |
| **Branch reviewed** | `cursor/billing-dashboard-kpi-amendment-docs-6830` @ `186dd3067` |
| **`origin/main` consumer baseline** | `billing-dashboard-kpi-port.v1.md` SHA-256 **`e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81`** |
| **Historical Dashboard bundle pin** | `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` @ `ab9b07f36` — **historical snapshot only** (immutable MD plan admission); **not** the producer binding SHA after consumer PRs landed |
| **Consumer drift-method merge** | [#2672](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2672) (`7cb514596`) — intermediate contract SHA `6a3d3e0198ad28469081f7c84fc53e8cbc9b3f6fb349806b0591c7742aeb1819` |
| **Consumer sentinel / scope doc merge** | [#2679](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2679) — gate default pin → **`e8387693…`** |
| **Prior review** | [`BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md`](BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md) (**IF-02** open @ `6814dcc2`) |
| **Artifacts** | [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](../BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) §3.4, [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md), [`../../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md`](../../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md) |

## Purpose

Reconcile the amendment pack **§3.4 Interface v1 reconciliation vs KPI dictionary** and related bilateral pins against the **current normative port on `main`** after MD-P5-PR3 added `getReconciliationDriftCount`. Treat **`6814dcc2`** as the Dashboard plan bundle integrity anchor only; treat **`e8387693`** as the bilateral producer/consumer contract pin enforced by `verify-billing-dashboard-kpi-gate.sh`.

## Verification performed

| Step | Result |
|------|--------|
| `sha256sum` port file @ branch HEAD | **`e8387693…`** |
| `sha256sum` port file @ `origin/main` | **`e8387693…`** (matches branch contract content) |
| `bash backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh` | **PASS** `mode=consumer_prep contract=e8387693…` |
| `BillingDashboardKpiPort` TS interface vs markdown | **PASS** — includes `getReconciliationDriftCount(asOf)` → `BillingDashboardReconciliationDriftKpi` `{ driftCount }` |
| Consumer reader wiring | **PASS** — `master-dashboard-financial-section.reader.ts` calls port method; maps `driftCount` (P5-PR3 evidence) |
| Billing producer module | **N/A** — no `BillingDashboardKpiPort` implementation in `backend/src/modules/billing/` (expected pre-admission) |

## §3.4 reconciliation matrix — amendment text vs `main` contract

| KPI ID | Amendment plan §3.4 (branch) | Normative port @ **`e8387693`** on `main` | Bilateral status |
|--------|------------------------------|-------------------------------------------|------------------|
| P5-KPI-01 … P5-KPI-06 | ✅ implement BILLING-KPI-PR2 | Methods present | **ALIGNED** |
| P5-KPI-07 | ✅ `getProductAttribution` | Method present | **ALIGNED** |
| P5-KPI-08 | ❌ **missing method**; proposes `getReconciliationDriftCount(asOf)` returning **`{ count, commercialScope }`**; requires Dashboard **v1.1 bilateral patch** before BILLING-KPI-PR4 | **`getReconciliationDriftCount(asOf)`** → **`{ driftCount }`**; consumer merged **#2672**; gate pin **`e8387693`** | **NOT ALIGNED** — amendment table is stale and normatively wrong on return shape |

**Dictionary (P5-KPI-08):** Scope column `commercial` is a **classification filter rule** for the count, not a separate port return field. Commercial scope for money KPIs and platform aggregate classification are **separate port methods** (`getCommercialClassification`, money KPI `commercialScope`) — aligned on `main` after #2679.

## Interface findings

| ID | Severity | Detail | Status |
|----|----------|--------|--------|
| **IF-02** (2026-12-10) | HIGH | Drift method missing @ prep pin `6814dcc2` | **CLOSED on `main`** — consumer bilateral delivery #2672; superseding pin `e8387693…` |
| **IF-06** | **HIGH** | Amendment §3.4, handoff “Interface gaps”, and admission matrix still state P5-KPI-08 **missing** / v1.1 **DENIED** | **OPEN** — contradicts merged consumer contract |
| **IF-07** | **HIGH** | §3.4 documents return **`{ count, commercialScope }`** | **OPEN** — normative binding is **`{ driftCount }`** (`billing-dashboard-kpi-port.v1.md`, `billing-dashboard-kpi.types.ts`) |
| **IF-08** | MEDIUM | Handoff / plan still require “bilateral contract v1.1 before BILLING-KPI-PR4” | **OPEN** — BILLING-KPI-PR4 is **producer implementation only**; contract patch obligation satisfied by Platform Admin #2672 / #2679 |
| **IF-09** | MEDIUM | Amendment pack CI examples still pin **`6814dcc2`** without “historical only” + **`e8387693` current binding** appendix | **OPEN** — risks producer CI drift at BILLING-KPI-PR1 |
| **IF-01, IF-03, IF-04, IF-05** (2026-12-10) | — | Unchanged assessment | Still **PASS** / informational |

## Bilateral posture (OD-MD-BILLING-BILATERAL)

| Party | Assessment |
|-------|------------|
| **Consumer (Platform Admin)** | Normative port + TS consumer + gate pin on `main` are **internally consistent** for all eight KPI methods including P5-KPI-08. |
| **Producer (Billing amendment)** | Plan/handoff still describe an interface that does **not** match `main`; producer must **not** implement §3.4’s `{ count, commercialScope }` shape. |
| **Owner prep authorization** | Unchanged — documentation prep does not certify producer; **merge auth for BILLING-KPI-PR*** remains **DENIED** until admission. |

## Required remediation (before INTERFACE sign-off → PASS)

1. Update **§3.4** row P5-KPI-08 to **✅** bound to **`e8387693…`**; correct return type to **`{ driftCount }`**; note commercial filtering per dictionary, not extra port fields.
2. Retarget **BILLING-KPI-PR4** to producer adapter + tests only (remove prerequisite “Dashboard v1.1 bilateral patch”).
3. In **handoff** and **admission record**, label **`6814dcc2` @ `ab9b07f36`** as **Dashboard bundle historical integrity only**; add **current consumer binding** table row for **`e8387693…`** @ `main`.
4. Close handoff “Interface gaps” P5-KPI-08 row; reference #2672 / #2679.
5. At BILLING-KPI-PR1, producer CI **`BILLING_KPI_CONTRACT_SHA256`** must match gate default on **`main`** at implementation time (today **`e8387693…`**).

## Verdict rationale

**HOLD** — the **live bilateral contract on `main`** satisfies P5-KPI-08 and closes **IF-02**, but the **amendment pack interface reconciliation** (§3.4, handoff gaps, admission v1.1 matrix, and proposed drift return shape) **has not been reconciled** to that contract. Until the documentation bundle is updated, a producer team following the amendment text would implement the **wrong interface** and wrong SHA pin relative to `verify-billing-dashboard-kpi-gate.sh`.

**Does not** reverse 2026-12-10 **PASS** for bounded plan structure, admission fail-closed, or parent SHA immutability — this review is limited to **interface/bilateral accuracy vs current `main`**.

## Limitations

- Does not authorize BILLING-KPI-PR* code merges.
- Does not re-certify Dashboard MD-P5 consumer PRs (see Platform Admin P5-PR3 / P5-PR4 independent reviews).
- Does not admit the amendment (`NOT_ADMITTED` unchanged).
# Billing Dashboard KPI producer amendment — admission record (OD-MD-BILLING-BILATERAL)

This file is the **only** place that records the admitted immutable **amendment** commit SHA and autonomous execution authorization for the KPI producer workstream. It does **not** amend the parent Billing P3–P7 execution plan.

| Field | Value |
|-------|-------|
| **Status** | **`NOT_ADMITTED`** |
| **Owner decision** | **OD-MD-BILLING-BILATERAL** — Owner approved **preparation** (`OWNER_APPROVED_PREP`, 2026-12-10); **producer merge authorization DENIED** until Owner admits this record |
| **Repository** | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| **Amendment plan document** | [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) |
| **Parent billing plan (unchanged)** | [`BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md`](BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md) @ **`9993e65488c151a2612f809ce45091c00ade1635`** |
| **Parent billing plan content SHA-256** | `0d70eea311148e22ec0e7bfa2a93fbf87a43634270c482f4c9814a177b54eed3` (**unchanged**) |
| **Dashboard consumer plan pin** | **`ab9b07f36bb72ed04df53322f328a6945b381d35`** — Master Dashboard V2 bundle (see Platform Admin admission [#2596](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2596)) |
| **Independent review** | [`evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md`](evidence/BILLING_DASHBOARD_KPI_AMENDMENT_INDEPENDENT_REVIEW_2026-12-10.md) |
| **Cross-workstream handoff** | [`../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md`](../evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md) |
| **Coordinator governance** | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) — merge auth missing ⇒ **DENIED** |

## Normative KPI port contract pin (Dashboard tree)

| Field | Value |
|-------|-------|
| Path | `architecture/platform-admin/contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.md` |
| Verified @ git commit `ab9b07f36bb72ed04df53322f328a6945b381d35` | **SHA-256:** `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |
| CI env | `BILLING_KPI_CONTRACT_SHA256=6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |

> **Placeholder (post-merge):** After this amendment documentation merges, record **`Owner admitted amendment commit SHA`** and **plan content SHA-256** in the verification log below. Implementation phases must not start until Status → **`ADMITTED`**.

## Execution scope (when admitted)

| Item | Content |
|------|---------|
| Objective | Billing producer for `BillingDashboardKpiPort` v1 per [`BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md`](BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md) phases **BILLING-KPI-PR1…PR6** |
| Non-goals | Parent plan amendment; Platform Admin billing Prisma; Stripe LIVE; production deploy; MFA exemption |
| Phase order | Linear **BILLING-KPI-PR1 → PR6** after Billing **P5-PR3** ([#2599](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2599)) on `main` |
| Authorities | Billing (SynqDrive SaaS) `AUDIT_IN_PROGRESS`; Platform Admin consumer; bilateral contract |
| Verification gates | Module registry validator; billing Postgres CI; `BILLING_KPI_CONTRACT_SHA256`; `verify-billing-dashboard-kpi-gate.sh` at PR6 |

## Autonomous merge authorization matrix

| PR class | Autonomous merge | Preconditions |
|----------|------------------|---------------|
| **Documentation prep PR** (this plan + `NOT_ADMITTED` record + review + handoff) | **COORDINATOR_DISCRETION** (docs-only) | Does **not** authorize BILLING-KPI-PR* code |
| **BILLING-KPI-PR1 … PR6** | **DENIED** | Status **`ADMITTED`** + pinned amendment SHA + independent review PASS per PR |
| Parent Billing P3–P7 plan body | **DENIED** | Immutable @ `9993e654…` |
| Dashboard plan bundle body | **DENIED** | Immutable @ `ab9b07f36…` |
| Dashboard port v1.1 (P5-KPI-08 method) | **DENIED** | Owner bilateral accept + new contract SHA |

## Production authorization boundaries

| Action | Status |
|--------|--------|
| Production deploy / VPS | **DENIED** |
| Stripe LIVE | **DENIED** |
| Stripe TEST in CI | Allowed only under existing Billing P5 gates when implementation PRs run |
| KPI values in production | **DENIED** until separate Owner release authorization |

## Owner decisions referenced

| ID | Status |
|----|--------|
| **OD-MD-BILLING-BILATERAL** | **OWNER_APPROVED_PREP** — this amendment bundle |
| **OD-MD-BILLING-BILATERAL-ADMIT** | **Pending** — required for BILLING-KPI-PR* |
| **OD-PLAN-ADMIT** (parent billing) | **ADMITTED** — unaffected |

## Verification log

| Check | Result |
|-------|--------|
| Parent plan SHA `9993e654…` unmodified in this PR scope | **PASS** (docs-only new files) |
| `sha256sum` port @ `ab9b07f36:…/billing-dashboard-kpi-port.v1.md` | `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` **PASS** |
| Admission status | **`NOT_ADMITTED`** |
| Admitted amendment commit SHA | _TBD at Owner admission_ |
| Amendment plan content SHA-256 | _TBD at Owner admission_ |
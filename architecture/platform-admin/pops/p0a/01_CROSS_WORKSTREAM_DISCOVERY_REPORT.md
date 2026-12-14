# POPS-P0A — Cross-workstream discovery report

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_POPS_P0A_COMPREHENSIVE_CROSS_WORKSTREAM_DISCOVERY` |
| **Mode** | Discovery & audit only |
| **Baseline** | `origin/main` @ `a75cd36a7` (2026-12-14) |
| **Authority home** | `architecture/platform-admin/pops/` |

## 3.1 Master Admin Dashboard

| Item | Status on `main` | Canonical location |
|------|------------------|-------------------|
| Dashboard V2 read model (P3–P6) | **Merged** — through P6-PR3 `processing` section | `backend/src/modules/platform-admin/master-dashboard-read-model/` |
| Plan admission P3–P9 | **Admitted** #2596 @ `f9d1ac9cc` | `architecture/platform-admin/plans/` |
| Attention Aggregator | **Implemented** as `action_center` section (P6-PR1/PR2) | Readers + Redis cache |
| Operational signals (19 rows) | **Contract** in plan pack; partial readers | `MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md` |
| Deep links to platform-ops | **Implemented** | `drilldownView: platform-ops`, fixtures |
| Owner decisions | PAD-DEC-003 evaluator; PAD-DEC-011/012 monitoring/replicas; OD-MD queue/cache/commercial split | `decisions/DECISION_REGISTER.md`, plan `OWNER_DECISIONS.md` |

## 3.2 Billing & financial operations

| Item | Status | POPS relationship |
|------|--------|-------------------|
| Billing admin overview | **Implemented** | Ops `loadContext()` calls `BillingAdminService.getOverview()` |
| Reconciliation drifts | **DB-backed** count (`billingReconciliationDrift`) | Critical incident `incident:source:billing-reconciliation-drifts` |
| Dashboard `billing_snapshot` | **Merged P5** | Separate channel; KPI port gate |
| Stripe webhooks | Failures in DB | Overview alerts via monitoring/billing paths |

## 3.3 Vehicle & external integrations

| Integration | Ops monitoring | Notes |
|-------------|----------------|-------|
| DIMO | Telemetry polls, token status, dedicated webhook health panel | Segments authority elsewhere |
| High Mobility | Referenced in plan contract row; P6-PR4 **not admitted** | Gap vs integrations UI |
| Smartcar | Not in 19-row ops contract | Provider exclusivity rules apply at vehicle layer |
| Telemetry freshness | `getMonitoringSummary` / alerts | PAD-DEC-011 newest successful poll |

## 3.4 Communication integrations

Voice / WhatsApp / Resend: **product hubs exist**; Platform Ops exposes **communication health** diagnostics tab (DE labels hardcoded). Not first-class rows in operational signal contract.

## 3.5 Infrastructure & platform services

| Component | Producer / reader | Surfaced in POPS |
|-----------|-------------------|------------------|
| PostgreSQL / Redis / workers | `HealthService`, readiness | Services tab, domains |
| ClickHouse | Readiness optional | Unknown if unconfigured |
| BullMQ | `QueueMonitoringService` | Processing tab |
| Prometheus / Grafana / Alertmanager | `PlatformOpsInfrastructureService`, `PlatformOpsAlertmanagerService` | Infrastructure, diagnostics tools |
| Backups | `PlatformResilienceStatusService` | Resilience domain |

## 3.6 Shared Master Admin architecture

- **IAM:** `MASTER_ADMIN` + MFA step-up on `PlatformAdminController` ops routes.
- **Nav:** `master-nav.config.ts` → `platform-ops` (Plattform & Betrieb).
- **FEUX:** Master product authority `AUDIT_IN_PROGRESS`; ops hub mostly **pre-i18n** strings.

## Lifecycle vocabulary (workstream status)

| Capability | Merged | Deployed prod | Production verified |
|------------|--------|---------------|---------------------|
| Platform Ops hub UI-8.3 | Yes | **Likely** (pre-dates many main commits) | **Not claimed** |
| Master Dashboard V2 P6-PR3 | Yes @ `a75cd36a7` | No | No |
| Shared operational evaluator P3-PR3 | Yes | Unknown | No |

## Significant architectural findings

1. **No incident authority** — only **projection** from live signals (`buildDashboardIncidents`).
2. **Dashboard vs Ops** share projection primitive but **differ in inputs** (billing port stub, support incidents omitted in ops).
3. **Documentation debt:** PAD-CON-001 marked OPEN in some matrices while code imports synq projection post P3-PR3.
4. **Production `main` gap:** deploy SHA `1f8e0913` vs main `a75cd36a7` — owner UI screenshots likely **production** behavior.

## Sequencing (read-only safe)

| Consumer | Gate |
|----------|------|
| POPS-P0B | Owner authorization |
| POPS-P1 | P0B + Owner Decision Register |
| Implementation | P2 admission; must not duplicate Dashboard Action Center authority |
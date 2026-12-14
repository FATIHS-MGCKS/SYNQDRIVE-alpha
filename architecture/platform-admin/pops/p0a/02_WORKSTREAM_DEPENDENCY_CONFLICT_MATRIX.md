# POPS-P0A — Workstream dependency & conflict matrix

| Workstream | Relationship to POPS | Coordination class | Notes |
|------------|------------------------|-------------------|--------|
| Master Dashboard V2 P3–P9 | SHARED projection & evaluator | **SHARED_CONTRACT_DEPENDENCY** | Do not fork `buildDashboardIncidents` |
| Master Dashboard P6 (open #2710 attestation) | Merge attest only | READ_ONLY_DISCOVERY_SAFE | |
| Billing SaaS / KPI port | Producer for Dashboard; Ops uses BillingAdmin | **SEMANTIC_AUTHORITY_CONFLICT** risk | OD-MD-BILLING-BILATERAL |
| Billing Dashboard KPI | Consumer | READ_ONLY_DISCOVERY_SAFE | |
| DIMO / Trip lifecycle | Telemetry producers | READ_ONLY_DISCOVERY_SAFE | MCP for future implementation |
| High Mobility plan | Not admitted | **BLOCKED_PENDING_OWNER_DECISION** | P6-PR4 |
| Observability split (PAD-DEC-010) | Deferred | DOCUMENTATION_COORDINATION_REQUIRED | |
| Scaling Process | Scheduler leader | READ_ONLY_DISCOVERY_SAFE | |
| Master Admin FEUX / i18n | UI owner | **IMPLEMENTATION_SEQUENCING_REQUIRED** for copy fixes | |
| Voice / WhatsApp | Separate ops hubs | **SEMANTIC_AUTHORITY_CONFLICT** if POPS duplicates | |
| Grafana remediation drafts (#1004 draft) | External dashboards | READ_ONLY_DISCOVERY_SAFE | |

## File-level collision risks (future implementation)

| Area | Paths | Conflict with |
|------|-------|----------------|
| Incident projection | `synq/platform-operational-status/*` | Dashboard P6-PR6 |
| Ops service | `platform-ops.service.ts` | Dashboard readers |
| Ops UI | `frontend/src/master/platform-ops/*` | P8 IA |
| Queue thresholds | `queue-monitoring-thresholds.ts` | OD-MD-QUEUE-THRESHOLD-ALIGN |

## Merge conflict outlook

Active lines on `main` touch `platform-admin`, `master-dashboard-read-model`, `ChangesView` — POPS implementation should declare **exclusive** `pops/` + platform-ops paths in a future admitted plan.
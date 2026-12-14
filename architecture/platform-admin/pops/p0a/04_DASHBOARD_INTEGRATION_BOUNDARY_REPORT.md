# POPS-P0A — Dashboard ↔ Platform Operations boundary

**Hypothesis (not Owner Decision):** Dashboard = executive rollup & navigation; POPS = authoritative operational investigation.

**Precedence:** Existing Master Dashboard V2 plan pack and PAD-DEC entries **supersede** this hypothesis until POPS-P1.

## Responsibility matrix

| Concern | Master Dashboard V2 | Platform & Operations |
|---------|---------------------|----------------------|
| Canonical health evaluation | **Must not own** (PAD-INV-001) | Consumes shared evaluator |
| Incident persistence | **No** | **No** |
| Incident detail UX | Drilldown only | Drawer + tabs |
| Action Center | **Owns presentation** of prioritized items | **Owns** deep ops tabs (queues, infra, DIMO webhooks) |
| Billing commercial vs technical | P6-SEP channels | Live billing admin counts (technical skew) |
| Caching | Redis per section | None server-side; client 60s poll |
| Queue/worker intelligence | P6 `processing` section (merged) | Processing tab (parallel) |
| Stable `sourceId` / dedup | P6-PR6 planned | Uses projection ids today |
| Grafana / runbooks | Planned P8 technical hub links | Tools + broken relative runbooks |

## Verified integration points

- **Shared:** `buildDashboardIncidents`, `computeDomainStatus` in `backend/src/synq/platform-operational-status/`.
- **Drilldown:** Dashboard incidents include `drilldownView: 'platform-ops'` + params (AC20 tests).
- **Attention Aggregator:** **Stateless** rollup — not a second DB; still a **second composition path** with different health stub (Action Center reader).

## Conflicts (document only)

| ID | Type | Description |
|----|------|-------------|
| PAD-CON-001 | Semantic/doc | Docs say ops imports dashboard projection — code fixed P3-PR3; registers not reconciled |
| INC-PARITY | Semantic | Action Center may omit telemetry alerts vs Ops |
| SUP-OMIT | Semantic | Ops drops support incidents |
| BILL-PARITY | Shared contract | Dashboard port vs `BillingAdminService` |
| CACHE-STALE | Temporal | Dashboard cached sections vs live ops polling |
| IA-DUAL | UX | Planned P8 Technical hub vs existing `platform-ops` 7-tab hub |

## Sequencing dependencies

- POPS implementation **must not** fork incident engine — align with P6-PR6 identity work.
- POPS-P0B should include **round-trip** Dashboard → POPS → back scenarios (see 13_).
- Billing bilateral KPI gate blocks **claimed** financial parity on Dashboard, not ops billing incident counts.
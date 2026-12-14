# POPS-P0B — Canonical authority verification matrix

Extends `p0a/03_` with independent verification @ `6d84fec88`.

| Data concern | Canonical authority | POPS consumer | Verified |
|--------------|---------------------|---------------|----------|
| Trip boundaries | DIMO Segments | N/A in ops hub | NOT_APPLICABLE |
| Billing commercial state | Billing SaaS | `BillingAdminService.getOverview` | CONFIRMED |
| Billing KPI (dashboard) | Billing KPI port + attestations | Not used in Ops | CONFIRMED |
| Platform health evaluator | shared `platform-operational-status` | Ops + dashboard | CONFIRMED |
| Incident list shape | `buildDashboardIncidents` | Ops + MAD AC | CONFIRMED |
| Incident lifecycle | **none** | Ops enricher cosmetic | CONFIRMED_GAP |
| Support tickets | Support module | Ops **not wired** | CONFIRMED_GAP |
| Queue metrics | Platform admin snapshot | Ops queues/workers | CONFIRMED |
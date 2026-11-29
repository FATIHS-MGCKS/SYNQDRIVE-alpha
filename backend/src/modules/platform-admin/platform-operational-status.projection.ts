/**
 * Platform Operations projection surface (incidents + domain chips).
 * Dashboard composes UI; Ops and Dashboard consume the same helpers — not dashboard-owned Ops logic.
 */
export { buildDashboardIncidents, computeDomainStatus } from './platform-dashboard.service';
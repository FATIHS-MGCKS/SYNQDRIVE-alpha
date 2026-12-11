/**
 * @deprecated Import from `synq/platform-operational-status` (P3-ARC-03). Re-export shim for legacy paths.
 */
export {
  buildDashboardIncidents,
  computeDomainStatus,
} from '../../synq/platform-operational-status/platform-operational-dashboard-projection';
export type {
  DashboardDomainStatusLevel,
  DashboardIncidentDto,
  DashboardIncidentSeverity,
  ResilienceStatusDto,
} from '../../synq/platform-operational-status/dashboard-projection.types';
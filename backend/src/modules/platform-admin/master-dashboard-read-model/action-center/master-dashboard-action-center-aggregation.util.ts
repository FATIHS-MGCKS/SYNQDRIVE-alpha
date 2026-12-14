import type { DashboardIncidentDto } from '../../../../synq/platform-operational-status/dashboard-projection.types';
import type { MasterDashboardOrgAttentionItemV1 } from '../executive/master-dashboard-executive-section.types';
import {
  buildActionCenterChannelRollup,
  technicalAttentionPeakFromItems,
} from './master-dashboard-action-center-channel-rollup.util';
import {
  MASTER_DASHBOARD_ACTION_CENTER_MAX_ITEMS,
  MASTER_DASHBOARD_ACTION_CENTER_SECTION_CONTRACT_VERSION,
  type MasterDashboardActionCenterChannelV1,
  type MasterDashboardActionCenterItemV1,
  type MasterDashboardActionCenterSectionPayloadV1,
  type MasterDashboardActionCenterSeverityV1,
} from './master-dashboard-action-center-section.types';

const COMMERCIAL_COMPONENTS = new Set(['Billing', 'Stripe']);

const SEVERITY_RANK: Record<MasterDashboardActionCenterSeverityV1, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

export function channelForIncidentComponent(
  affectedComponent: string,
): MasterDashboardActionCenterChannelV1 {
  return COMMERCIAL_COMPONENTS.has(affectedComponent) ? 'COMMERCIAL' : 'TECHNICAL';
}

export function mapIncidentToActionCenterItem(
  incident: DashboardIncidentDto,
  evaluatedAt: string,
): MasterDashboardActionCenterItemV1 {
  const severity =
    incident.severity === 'info' || incident.severity === 'warning' || incident.severity === 'critical'
      ? incident.severity
      : 'warning';
  return {
    sourceId: incident.id,
    channel: channelForIncidentComponent(incident.affectedComponent),
    severity,
    summary: incident.summary,
    affectedComponent: incident.affectedComponent,
    drilldownView: incident.drilldownView,
    drilldownParams: incident.drilldownParams,
    evaluatedAt: incident.evaluatedAt ?? evaluatedAt,
    onsetAuthoritative: incident.onsetAuthoritative ?? false,
  };
}

export function mapOrgAttentionToActionCenterItem(
  org: MasterDashboardOrgAttentionItemV1,
  evaluatedAt: string,
): MasterDashboardActionCenterItemV1 {
  return {
    sourceId: `organization:attention:${org.organizationId}`,
    channel: 'ORGANIZATION',
    severity: org.severity,
    summary: org.reasons.join(' · '),
    affectedComponent: 'Organization',
    organizationId: org.organizationId,
    organizationName: org.organizationName,
    drilldownView: 'organizations',
    drilldownParams: { organizationId: org.organizationId },
    evaluatedAt,
    onsetAuthoritative: false,
  };
}

export function compareActionCenterItems(
  a: MasterDashboardActionCenterItemV1,
  b: MasterDashboardActionCenterItemV1,
): number {
  const sev = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
  if (sev !== 0) return sev;
  return a.sourceId.localeCompare(b.sourceId);
}

export function aggregateMasterDashboardActionCenter(input: {
  incidents: DashboardIncidentDto[];
  orgAttentionItems: MasterDashboardOrgAttentionItemV1[];
  orgQueryFailed: boolean;
  evaluatedAt: string;
  asOf: string;
}): MasterDashboardActionCenterSectionPayloadV1 {
  const incidentItems = input.incidents
    .filter((i) => i.severity !== 'info')
    .map((i) => mapIncidentToActionCenterItem(i, input.evaluatedAt));
  const orgItems = input.orgAttentionItems.map((o) =>
    mapOrgAttentionToActionCenterItem(o, input.evaluatedAt),
  );

  const merged = [...incidentItems, ...orgItems].sort(compareActionCenterItems);
  const truncated = merged.length > MASTER_DASHBOARD_ACTION_CENTER_MAX_ITEMS;
  const items = truncated ? merged.slice(0, MASTER_DASHBOARD_ACTION_CENTER_MAX_ITEMS) : merged;

  let criticalCount = 0;
  let warningCount = 0;
  for (const item of items) {
    if (item.severity === 'critical') criticalCount += 1;
    else if (item.severity === 'warning') warningCount += 1;
  }

  const channelRollup = buildActionCenterChannelRollup(items);
  const technicalAttentionPeak = technicalAttentionPeakFromItems(items);

  return {
    contractVersion: MASTER_DASHBOARD_ACTION_CENTER_SECTION_CONTRACT_VERSION,
    asOf: input.asOf,
    summary: {
      totalCount: items.length,
      criticalCount,
      warningCount,
      channelRollup,
      technicalAttentionPeak,
    },
    items,
    truncated,
    listComplete: !input.orgQueryFailed && !truncated,
  };
}
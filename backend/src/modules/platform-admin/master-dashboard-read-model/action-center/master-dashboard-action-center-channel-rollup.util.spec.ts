import {
  buildActionCenterChannelRollup,
  technicalAttentionPeakFromItems,
} from './master-dashboard-action-center-channel-rollup.util';
import type { MasterDashboardActionCenterItemV1 } from './master-dashboard-action-center-section.types';

function item(
  partial: Pick<MasterDashboardActionCenterItemV1, 'channel' | 'severity' | 'sourceId'>,
): MasterDashboardActionCenterItemV1 {
  return {
    sourceId: partial.sourceId,
    channel: partial.channel,
    severity: partial.severity,
    summary: 'test',
    evaluatedAt: '2026-12-15T12:00:00.000Z',
    onsetAuthoritative: false,
  };
}

describe('master-dashboard-action-center-channel-rollup (P6-SEP-01)', () => {
  it('P6-SEP-01: commercial severities do not elevate technicalAttentionPeak', () => {
    const items = [
      item({ sourceId: 'incident:source:billing-failed-payments', channel: 'COMMERCIAL', severity: 'warning' }),
      item({
        sourceId: 'incident:source:billing-reconciliation-drift',
        channel: 'COMMERCIAL',
        severity: 'critical',
      }),
    ];
    expect(technicalAttentionPeakFromItems(items)).toBe('none');
    const rollup = buildActionCenterChannelRollup(items);
    expect(rollup.COMMERCIAL).toEqual({ criticalCount: 1, warningCount: 1 });
    expect(rollup.TECHNICAL).toEqual({ criticalCount: 0, warningCount: 0 });
  });

  it('technicalAttentionPeak derives from TECHNICAL channel only', () => {
    const items = [
      item({ sourceId: 'incident:source:billing-failed-payments', channel: 'COMMERCIAL', severity: 'critical' }),
      item({ sourceId: 'incident:source:workers-queue-critical', channel: 'TECHNICAL', severity: 'warning' }),
    ];
    expect(technicalAttentionPeakFromItems(items)).toBe('warning');
    items.push(
      item({ sourceId: 'incident:source:stripe-sync-errors', channel: 'COMMERCIAL', severity: 'critical' }),
    );
    expect(technicalAttentionPeakFromItems(items)).toBe('warning');
    items.push(
      item({ sourceId: 'incident:source:platform-queue-degraded', channel: 'TECHNICAL', severity: 'critical' }),
    );
    expect(technicalAttentionPeakFromItems(items)).toBe('critical');
  });
});
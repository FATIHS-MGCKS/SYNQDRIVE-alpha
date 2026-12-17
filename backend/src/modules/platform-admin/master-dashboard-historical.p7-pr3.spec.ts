import { SINGLETON_GLOBAL_SCHEDULER_NAMES } from '@shared/scheduler-leader/scheduler-leader.registry';
import {
  isMasterDashboardHistoricalRetentionDisabled,
  shouldRunMasterDashboardHistoricalRetentionJobs,
} from '../../synq/master-dashboard/historical/master-dashboard-historical.config';
import {
  isPiiBearingMasterDashboardHistoricalFactType,
  MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS,
  MASTER_DASHBOARD_HISTORICAL_PII_FACT_RETENTION_MONTHS,
  operationalRetentionCutoffUtc,
  piiFactRetentionCutoffUtc,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-retention.policy';
import { MasterDashboardHistoricalRetentionProcessorService } from './master-dashboard-historical/master-dashboard-historical-retention.processor.service';

describe('Master Dashboard P7-PR3 historical retention + erasure', () => {
  it('P7-RET-01: OD-MD-P7-RETENTION windows — 24mo operational, 12mo PII facts', () => {
    expect(MASTER_DASHBOARD_HISTORICAL_OPERATIONAL_RETENTION_MONTHS).toBe(24);
    expect(MASTER_DASHBOARD_HISTORICAL_PII_FACT_RETENTION_MONTHS).toBe(12);
    const ref = new Date('2026-12-17T12:00:00.000Z');
    const opCutoff = operationalRetentionCutoffUtc(ref);
    const piiCutoff = piiFactRetentionCutoffUtc(ref);
    expect(opCutoff.toISOString()).toBe('2024-12-17T12:00:00.000Z');
    expect(piiCutoff.toISOString()).toBe('2025-12-17T12:00:00.000Z');
    expect(piiCutoff.getTime()).toBeGreaterThan(opCutoff.getTime());
  });

  it('classifies PII-bearing fact types (catalog + .pii. segment)', () => {
    expect(isPiiBearingMasterDashboardHistoricalFactType('platform.identity.unique_user_count')).toBe(
      true,
    );
    expect(isPiiBearingMasterDashboardHistoricalFactType('platform.queue.pii.depth')).toBe(true);
    expect(isPiiBearingMasterDashboardHistoricalFactType('platform.queue.depth')).toBe(false);
  });

  it('retention jobs stay off unless contract enabled and retention kill-switch clear', () => {
    expect(shouldRunMasterDashboardHistoricalRetentionJobs({})).toBe(false);
    expect(
      shouldRunMasterDashboardHistoricalRetentionJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
      }),
    ).toBe(true);
    expect(
      shouldRunMasterDashboardHistoricalRetentionJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
        MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED: '1',
      }),
    ).toBe(false);
    expect(isMasterDashboardHistoricalRetentionDisabled({ MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED: 'true' })).toBe(
      true,
    );
  });

  it('registers master_dashboard_historical_retention scheduler for leader guard', () => {
    expect(SINGLETON_GLOBAL_SCHEDULER_NAMES).toContain('master_dashboard_historical_retention');
  });

  it('P7-PRIV-01: org erasure removes all historical facts and aggregates for organization', async () => {
    const eraseOrganizationHistoricalData = jest.fn().mockResolvedValue({
      aggregatesDeleted: 2,
      piiFactsDeleted: 5,
      operationalFactsDeleted: 0,
    });
    const createPurgeRun = jest.fn().mockResolvedValue(undefined);
    const repo = { eraseOrganizationHistoricalData, createPurgeRun };
    const svc = new MasterDashboardHistoricalRetentionProcessorService(repo as never);
    const report = await svc.eraseOrganization('org-erasure-fixture-1');
    expect(eraseOrganizationHistoricalData).toHaveBeenCalledWith('org-erasure-fixture-1');
    expect(report.aggregatesDeleted).toBe(2);
    expect(report.piiFactsDeleted).toBe(5);
    expect(createPurgeRun).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-erasure-fixture-1',
        trigger: 'organization_erasure',
        status: 'SUCCESS',
      }),
    );
  });
});
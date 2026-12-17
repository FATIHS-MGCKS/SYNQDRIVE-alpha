import { Injectable, Logger } from '@nestjs/common';
import { shouldRunMasterDashboardHistoricalRetentionJobs } from '../../../synq/master-dashboard/historical/master-dashboard-historical.config';
import {
  MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE,
  operationalRetentionCutoffUtc,
  piiFactRetentionCutoffUtc,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-retention.policy';
import {
  MasterDashboardHistoricalRetentionRepository,
  type HistoricalRetentionPurgeReport,
} from './master-dashboard-historical-retention.repository';

const RETENTION_JOB_KEY = 'master_dashboard_historical_retention_v1';

@Injectable()
export class MasterDashboardHistoricalRetentionProcessorService {
  private readonly logger = new Logger(MasterDashboardHistoricalRetentionProcessorService.name);

  constructor(private readonly repo: MasterDashboardHistoricalRetentionRepository) {}

  shouldRunRetentionJobs(env: NodeJS.ProcessEnv = process.env): boolean {
    return shouldRunMasterDashboardHistoricalRetentionJobs(env);
  }

  async runScheduledRetention(reference: Date = new Date()): Promise<HistoricalRetentionPurgeReport> {
    if (!this.shouldRunRetentionJobs()) {
      return { aggregatesDeleted: 0, piiFactsDeleted: 0, operationalFactsDeleted: 0 };
    }
    const aggregateCutoff = operationalRetentionCutoffUtc(reference);
    const piiCutoff = piiFactRetentionCutoffUtc(reference);
    const operationalFactCutoff = operationalRetentionCutoffUtc(reference);

    let aggregatesDeleted = 0;
    let piiFactsDeleted = 0;
    let operationalFactsDeleted = 0;

    for (;;) {
      const n = await this.repo.deleteExpiredAggregates({
        bucketStartUtcBefore: aggregateCutoff,
      });
      aggregatesDeleted += n;
      if (n < MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE) break;
    }

    for (;;) {
      const n = await this.repo.deleteExpiredPiiFacts({ observedAtUtcBefore: piiCutoff });
      piiFactsDeleted += n;
      if (n < MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE) break;
    }

    for (;;) {
      const n = await this.repo.deleteExpiredOperationalFacts({
        observedAtUtcBefore: operationalFactCutoff,
      });
      operationalFactsDeleted += n;
      if (n < MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE) break;
    }

    const report: HistoricalRetentionPurgeReport = {
      aggregatesDeleted,
      piiFactsDeleted,
      operationalFactsDeleted,
    };

    await this.repo.createPurgeRun({
      trigger: RETENTION_JOB_KEY,
      dryRun: false,
      status: 'SUCCESS',
      report: {
        ...report,
        aggregateCutoffUtc: aggregateCutoff.toISOString(),
        piiFactCutoffUtc: piiCutoff.toISOString(),
        operationalFactCutoffUtc: operationalFactCutoff.toISOString(),
      },
    });

    this.logger.log(
      `historical retention complete agg=${aggregatesDeleted} piiFacts=${piiFactsDeleted} opFacts=${operationalFactsDeleted}`,
    );
    return report;
  }

  async eraseOrganization(organizationId: string): Promise<HistoricalRetentionPurgeReport> {
    const report = await this.repo.eraseOrganizationHistoricalData(organizationId);
    await this.repo.createPurgeRun({
      organizationId,
      trigger: 'organization_erasure',
      dryRun: false,
      status: 'SUCCESS',
      report,
    });
    return report;
  }
}
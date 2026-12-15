import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PlatformOpsAlertmanagerService } from '../../platform-ops-alertmanager.service';
import { readMasterDashboardResilienceStatus } from '../action-center/master-dashboard-resilience-status.util';
import {
  mapLocalBackupSignal,
  mapNotificationsSignal,
  mapOffsiteBackupSignal,
  mapRestoreValidationSignal,
  masterDashboardResilienceBackupThresholdPolicy,
} from '../readers/master-dashboard-signal.mapper';
import {
  MASTER_DASHBOARD_RESILIENCE_SECTION_CONTRACT_VERSION,
  type MasterDashboardResilienceSectionPayloadV1,
} from './master-dashboard-resilience-section.types';

@Injectable()
export class MasterDashboardResilienceSectionReader {
  constructor(
    private readonly config: ConfigService,
    private readonly alertmanager: PlatformOpsAlertmanagerService,
  ) {}

  async readResilienceSection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardResilienceSectionPayloadV1> {
    const now = options.evaluationNow ?? new Date();
    const evaluationNowMs = now.getTime();
    const asOf = now.toISOString();

    const [resilience, notifications] = await Promise.all([
      Promise.resolve(readMasterDashboardResilienceStatus(this.config, now)),
      this.alertmanager.getSummary(),
    ]);

    const signals = [
      mapNotificationsSignal({ summary: notifications, evaluationNowMs }),
      mapLocalBackupSignal({ resilience, evaluationNowMs }),
      mapOffsiteBackupSignal({ resilience, evaluationNowMs }),
      mapRestoreValidationSignal({ resilience, evaluationNowMs }),
    ];

    return {
      contractVersion: MASTER_DASHBOARD_RESILIENCE_SECTION_CONTRACT_VERSION,
      asOf,
      presentation: {
        generatedAt: resilience.generatedAt,
        overall: resilience.overall,
        source: resilience.source,
        postgres: resilience.postgres,
        clickhouse: resilience.clickhouse,
        offsite: resilience.offsite,
        restoreValidation: resilience.restoreValidation,
      },
      backupThresholdPolicy: masterDashboardResilienceBackupThresholdPolicy(),
      signals,
    };
  }
}
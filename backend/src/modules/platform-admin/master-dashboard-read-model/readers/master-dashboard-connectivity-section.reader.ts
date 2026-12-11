import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthService } from '@modules/health/health.service';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { DimoAuthService } from '../../../dimo/dimo-auth.service';
import type { MasterDashboardTechnicalSectionPayloadV1 } from './master-dashboard-operational-signal.types';
import {
  mapDimoTokenSignal,
  mapQueueSignal,
  mapReadinessSignals,
} from './master-dashboard-signal.mapper';

@Injectable()
export class MasterDashboardConnectivitySectionReader {
  constructor(
    private readonly healthService: HealthService,
    private readonly queueMonitoring: QueueMonitoringService,
    private readonly dimoAuth: DimoAuthService,
    private readonly config: ConfigService,
  ) {}

  async readTechnicalConnectivitySection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardTechnicalSectionPayloadV1> {
    const evaluationNowMs = (options.evaluationNow ?? new Date()).getTime();
    const [readiness, queueSnapshot] = await Promise.all([
      this.healthService.checkReadiness(),
      this.queueMonitoring.getMonitoringSnapshot(),
    ]);
    const tokenSnapshot = this.dimoAuth.getHealthSnapshot();
    const dimoConfigured = Boolean(
      this.config.get<string>('dimo.clientId') && this.config.get<string>('dimo.privateKey'),
    );

    const signals = [
      ...mapReadinessSignals({ readiness, evaluationNowMs }),
      mapQueueSignal({ snapshot: queueSnapshot, evaluationNowMs }),
      mapDimoTokenSignal({
        snapshot: tokenSnapshot,
        dimoConfigured,
        evaluationNowMs,
      }),
    ];

    return {
      contractVersion: '1.0.0',
      signals,
    };
  }
}